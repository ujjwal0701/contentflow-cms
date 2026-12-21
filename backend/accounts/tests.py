from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import PasswordResetToken, User


class AuthenticationAndRBACTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email='admin@test.local',
            username='adminuser',
            password='StrongPassword123!',
        )
        self.editor = User.objects.create_user(
            email='editor@test.local',
            username='editoruser',
            role=User.Role.EDITOR,
            password='StrongPassword123!',
        )
        self.author = User.objects.create_user(
            email='author@test.local',
            username='authoruser',
            role=User.Role.AUTHOR,
            password='StrongPassword123!',
        )

    def _auth_header(self, email, password='StrongPassword123!'):
        resp = self.client.post(reverse('auth-login'), {'email': email, 'password': password}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        return {'HTTP_AUTHORIZATION': f'Bearer {resp.data["tokens"]["access"]}'}, resp.data['tokens']

    def test_register_creates_author_role(self):
        resp = self.client.post(
            reverse('auth-register'),
            {
                'email': 'new@test.local',
                'username': 'newuser',
                'first_name': 'New',
                'last_name': 'Writer',
                'password': 'UniquePassword987!',
                'password_confirm': 'UniquePassword987!',
                'role': User.Role.ADMIN,  # Must be ignored
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['user']['role'], User.Role.AUTHOR)
        self.assertIn('access', resp.data['tokens'])

    def test_login_and_logout_blacklist(self):
        headers, tokens = self._auth_header(self.author.email)
        me_resp = self.client.get(reverse('auth-me'), **headers)
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data['email'], self.author.email)

        logout_resp = self.client.post(reverse('auth-logout'), {'refresh': tokens['refresh']}, format='json', **headers)
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        refresh_resp = self.client.post(reverse('auth-token-refresh'), {'refresh': tokens['refresh']}, format='json')
        self.assertEqual(refresh_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_deactivated_user_cannot_login(self):
        self.author.is_active = False
        self.author.save()
        resp = self.client.post(
            reverse('auth-login'),
            {'email': self.author.email, 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_forgot_and_reset_password_flow(self):
        token = PasswordResetToken.issue_for_user(self.author)
        reset_resp = self.client.post(
            reverse('auth-reset-password'),
            {
                'token': token,
                'new_password': 'BrandNewPassword456!',
                'new_password_confirm': 'BrandNewPassword456!',
            },
            format='json',
        )
        self.assertEqual(reset_resp.status_code, status.HTTP_200_OK)

        # Token cannot be reused
        reuse_resp = self.client.post(
            reverse('auth-reset-password'),
            {
                'token': token,
                'new_password': 'AnotherPassword789!',
                'new_password_confirm': 'AnotherPassword789!',
            },
            format='json',
        )
        self.assertEqual(reuse_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # New password works
        headers, _ = self._auth_header(self.author.email, 'BrandNewPassword456!')
        self.assertIn('HTTP_AUTHORIZATION', headers)

    def test_user_management_restricted_to_admin(self):
        editor_headers, _ = self._auth_header(self.editor.email)
        author_headers, _ = self._auth_header(self.author.email)
        admin_headers, _ = self._auth_header(self.admin.email)

        self.assertEqual(self.client.get(reverse('users-list'), **editor_headers).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(reverse('users-list'), **author_headers).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(reverse('users-list'), **admin_headers).status_code, status.HTTP_200_OK)

    def test_profile_update_and_password_change(self):
        headers, _ = self._auth_header(self.author.email)
        patch_resp = self.client.patch(
            reverse('auth-me'),
            {'first_name': 'Updated', 'bio': 'Updated author bio'},
            format='json',
            **headers,
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['first_name'], 'Updated')

        pw_resp = self.client.post(
            reverse('auth-change-password'),
            {
                'current_password': 'StrongPassword123!',
                'new_password': 'ChangedPassword321!',
                'new_password_confirm': 'ChangedPassword321!',
            },
            format='json',
            **headers,
        )
        self.assertEqual(pw_resp.status_code, status.HTTP_200_OK)
