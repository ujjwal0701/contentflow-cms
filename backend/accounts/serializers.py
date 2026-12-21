from pathlib import Path

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import User


ALLOWED_AVATAR_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}


def get_role_permissions_summary(role: str) -> list[str]:
    if role == User.Role.ADMIN:
        return [
            'manage_users',
            'manage_roles',
            'manage_site_seo',
            'manage_categories',
            'manage_tags',
            'manage_all_articles',
            'publish_articles',
            'manage_all_media',
            'view_dashboard',
        ]
    if role == User.Role.EDITOR:
        return [
            'manage_categories',
            'manage_tags',
            'manage_all_articles',
            'publish_articles',
            'manage_all_media',
            'view_dashboard',
        ]
    return [
        'create_articles',
        'edit_own_articles',
        'delete_own_articles',
        'publish_own_articles',
        'upload_media',
        'delete_own_media',
        'view_dashboard',
    ]


class UserSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'full_name', 'role', 'avatar_url')

    def get_avatar_url(self, obj):
        if not obj.avatar:
            return None
        request = self.context.get('request')
        url = obj.avatar.url
        return request.build_absolute_uri(url) if request else url


class UserDetailSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    avatar_url = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()
    article_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'username',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'bio',
            'job_title',
            'avatar_url',
            'is_active',
            'date_joined',
            'last_login',
            'permissions',
            'article_count',
        )
        read_only_fields = ('id', 'date_joined', 'last_login', 'permissions', 'article_count')

    def get_avatar_url(self, obj):
        if not obj.avatar:
            return None
        request = self.context.get('request')
        url = obj.avatar.url
        return request.build_absolute_uri(url) if request else url

    def get_permissions(self, obj):
        return get_role_permissions_summary(obj.role)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ('email', 'username', 'first_name', 'last_name', 'password', 'password_confirm')

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def validate_username(self, value):
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise serializers.ValidationError('Username must be at least 3 characters.')
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError('This username is already taken.')
        return cleaned

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        # Self-registered accounts always start with the least-privileged Author role
        return User.objects.create_user(role=User.Role.AUTHOR, **validated_data)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class ProfileUpdateSerializer(serializers.ModelSerializer):
    remove_avatar = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = User
        fields = ('username', 'first_name', 'last_name', 'bio', 'job_title', 'avatar', 'remove_avatar')

    def validate_username(self, value):
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise serializers.ValidationError('Username must be at least 3 characters.')
        qs = User.objects.filter(username__iexact=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('This username is already taken.')
        return cleaned

    def validate_avatar(self, file_obj):
        if not file_obj:
            return file_obj
        ext = Path(file_obj.name).suffix.lower()
        if ext not in ALLOWED_AVATAR_EXTENSIONS:
            raise serializers.ValidationError('Avatar must be a JPG, PNG, or WebP image.')
        if file_obj.size > settings.MAX_AVATAR_UPLOAD_BYTES:
            raise serializers.ValidationError('Avatar file size cannot exceed 2 MB.')
        return file_obj

    def update(self, instance, validated_data):
        remove_avatar = validated_data.pop('remove_avatar', False)
        if remove_avatar and instance.avatar:
            instance.avatar.delete(save=False)
            instance.avatar = None
        return super().update(instance, validated_data)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, validators=[validate_password])
    new_password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = self.context['request'].user
        if not user.check_password(attrs['current_password']):
            raise serializers.ValidationError({'current_password': 'Current password is incorrect.'})
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({'new_password_confirm': 'New passwords do not match.'})
        if attrs['current_password'] == attrs['new_password']:
            raise serializers.ValidationError({'new_password': 'New password must differ from current password.'})
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, validators=[validate_password])
    new_password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({'new_password_confirm': 'Passwords do not match.'})
        return attrs


class AdminUserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ('email', 'username', 'first_name', 'last_name', 'role', 'job_title', 'bio', 'is_active', 'password')

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def create(self, validated_data):
        password = validated_data.pop('password')
        return User.objects.create_user(password=password, **validated_data)


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('username', 'email', 'first_name', 'last_name', 'role', 'job_title', 'bio', 'is_active')

    def validate_email(self, value):
        normalized = value.strip().lower()
        qs = User.objects.filter(email=normalized)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('Another account already uses this email.')
        return normalized

    def validate_username(self, value):
        cleaned = value.strip()
        qs = User.objects.filter(username__iexact=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('Another account already uses this username.')
        return cleaned

    def validate(self, attrs):
        request = self.context.get('request')
        if request and self.instance and request.user.pk == self.instance.pk:
            if attrs.get('is_active') is False:
                raise serializers.ValidationError({'is_active': 'You cannot deactivate your own account.'})
            if 'role' in attrs and attrs['role'] != User.Role.ADMIN and self.instance.is_admin:
                raise serializers.ValidationError({'role': 'You cannot remove your own Administrator role.'})
        return attrs
