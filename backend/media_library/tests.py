from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User


class MediaUploadTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='uploader@media.local',
            username='uploader',
            role=User.Role.AUTHOR,
            password='StrongPassword123!',
        )
        resp = self.client.post(
            reverse('auth-login'),
            {'email': self.user.email, 'password': 'StrongPassword123!'},
            format='json',
        )
        self.headers = {'HTTP_AUTHORIZATION': f'Bearer {resp.data["tokens"]["access"]}'}

    def _make_png(self):
        buf = BytesIO()
        Image.new('RGB', (120, 80), color=(15, 118, 110)).save(buf, format='PNG')
        return SimpleUploadedFile('sample.png', buf.getvalue(), content_type='image/png')

    def test_upload_and_delete_valid_image(self):
        resp = self.client.post(
            reverse('media-list'),
            {'title': 'Test Banner', 'file': self._make_png(), 'alt_text': 'Teal test image'},
            format='multipart',
            **self.headers,
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['file_type'], 'image')
        self.assertEqual(resp.data['width'], 120)
        self.assertEqual(resp.data['height'], 80)

        media_id = resp.data['id']
        del_resp = self.client.delete(reverse('media-detail', args=[media_id]), **self.headers)
        self.assertEqual(del_resp.status_code, status.HTTP_204_NO_CONTENT)

    def test_reject_unsupported_extension(self):
        bad_file = SimpleUploadedFile('script.exe', b'binarydata', content_type='application/octet-stream')
        resp = self.client.post(
            reverse('media-list'),
            {'title': 'Bad File', 'file': bad_file},
            format='multipart',
            **self.headers,
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
