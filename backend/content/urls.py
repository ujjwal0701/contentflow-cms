from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ArticleViewSet,
    CategoryViewSet,
    DashboardStatsView,
    SEOAuditView,
    SiteSEOSettingsView,
    TagViewSet,
)

router = DefaultRouter()
router.register('articles', ArticleViewSet, basename='articles')
router.register('categories', CategoryViewSet, basename='categories')
router.register('tags', TagViewSet, basename='tags')

urlpatterns = [
    path('dashboard/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path('seo/settings/', SiteSEOSettingsView.as_view(), name='seo-settings'),
    path('seo/audit/', SEOAuditView.as_view(), name='seo-audit'),
    path('', include(router.urls)),
]
