from django.contrib import admin

from .models import Article, ArticleTag, Category, SEOMetadata, SiteSEOSettings, Tag


class ArticleTagInline(admin.TabularInline):
    model = ArticleTag
    extra = 1


class SEOMetadataInline(admin.StackedInline):
    model = SEOMetadata
    can_delete = False


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'accent_color', 'created_at')
    search_fields = ('name', 'slug')


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'created_at')
    search_fields = ('name', 'slug')


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ('title', 'author', 'category', 'status', 'published_at', 'updated_at')
    list_filter = ('status', 'category')
    search_fields = ('title', 'slug', 'excerpt')
    inlines = [ArticleTagInline, SEOMetadataInline]


@admin.register(SiteSEOSettings)
class SiteSEOSettingsAdmin(admin.ModelAdmin):
    list_display = ('site_title', 'base_url', 'default_robots_index', 'updated_at')
