from django.conf import settings
from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.db.models import Count, Q
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from .models import PasswordResetToken, User
from .permissions import IsAdministrator
from .serializers import (
    AdminUserCreateSerializer,
    AdminUserUpdateSerializer,
    ChangePasswordSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    ResetPasswordSerializer,
    UserDetailSerializer,
    get_role_permissions_summary,
)


def build_token_pair(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        tokens = build_token_pair(user)
        return Response(
            {
                'user': UserDetailSerializer(user, context={'request': request}).data,
                'tokens': tokens,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()
        password = serializer.validated_data['password']

        existing_user = User.objects.filter(email=email).first()
        if existing_user and not existing_user.is_active and existing_user.check_password(password):
            return Response(
                {'detail': 'Your account has been deactivated. Contact an administrator.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        user = authenticate(request, username=email, password=password)
        if user is None:
            return Response(
                {'detail': 'Invalid email or password.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        tokens = build_token_pair(user)
        return Response(
            {
                'user': UserDetailSerializer(user, context={'request': request}).data,
                'tokens': tokens,
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


class RefreshJWTView(TokenRefreshView):
    permission_classes = [permissions.AllowAny]


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        user = User.objects.annotate(article_count=Count('articles')).get(pk=request.user.pk)
        return Response(UserDetailSerializer(user, context={'request': request}).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user = User.objects.annotate(article_count=Count('articles')).get(pk=user.pk)
        return Response(UserDetailSerializer(user, context={'request': request}).data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password', 'updated_at'])
        return Response({'detail': 'Password updated successfully.'}, status=status.HTTP_200_OK)


class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()

        response_payload = {
            'detail': 'If an account matches that email address, a password reset link has been sent.',
        }

        user = User.objects.filter(email=email, is_active=True).first()
        if user:
            raw_token = PasswordResetToken.issue_for_user(user)
            reset_url = f'{settings.FRONTEND_URL}/reset-password/{raw_token}'
            send_mail(
                subject='ContentFlow password reset request',
                message=(
                    f'Hello {user.full_name},\n\n'
                    f'Use the link below to reset your ContentFlow password (valid for 60 minutes):\n'
                    f'{reset_url}\n\n'
                    'If you did not request this, you can safely ignore this message.'
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
            if settings.DEBUG and settings.EXPOSE_RESET_LINK_IN_DEV:
                response_payload['dev_reset_url'] = reset_url
                response_payload['dev_reset_token'] = raw_token

        return Response(response_payload, status=status.HTTP_200_OK)


class ResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token_hash = PasswordResetToken.hash_token(serializer.validated_data['token'].strip())
        reset_record = PasswordResetToken.objects.select_related('user').filter(token_hash=token_hash).first()

        if not reset_record or not reset_record.is_valid:
            return Response(
                {'detail': 'This password reset link is invalid or has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = reset_record.user
        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password', 'updated_at'])

        reset_record.used = True
        reset_record.save(update_fields=['used'])
        return Response({'detail': 'Your password has been reset. You can now sign in.'}, status=status.HTTP_200_OK)


class UserViewSet(viewsets.ModelViewSet):
    """Administrator endpoint for managing accounts, roles, and activation status."""

    permission_classes = [IsAdministrator]
    filterset_fields = ('role', 'is_active')
    search_fields = ('email', 'username', 'first_name', 'last_name', 'job_title')
    ordering_fields = ('date_joined', 'email', 'role', 'username')
    ordering = ('-date_joined',)

    def get_queryset(self):
        return User.objects.annotate(article_count=Count('articles')).order_by('-date_joined')

    def get_serializer_class(self):
        if self.action == 'create':
            return AdminUserCreateSerializer
        if self.action in ('update', 'partial_update'):
            return AdminUserUpdateSerializer
        return UserDetailSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user = User.objects.annotate(article_count=Count('articles')).get(pk=user.pk)
        return Response(
            UserDetailSerializer(user, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user = User.objects.annotate(article_count=Count('articles')).get(pk=user.pk)
        return Response(UserDetailSerializer(user, context={'request': request}).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.pk == request.user.pk:
            return Response(
                {'detail': 'You cannot delete your own account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'])
    def role_matrix(self, request):
        matrix = [
            {
                'role': role_value,
                'label': role_label,
                'permissions': get_role_permissions_summary(role_value),
            }
            for role_value, role_label in User.Role.choices
        ]
        return Response(matrix)


class AuthorChoicesView(generics.ListAPIView):
    """Provides lightweight author list for article filtering dropdowns."""

    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def list(self, request, *args, **kwargs):
        users = User.objects.filter(Q(is_active=True) | Q(articles__isnull=False)).distinct().order_by('first_name', 'username')
        data = [
            {
                'id': u.id,
                'full_name': u.full_name,
                'username': u.username,
                'role': u.role,
            }
            for u in users
        ]
        return Response(data)
