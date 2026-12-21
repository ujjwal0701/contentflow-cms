from datetime import datetime

from django.db.models import Count, F, Q
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import CanManageArticle, IsAdminOrEditorOrReadOnly
from media_library.models import Media
from .models import Article, Category, SEOMetadata, SiteSEOSettings, Tag
from .serializers import (
    ArticleDetailSerializer,
    ArticleListSerializer,
    ArticleWriteSerializer,
    CategorySerializer,
    SiteSEOSettingsSerializer,
    TagSerializer,
)
from .utils import publish_due_scheduled_articles


class CategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminOrEditorOrReadOnly]
    serializer_class = CategorySerializer
    search_fields = ('name', 'description', 'slug')
    ordering_fields = ('name', 'created_at', 'article_count')
    ordering = ('name',)

    def get_queryset(self):
        return Category.objects.annotate(article_count=Count('articles')).order_by('name')

    def list(self, request, *args, **kwargs):
        # Support unpaginated dropdown fetch with ?all=true
        queryset = self.filter_queryset(self.get_queryset())
        if request.query_params.get('all') == 'true':
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
        return super().list(request, *args, **kwargs)


class TagViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminOrEditorOrReadOnly]
    serializer_class = TagSerializer
    search_fields = ('name', 'slug')
    ordering_fields = ('name', 'created_at', 'article_count')
    ordering = ('name',)

    def get_queryset(self):
        return Tag.objects.annotate(article_count=Count('articles')).order_by('name')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        if request.query_params.get('all') == 'true':
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
        return super().list(request, *args, **kwargs)


