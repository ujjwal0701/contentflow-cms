from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers

from accounts.serializers import UserSummarySerializer
from media_library.models import Media
from media_library.serializers import MediaSerializer
from .models import Article, ArticleTag, Category, SEOMetadata, SiteSEOSettings, Tag
from .utils import sanitize_html


class CategorySerializer(serializers.ModelSerializer):
    article_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'description', 'accent_color', 'article_count', 'created_at', 'updated_at')
        read_only_fields = ('id', 'article_count', 'created_at', 'updated_at')

    def validate_name(self, value):
        cleaned = value.strip()
        qs = Category.objects.filter(name__iexact=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A category with this name already exists.')
        return cleaned

    def validate_slug(self, value):
        if not value:
            return value
        slug = slugify(value)
        qs = Category.objects.filter(slug=slug)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A category with this slug already exists.')
        return slug


class TagSerializer(serializers.ModelSerializer):
    article_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Tag
        fields = ('id', 'name', 'slug', 'article_count', 'created_at')
        read_only_fields = ('id', 'article_count', 'created_at')

    def validate_name(self, value):
        cleaned = value.strip()
        qs = Tag.objects.filter(name__iexact=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A tag with this name already exists.')
        return cleaned

    def validate_slug(self, value):
        if not value:
            return value
        slug = slugify(value)
        qs = Tag.objects.filter(slug=slug)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A tag with this slug already exists.')
        return slug


class SEOMetadataSerializer(serializers.ModelSerializer):
    class Meta:
        model = SEOMetadata
        fields = ('meta_title', 'meta_description', 'featured_image_alt', 'canonical_url', 'no_index', 'updated_at')
        read_only_fields = ('updated_at',)


class ArticleListSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    tags = TagSerializer(many=True, read_only=True)
    featured_image_detail = MediaSerializer(source='featured_image', read_only=True)
    seo = SEOMetadataSerializer(read_only=True)

    class Meta:
        model = Article
        fields = (
            'id',
            'title',
            'slug',
            'excerpt',
            'status',
            'author',
            'category',
            'tags',
            'featured_image',
            'featured_image_detail',
            'reading_time_minutes',
            'view_count',
            'scheduled_for',
            'published_at',
            'created_at',
            'updated_at',
            'seo',
        )


class ArticleDetailSerializer(ArticleListSerializer):
    class Meta(ArticleListSerializer.Meta):
        fields = ArticleListSerializer.Meta.fields + ('content',)


class ArticleWriteSerializer(serializers.ModelSerializer):
    tag_ids = serializers.PrimaryKeyRelatedField(
        queryset=Tag.objects.all(),
        many=True,
        required=False,
        write_only=True,
    )
    seo = SEOMetadataSerializer(required=False)
    featured_image = serializers.PrimaryKeyRelatedField(
        queryset=Media.objects.filter(file_type=Media.FileType.IMAGE),
        required=False,
        allow_null=True,
    )
    slug = serializers.CharField(max_length=240, required=False, allow_blank=True)

    class Meta:
        model = Article
        fields = (
            'id',
            'title',
            'slug',
            'excerpt',
            'content',
            'featured_image',
            'category',
            'tag_ids',
            'status',
            'scheduled_for',
            'published_at',
            'seo',
        )
        read_only_fields = ('id', 'published_at')

    def validate_title(self, value):
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise serializers.ValidationError('Article title must be at least 3 characters.')
        return cleaned

    def validate_slug(self, value):
        if not value:
            return ''
        cleaned = slugify(value)
        qs = Article.objects.filter(slug=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('An article with this URL slug already exists.')
        return cleaned

    def validate_content(self, value):
        return sanitize_html(value)

    def validate(self, attrs):
        status = attrs.get('status', self.instance.status if self.instance else Article.Status.DRAFT)
        scheduled_for = attrs.get('scheduled_for', self.instance.scheduled_for if self.instance else None)

        if status == Article.Status.SCHEDULED:
            if not scheduled_for:
                raise serializers.ValidationError(
                    {'scheduled_for': 'Choose a future date and time to schedule this article.'}
                )
            if scheduled_for <= timezone.now():
                raise serializers.ValidationError(
                    {'scheduled_for': 'Scheduled publication time must be in the future.'}
                )
        return attrs

    def _sync_tags(self, article: Article, tags):
        ArticleTag.objects.filter(article=article).delete()
        if tags:
            ArticleTag.objects.bulk_create(
                [ArticleTag(article=article, tag=tag) for tag in tags]
            )

    def _sync_seo(self, article: Article, seo_data: dict | None):
        seo_obj, _ = SEOMetadata.objects.get_or_create(article=article)
        if seo_data:
            for field, val in seo_data.items():
                setattr(seo_obj, field, val)
            seo_obj.save()
        return seo_obj

    def create(self, validated_data):
        tags = validated_data.pop('tag_ids', [])
        seo_data = validated_data.pop('seo', None)
        validated_data['author'] = self.context['request'].user
        article = super().create(validated_data)
        self._sync_tags(article, tags)
        self._sync_seo(article, seo_data)
        return article

    def update(self, instance, validated_data):
        tags = validated_data.pop('tag_ids', None)
        seo_data = validated_data.pop('seo', None)
        article = super().update(instance, validated_data)
        if tags is not None:
            self._sync_tags(article, tags)
        self._sync_seo(article, seo_data)
        return article

    def to_representation(self, instance):
        return ArticleDetailSerializer(instance, context=self.context).data


class SiteSEOSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSEOSettings
        fields = (
            'id',
            'site_title',
            'title_separator',
            'default_meta_description',
            'base_url',
            'default_robots_index',
            'twitter_handle',
            'updated_at',
        )
        read_only_fields = ('id', 'updated_at')
