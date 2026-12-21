import mimetypes
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError

IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
DOCUMENT_EXTENSIONS = {'.pdf', '.doc', '.docx', '.txt', '.md', '.csv'}
ALLOWED_EXTENSIONS = IMAGE_EXTENSIONS | DOCUMENT_EXTENSIONS

IMAGE_MIME_PREFIX = 'image/'
ALLOWED_DOCUMENT_MIMES = {
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/csv',
    'application/octet-stream',
}


def classify_and_validate_upload(file_obj) -> tuple[str, str]:
    """
    Validates file extension, MIME type, and file size.
    Returns (file_type, mime_type) where file_type is 'image' or 'document'.
    """
    ext = Path(file_obj.name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        allowed_list = ', '.join(sorted(ALLOWED_EXTENSIONS))
        raise ValidationError(f'Unsupported file type "{ext}". Allowed types: {allowed_list}.')

    content_type = (getattr(file_obj, 'content_type', '') or '').lower()
    guessed_mime, _ = mimetypes.guess_type(file_obj.name)
    mime_type = content_type or guessed_mime or 'application/octet-stream'

    if ext in IMAGE_EXTENSIONS:
        if mime_type and not mime_type.startswith(IMAGE_MIME_PREFIX) and mime_type != 'application/octet-stream':
            raise ValidationError('Uploaded file content type does not match an image format.')
        if file_obj.size > settings.MAX_IMAGE_UPLOAD_BYTES:
            max_mb = settings.MAX_IMAGE_UPLOAD_BYTES // (1024 * 1024)
            raise ValidationError(f'Image files cannot exceed {max_mb} MB.')
        return 'image', guessed_mime or mime_type

    if mime_type not in ALLOWED_DOCUMENT_MIMES and not mime_type.startswith('text/'):
        raise ValidationError('Uploaded file content type does not match a supported document format.')
    if file_obj.size > settings.MAX_DOCUMENT_UPLOAD_BYTES:
        max_mb = settings.MAX_DOCUMENT_UPLOAD_BYTES // (1024 * 1024)
        raise ValidationError(f'Document files cannot exceed {max_mb} MB.')
    return 'document', guessed_mime or mime_type