class ArticleViewSet(viewsets.ModelViewSet):
    permission_classes = [CanManageArticle]
    filterset_fields = ('status', 'category', 'author')
    search_fields = ('title', 'excerpt', 'slug', 'category__name', 'tags__name')
    ordering_fields = ('created_at', 'updated_at', 'published_at', 'title', 'view_count')
    ordering = ('-updated_at',)

    def get_queryset(self):
        publish_due_scheduled_articles()
        qs = (
            Article.objects.select_related('author', 'category', 'featured_image', 'seo')
            .prefetch_related('tags')
            .all()
        )
        # Additional tag filter by ID or slug
        tag_param = self.request.query_params.get('tag')
        if tag_param:
            if tag_param.isdigit():
                qs = qs.filter(tags__id=int(tag_param))
            else:
                qs = qs.filter(tags__slug=tag_param)
            qs = qs.distinct()

        # Additional category slug filter
        category_slug = self.request.query_params.get('category_slug')
        if category_slug:
            qs = qs.filter(category__slug=category_slug)

        # Allow filtering specifically for current user's articles
        if self.request.query_params.get('mine') == 'true':
            qs = qs.filter(author=self.request.user)

        return qs

    def get_serializer_class(self):
        if self.action == 'list':
            return ArticleListSerializer
        if self.action in ('create', 'update', 'partial_update'):
            return ArticleWriteSerializer
        return ArticleDetailSerializer

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        article = self.get_object()
        self.check_object_permissions(request, article)
        article.status = Article.Status.PUBLISHED
        article.scheduled_for = None
        if not article.published_at:
            article.published_at = timezone.now()
        article.save(update_fields=['status', 'scheduled_for', 'published_at', 'updated_at'])
        return Response(ArticleDetailSerializer(article, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def unpublish(self, request, pk=None):
        article = self.get_object()
        self.check_object_permissions(request, article)
        article.status = Article.Status.DRAFT
        article.scheduled_for = None
        article.save(update_fields=['status', 'scheduled_for', 'updated_at'])
        return Response(ArticleDetailSerializer(article, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def duplicate(self, request, pk=None):
        original = self.get_object()
        copy = Article.objects.create(
            title=f'{original.title} (Copy)'[:220],
            excerpt=original.excerpt,
            content=original.content,
            featured_image=original.featured_image,
            author=request.user,
            category=original.category,
            status=Article.Status.DRAFT,
        )
        copy.tags.set(original.tags.all())
        if hasattr(original, 'seo'):
            SEOMetadata.objects.create(
                article=copy,
                meta_title=original.seo.meta_title,
                meta_description=original.seo.meta_description,
                featured_image_alt=original.seo.featured_image_alt,
                no_index=True,
            )
        return Response(
            ArticleDetailSerializer(copy, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['post'])
    def record_view(self, request, pk=None):
        article = self.get_object()
        Article.objects.filter(pk=article.pk).update(view_count=F('view_count') + 1)
        article.refresh_from_db(fields=['view_count'])
        return Response({'view_count': article.view_count})


class DashboardStatsView(APIView):
    """Returns real-time aggregated metrics, charts, and recent activity from the database."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        publish_due_scheduled_articles()

        article_counts = Article.objects.aggregate(
            total=Count('id'),
            published=Count('id', filter=Q(status=Article.Status.PUBLISHED)),
            draft=Count('id', filter=Q(status=Article.Status.DRAFT)),
            scheduled=Count('id', filter=Q(status=Article.Status.SCHEDULED)),
        )

        # Build last 6 months publishing series dynamically
        now = timezone.now()
        months = []
        year = now.year
        month = now.month
        for _ in range(6):
            months.append((year, month))
            month -= 1
            if month == 0:
                month = 12
                year -= 1
        months.reverse()

        earliest_year, earliest_month = months[0]
        earliest_dt = timezone.make_aware(datetime(earliest_year, earliest_month, 1))

        created_by_month = (
            Article.objects.filter(created_at__gte=earliest_dt)
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(count=Count('id'))
        )
        published_by_month = (
            Article.objects.filter(status=Article.Status.PUBLISHED, published_at__gte=earliest_dt)
            .annotate(month=TruncMonth('published_at'))
            .values('month')
            .annotate(count=Count('id'))
        )

        created_map = {(row['month'].year, row['month'].month): row['count'] for row in created_by_month if row['month']}
        published_map = {(row['month'].year, row['month'].month): row['count'] for row in published_by_month if row['month']}

        monthly_stats = [
            {
                'month': datetime(y, m, 1).strftime('%b %Y'),
                'label': datetime(y, m, 1).strftime('%b'),
                'created': created_map.get((y, m), 0),
                'published': published_map.get((y, m), 0),
            }
            for y, m in months
        ]

        category_breakdown = list(
            Category.objects.annotate(count=Count('articles'))
            .filter(count__gt=0)
            .order_by('-count')
            .values('id', 'name', 'accent_color', 'count')[:8]
        )

        recently_created = (
            Article.objects.select_related('author', 'category', 'featured_image', 'seo')
            .prefetch_related('tags')
            .order_by('-created_at')[:5]
        )
        recently_updated = (
            Article.objects.select_related('author', 'category', 'featured_image', 'seo')
            .prefetch_related('tags')
            .order_by('-updated_at')[:5]
        )

        return Response(
            {
                'counts': {
                    'total_articles': article_counts['total'] or 0,
                    'published_articles': article_counts['published'] or 0,
                    'draft_articles': article_counts['draft'] or 0,
                    'scheduled_articles': article_counts['scheduled'] or 0,
                    'total_users': User.objects.count(),
                    'active_users': User.objects.filter(is_active=True).count(),
                    'total_categories': Category.objects.count(),
                    'total_tags': Tag.objects.count(),
                    'total_media': Media.objects.count(),
                    'my_articles': Article.objects.filter(author=request.user).count(),
                },
                'monthly_publishing': monthly_stats,
                'status_breakdown': [
                    {'name': 'Published', 'value': article_counts['published'] or 0, 'color': '#0f766e'},
                    {'name': 'Draft', 'value': article_counts['draft'] or 0, 'color': '#64748b'},
                    {'name': 'Scheduled', 'value': article_counts['scheduled'] or 0, 'color': '#d97706'},
                ],
                'category_breakdown': category_breakdown,
                'recently_created': ArticleListSerializer(
                    recently_created, many=True, context={'request': request}
                ).data,
                'recently_updated': ArticleListSerializer(
                    recently_updated, many=True, context={'request': request}
                ).data,
            }
        )


class SiteSEOSettingsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        settings_obj = SiteSEOSettings.get_solo()
        return Response(SiteSEOSettingsSerializer(settings_obj).data)

    def patch(self, request):
        if not request.user.is_admin:
            return Response(
                {'detail': 'Only Administrators can update global SEO settings.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        settings_obj = SiteSEOSettings.get_solo()
        serializer = SiteSEOSettingsSerializer(settings_obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class SEOAuditView(APIView):
    """Computes SEO completeness metrics and per-article audit flags from the database."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        articles = Article.objects.select_related('category', 'featured_image', 'seo').order_by('-updated_at')
        items = []
        missing_meta_desc = 0
        missing_meta_title = 0
        missing_image_alt = 0
        no_index_count = 0

        for article in articles:
            seo = getattr(article, 'seo', None)
            has_meta_title = bool(seo and seo.meta_title.strip())
            has_meta_desc = bool(seo and seo.meta_description.strip())
            has_alt = not article.featured_image_id or bool(seo and seo.featured_image_alt.strip())
            is_no_index = bool(seo and seo.no_index)

            if not has_meta_title:
                missing_meta_title += 1
            if not has_meta_desc:
                missing_meta_desc += 1
            if not has_alt:
                missing_image_alt += 1
            if is_no_index:
                no_index_count += 1

            score = 0
            if article.slug:
                score += 20
            if has_meta_title:
                score += 30
            if has_meta_desc:
                score += 30
            if has_alt:
                score += 20

            items.append(
                {
                    'id': article.id,
                    'title': article.title,
                    'slug': article.slug,
                    'status': article.status,
                    'category_name': article.category.name if article.category else None,
                    'has_featured_image': bool(article.featured_image_id),
                    'meta_title': seo.meta_title if seo else '',
                    'meta_description': seo.meta_description if seo else '',
                    'featured_image_alt': seo.featured_image_alt if seo else '',
                    'no_index': is_no_index,
                    'score': score,
                }
            )

        total = len(items)
        avg_score = round(sum(i['score'] for i in items) / total) if total else 0
        return Response(
            {
                'summary': {
                    'total_articles': total,
                    'average_score': avg_score,
                    'missing_meta_title': missing_meta_title,
                    'missing_meta_description': missing_meta_desc,
                    'missing_image_alt': missing_image_alt,
                    'no_index_count': no_index_count,
                },
                'articles': items,
            }
        )
