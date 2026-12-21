import os
import uuid
from pathlib import Path

from django.conf import settings
from django.db import models
from PIL import Image


def media_upload_path(instance, filename):
    ext = Path(filename).suffix.lower()
    safe_stem = Path(filename).stem[:40].replace(' ', '-').lower()
    unique_suffix = uuid.uuid4().hex[:8]
    folder = 'uploads/images' if instance.file_type == Media.FileType.IMAGE else 'uploads/documents'
    return f'{folder}/{safe_stem}-{unique_suffix}{ext}'


class Media(models.Model):
    class FileType(models.TextChoices):
        IMAGE = 'image', 'Image'
        DOCUMENT = 'document', 'Document'

    title = models.CharField(max_length=180)
    file = models.FileField(upload_to=media_upload_path)
    original_filename = models.CharField(max_length=255, blank=True)
    file_type = models.CharField(max_length=20, choices=FileType.choices, db_index=True)
    mime_type = models.CharField(max_length=120, blank=True)
    file_size = models.PositiveBigIntegerField(default=0)
    alt_text = models.CharField(max_length=255, blank=True)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='uploaded_media',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Media Item'
        verbose_name_plural = 'Media Library'

    def __str__(self):
        return f'{self.title} ({self.file_type})'

    def extract_image_dimensions(self):
        if self.file_type != self.FileType.IMAGE or not self.file:
            return
        try:
            self.file.seek(0)
            with Image.open(self.file) as img:
                self.width, self.height = img.size
        except Exception:
            self.width, self.height = None, None

    def delete(self, *args, **kwargs):
        file_path = self.file.path if self.file and hasattr(self.file, 'path') else None
        super().delete(*args, **kwargs)
        if file_path and os.path.isfile(file_path):
            try:
                os.remove(file_path)
            except OSError:
                pass
