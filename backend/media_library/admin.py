from django.contrib import admin

from .models import Media


@admin.register(Media)
class MediaAdmin(admin.ModelAdmin):
    list_display = ('title', 'file_type', 'file_size', 'uploaded_by', 'created_at')
    list_filter = ('file_type',)
    search_fields = ('title', 'original_filename', 'alt_text')
