from rest_framework import parsers, viewsets

from accounts.permissions import CanManageMedia
from .models import Media
from .serializers import MediaSerializer, MediaUpdateSerializer


class MediaViewSet(viewsets.ModelViewSet):
    """CRUD endpoints for uploading, searching, previewing, and deleting media files."""

    permission_classes = [CanManageMedia]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]
    filterset_fields = ('file_type', 'uploaded_by')
    search_fields = ('title', 'original_filename', 'alt_text')
    ordering_fields = ('created_at', 'file_size', 'title')
    ordering = ('-created_at',)

    def get_queryset(self):
        return Media.objects.select_related('uploaded_by').all()

    def get_serializer_class(self):
        if self.action in ('update', 'partial_update'):
            return MediaUpdateSerializer
        return MediaSerializer
