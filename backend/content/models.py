from django.conf import settings
from django.db import models
from django.utils import timezone

from media_library.models import Media
from .utils import estimate_reading_time, generate_unique_slug


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(max_length=400, blank=True)
    accent_color = models.CharField(max_length=20, default='#0f766e')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']
        verbose_name = 'Category'
        verbose_name_plural = 'Categories'

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = generate_unique_slug(Category, self.name, self.pk, max_length=120)
        super().save(*args, **kwargs)


class Tag(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=100, unique=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        verbose_name = 'Tag'
        verbose_name_plural = 'Tags'

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = generate_unique_slug(Tag, self.name, self.pk, max_length=100)
        super().save(*args, **kwargs)


class Article(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        SCHEDULED = 'scheduled', 'Scheduled'
        PUBLISHED = 'published', 'Published'

    title = models.CharField(max_length=220)
    slug = models.SlugField(max_length=240, unique=True, blank=True)
    excerpt = models.TextField(max_length=500, blank=True)
    content = models.TextField(blank=True)
    featured_image = models.ForeignKey(
        Media,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='featured_in_articles',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='articles',
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='articles',
    )
    tags = models.ManyToManyField(Tag, through='ArticleTag', related_name='articles', blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    reading_time_minutes = models.PositiveIntegerField(default=1)
    view_count = models.PositiveIntegerField(default=0)
    scheduled_for = models.DateTimeField(null=True, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        verbose_name = 'Article'
        verbose_name_plural = 'Articles'
        indexes = [
            models.Index(fields=['status', 'published_at']),
            models.Index(fields=['slug']),
        ]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = generate_unique_slug(Article, self.title, self.pk, max_length=240)
        self.reading_time_minutes = estimate_reading_time(self.content)

        if self.status == self.Status.PUBLISHED and not self.published_at:
            self.published_at = timezone.now()
        elif self.status == self.Status.DRAFT:
            self.scheduled_for = None
        super().save(*args, **kwargs)


class ArticleTag(models.Model):
    """Explicit join table connecting articles and tags with assignment metadata."""

    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name='article_tags')
    tag = models.ForeignKey(Tag, on_delete=models.CASCADE, related_name='article_tags')
    assigned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['article', 'tag'], name='unique_article_tag'),
        ]
        verbose_name = 'Article Tag'
        verbose_name_plural = 'Article Tags'

    def __str__(self):
        return f'{self.article.title} — {self.tag.name}'


class SEOMetadata(models.Model):
    """Per-article SEO fields separated cleanly from core article content."""

    article = models.OneToOneField(Article, on_delete=models.CASCADE, related_name='seo')
    meta_title = models.CharField(max_length=160, blank=True)
    meta_description = models.CharField(max_length=320, blank=True)
    featured_image_alt = models.CharField(max_length=220, blank=True)
    canonical_url = models.URLField(max_length=300, blank=True)
    no_index = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'SEO Metadata'
        verbose_name_plural = 'SEO Metadata Records'

    def __str__(self):
        return f'SEO for {self.article.title}'


class SiteSEOSettings(models.Model):
    """Global SEO defaults editable by Administrators."""

    site_title = models.CharField(max_length=120, default='ContentFlow')
    title_separator = models.CharField(max_length=10, default='—')
    default_meta_description = models.CharField(
        max_length=320,
        default='Insights, guides, and stories published with ContentFlow CMS.',
    )
    base_url = models.URLField(max_length=255, default='https://example.com')
    default_robots_index = models.BooleanField(default=True)
    twitter_handle = models.CharField(max_length=60, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Site SEO Settings'
        verbose_name_plural = 'Site SEO Settings'

    def __str__(self):
        return f'Site SEO ({self.site_title})'

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
