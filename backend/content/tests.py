from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from content.models import Article, Category, Tag


class ContentWorkflowTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email='admin@content.local',
            username='cadmin',
            password='StrongPassword123!',
        )
        self.editor = User.objects.create_user(
            email='editor@content.local',
            username='ceditor',
            role=User.Role.EDITOR,
            password='StrongPassword123!',
        )
        self.author_one = User.objects.create_user(
            email='author1@content.local',
            username='cauthor1',
            role=User.Role.AUTHOR,
            password='StrongPassword123!',
        )
        self.author_two = User.objects.create_user(
            email='author2@content.local',
            username='cauthor2',
            role=User.Role.AUTHOR,
            password='StrongPassword123!',
        )
        self.category = Category.objects.create(name='Backend', description='Server topics')
        self.tag = Tag.objects.create(name='Python')

    def _auth(self, email):
        resp = self.client.post(
            reverse('auth-login'),
            {'email': email, 'password': 'StrongPassword123!'},
            format='json',
        )
        return {'HTTP_AUTHORIZATION': f'Bearer {resp.data["tokens"]["access"]}'}

    def test_article_create_edit_publish_delete_workflow(self):
        headers = self._auth(self.author_one.email)
        create_resp = self.client.post(
            reverse('articles-list'),
            {
                'title': 'Clean Architecture Basics',
                'excerpt': 'Short summary',
                'content': '<h2>Intro</h2><p>Hello world</p><script>alert(1)</script>',
                'category': self.category.id,
                'tag_ids': [self.tag.id],
                'status': Article.Status.DRAFT,
                'seo': {
                    'meta_title': 'Clean Architecture Guide',
                    'meta_description': 'Understanding clean separation of concerns.',
                },
            },
            format='json',
            **headers,
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        article_id = create_resp.data['id']
        self.assertNotIn('<script>', create_resp.data['content'])
        self.assertEqual(create_resp.data['status'], Article.Status.DRAFT)
        self.assertEqual(create_resp.data['seo']['meta_title'], 'Clean Architecture Guide')

        # Edit
        edit_resp = self.client.patch(
            reverse('articles-detail', args=[article_id]),
            {'title': 'Clean Architecture Updated'},
            format='json',
            **headers,
        )
        self.assertEqual(edit_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(edit_resp.data['title'], 'Clean Architecture Updated')

        # Publish
        pub_resp = self.client.post(reverse('articles-publish', args=[article_id]), **headers)
        self.assertEqual(pub_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(pub_resp.data['status'], Article.Status.PUBLISHED)
        self.assertIsNotNone(pub_resp.data['published_at'])

        # Author two cannot edit/delete author one's article
        other_headers = self._auth(self.author_two.email)
        self.assertEqual(
            self.client.patch(
                reverse('articles-detail', args=[article_id]),
                {'title': 'Blocked'},
                format='json',
                **other_headers,
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Editor can edit author one's article
        editor_headers = self._auth(self.editor.email)
        self.assertEqual(
            self.client.patch(
                reverse('articles-detail', args=[article_id]),
                {'title': 'Editor Reviewed Title'},
                format='json',
                **editor_headers,
            ).status_code,
            status.HTTP_200_OK,
        )

        # Delete
        self.assertEqual(
            self.client.delete(reverse('articles-detail', args=[article_id]), **headers).status_code,
            status.HTTP_204_NO_CONTENT,
        )

    def test_scheduled_article_auto_publishes_when_due(self):
        article = Article.objects.create(
            title='Due Scheduled Post',
            content='<p>Ready to go live.</p>',
            author=self.author_one,
            category=self.category,
            status=Article.Status.SCHEDULED,
            scheduled_for=timezone.now() - timedelta(minutes=5),
        )
        headers = self._auth(self.author_one.email)
        resp = self.client.get(reverse('articles-list'), **headers)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        article.refresh_from_db()
        self.assertEqual(article.status, Article.Status.PUBLISHED)

    def test_category_permissions_and_filtering(self):
        author_headers = self._auth(self.author_one.email)
        editor_headers = self._auth(self.editor.email)

        self.assertEqual(
            self.client.post(reverse('categories-list'), {'name': 'Unauthorized'}, format='json', **author_headers).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        cat_resp = self.client.post(
            reverse('categories-list'),
            {'name': 'Frontend', 'description': 'UI engineering'},
            format='json',
            **editor_headers,
        )
        self.assertEqual(cat_resp.status_code, status.HTTP_201_CREATED)

        Article.objects.create(
            title='Django Signals Guide',
            content='<p>Signals</p>',
            author=self.author_one,
            category=self.category,
            status=Article.Status.PUBLISHED,
        )
        Article.objects.create(
            title='React Hooks Deep Dive',
            content='<p>Hooks</p>',
            author=self.author_two,
            category_id=cat_resp.data['id'],
            status=Article.Status.DRAFT,
        )

        search_resp = self.client.get(reverse('articles-list'), {'search': 'Django', 'status': 'published'}, **author_headers)
        self.assertEqual(search_resp.data['count'], 1)
        self.assertEqual(search_resp.data['results'][0]['title'], 'Django Signals Guide')

        dash_resp = self.client.get(reverse('dashboard-stats'), **author_headers)
        self.assertEqual(dash_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_resp.data['counts']['published_articles'], 1)
        self.assertEqual(dash_resp.data['counts']['draft_articles'], 1)
