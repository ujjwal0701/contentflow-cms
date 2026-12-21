from pathlib import Path

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from accounts.serializers import UserSummarySerializer
from .models import Media
from .validators import classify_and_validate_upload


class MediaSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    uploaded_by = UserSummarySerializer(read_only=True)
    file = serializers.FileField(write_only=True, required=True)
    title = serializers.CharField(max_length=180, required=False, allow_blank=True)

    class Meta:
        model = Media
        fields = (
            'id',
            'title',
            'file',
            'file_url',
            'original_filename',
            'file_type',
            'mime_type',
            'file_size',
            'alt_text',
            'width',
            'height',
            'uploaded_by',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'file_url',
            'original_filename',
            'file_type',
            'mime_type',
            'file_size',
            'width',
            'height',
            'uploaded_by',
            'created_at',
            'updated_at',
        )

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get('request')
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url

    def validate_file(self, file_obj):
        try:
            file_type, mime_type = classify_and_validate_upload(file_obj)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages[0] if exc.messages else str(exc))
        self._validated_file_type = file_type
        self._validated_mime_type = mime_type
        return file_obj

    def create(self, validated_data):
        file_obj = validated_data['file']
        raw_title = (validated_data.get('title') or '').strip()
        if not raw_title:
            raw_title = Path(file_obj.name).stem.replace('_', ' ').replace('-', ' ').strip().title()

        instance = Media(
            title=raw_title[:180],
            file=file_obj,
            original_filename=file_obj.name,
            file_type=getattr(self, '_validated_file_type', Media.FileType.DOCUMENT),
            mime_type=getattr(self, '_validated_mime_type', ''),
            file_size=file_obj.size,
            alt_text=validated_data.get('alt_text', '').strip(),
            uploaded_by=self.context['request'].user,
        )
        instance.extract_image_dimensions()
        instance.save()
        return instance


class MediaUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Media
        fields = ('title', 'alt_text')
