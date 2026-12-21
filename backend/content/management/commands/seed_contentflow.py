"""
Management command to seed ContentFlow CMS with realistic sample data.
Safe to run multiple times (idempotent).
"""
from datetime import timedelta
from io import BytesIO

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.utils import timezone
from PIL import Image, ImageDraw

from accounts.models import User
from content.models import Article, ArticleTag, Category, SEOMetadata, SiteSEOSettings, Tag
from media_library.models import Media


def _make_editorial_banner(primary_rgb, accent_rgb, stripe_rgb, size=(1200, 675)) -> bytes:
    """Generates a clean geometric editorial cover PNG using Pillow."""
    w, h = size
    img = Image.new('RGB', size, primary_rgb)
    draw = ImageDraw.Draw(img)

    # Diagonal layered bands for a distinct modern editorial graphic
    draw.polygon([(int(w * 0.52), 0), (w, 0), (w, h), (int(w * 0.34), h)], fill=accent_rgb)
    draw.ellipse((int(w * 0.62), int(h * 0.14), int(w * 0.96), int(h * 0.86)), fill=stripe_rgb)
    draw.rectangle((64, h - 96, 260, h - 82), fill=stripe_rgb)
    draw.rectangle((64, h - 68, 180, h - 58), fill=(255, 255, 255))
    # Subtle grid dots on the left panel
    for gx in range(72, int(w * 0.44), 56):
        for gy in range(72, h - 140, 56):
            draw.ellipse((gx, gy, gx + 6, gy + 6), fill=accent_rgb)

    buffer = BytesIO()
    img.save(buffer, format='PNG', optimize=True)
    return buffer.getvalue()


class Command(BaseCommand):
    help = 'Populate the database with sample users, media, categories, tags, and articles.'

    def handle(self, *args, **options):
        self.stdout.write('Seeding ContentFlow sample data...')

        # 1. Users across all three roles
        users_spec = [
            {
                'email': 'admin@contentflow.local',
                'username': 'ujjwal.admin',
                'first_name': 'Ujjwal',
                'last_name': 'Singh',
                'role': User.Role.ADMIN,
                'job_title': 'Platform Administrator',
                'bio': 'Oversees editorial workflows, access control, and site-wide publishing standards.',
                'is_staff': True,
                'is_superuser': True,
                'password': 'AdminPassword123!',
            },
            {
                'email': 'editor@contentflow.local',
                'username': 'david.editor',
                'first_name': 'David',
                'last_name': 'Kim',
                'role': User.Role.EDITOR,
                'job_title': 'Managing Editor',
                'bio': 'Reviews drafts, organizes taxonomy, and coordinates the monthly publishing calendar.',
                'is_staff': True,
                'is_superuser': False,
                'password': 'EditorPassword123!',
            },
            {
                'email': 'author@contentflow.local',
                'username': 'sara.author',
                'first_name': 'Sara',
                'last_name': 'Alvarez',
                'role': User.Role.AUTHOR,
                'job_title': 'Technical Writer',
                'bio': 'Writes practical engineering guides, architecture notes, and release documentation.',
                'is_staff': False,
                'is_superuser': False,
                'password': 'AuthorPassword123!',
            },
        ]

        users = {}
        for spec in users_spec:
            password = spec.pop('password')
            user, created = User.objects.get_or_create(email=spec['email'], defaults=spec)
            if created:
                user.set_password(password)
                user.save()
                self.stdout.write(f'  Created user: {user.email} ({user.role})')
            users[user.role] = user

        # 2. Global Site SEO Settings
        SiteSEOSettings.objects.get_or_create(
            pk=1,
            defaults={
                'site_title': 'ContentFlow',
                'title_separator': '—',
                'default_meta_description': (
                    'Practical articles on software architecture, web engineering, design systems, and content operations.'
                ),
                'base_url': 'https://contentflow.example.com',
                'default_robots_index': True,
                'twitter_handle': '@contentflow_cms',
            },
        )

        # 3. Categories
        categories_spec = [
            ('Engineering', 'Backend architecture, API design, database tuning, and runtime performance.', '#0f766e'),
            ('Design Systems', 'Typography, layout grids, accessibility checklists, and component standards.', '#0369a1'),
            ('Product Strategy', 'Roadmapping, editorial planning, analytics, and team workflows.', '#b45309'),
            ('DevOps & Cloud', 'Container setups, CI pipelines, environment configuration, and observability.', '#4338ca'),
            ('Tutorials', 'Step-by-step walkthroughs for developers, editors, and content teams.', '#047857'),
        ]
        categories = {}
        for name, description, color in categories_spec:
            cat, _ = Category.objects.get_or_create(
                name=name,
                defaults={'description': description, 'accent_color': color},
            )
            categories[name] = cat

        # 4. Tags
        tag_names = [
            'Django',
            'React',
            'PostgreSQL',
            'REST API',
            'Authentication',
            'Accessibility',
            'Performance',
            'SEO',
            'Workflow',
            'Testing',
        ]
        tags = {}
        for tname in tag_names:
            tag, _ = Tag.objects.get_or_create(name=tname)
            tags[tname] = tag

        # 5. Sample Media (5 editorial PNGs + 2 documents)
        banners_spec = [
            ('API Architecture Cover', 'api-architecture-cover.png', 'Geometric teal cover representing layered REST API architecture', (15, 118, 110), (17, 94, 89), (94, 234, 212)),
            ('Database Indexing Banner', 'database-indexing-banner.png', 'Slate blue abstract banner for PostgreSQL indexing guide', (30, 41, 59), (51, 65, 85), (56, 189, 248)),
            ('Design Grid Illustration', 'design-grid-illustration.png', 'Warm amber editorial cover for layout and design systems', (120, 53, 15), (146, 64, 14), (251, 191, 36)),
            ('Release Workflow Cover', 'release-workflow-cover.png', 'Indigo editorial header representing scheduled content releases', (49, 46, 129), (67, 56, 202), (165, 180, 252)),
            ('Accessibility Checklist Banner', 'accessibility-checklist-banner.png', 'Emerald banner for web accessibility documentation', (6, 95, 70), (4, 120, 87), (110, 231, 183)),
        ]
        media_items = {}
        for title, filename, alt_text, c1, c2, c3 in banners_spec:
            existing = Media.objects.filter(title=title).first()
            if existing:
                media_items[title] = existing
                continue
            png_bytes = _make_editorial_banner(c1, c2, c3)
            item = Media(
                title=title,
                original_filename=filename,
                file_type=Media.FileType.IMAGE,
                mime_type='image/png',
                file_size=len(png_bytes),
                alt_text=alt_text,
                width=1200,
                height=675,
                uploaded_by=users[User.Role.ADMIN],
            )
            item.file.save(filename, ContentFile(png_bytes), save=True)
            media_items[title] = item

        docs_spec = [
            (
                'Editorial Style Guide',
                'editorial-style-guide.md',
                'Markdown style guide for contributors',
                b'# Editorial Style Guide\n\n## Voice\nWrite directly, favor short paragraphs, and explain jargon on first use.\n\n## Formatting\n- Use one H1 per page.\n- Include descriptive alt text on every featured image.\n- Keep meta descriptions between 140 and 160 characters.\n',
                'text/markdown',
            ),
            (
                'Q4 Publishing Schedule',
                'q4-publishing-schedule.csv',
                'CSV calendar tracking planned article releases',
                b'Week,Title,Category,Owner,Status\nWeek 1,Designing Reliable REST APIs,Engineering,Ujjwal Singh,Published\nWeek 2,PostgreSQL Indexing Basics,Engineering,Sara Alvarez,Published\nWeek 3,Accessible Form Patterns,Design Systems,David Kim,Scheduled\n',
                'text/csv',
            ),
        ]
        for title, filename, alt_text, content_bytes, mime_type in docs_spec:
            if Media.objects.filter(title=title).exists():
                continue
            doc = Media(
                title=title,
                original_filename=filename,
                file_type=Media.FileType.DOCUMENT,
                mime_type=mime_type,
                file_size=len(content_bytes),
                alt_text=alt_text,
                uploaded_by=users[User.Role.EDITOR],
            )
            doc.file.save(filename, ContentFile(content_bytes), save=True)

        # 6. Realistic Articles distributed across the last 6 months
        now = timezone.now()
        articles_spec = [
            {
                'title': 'Designing Predictable REST APIs with Django REST Framework',
                'excerpt': 'Conventions for resource naming, pagination envelopes, validation errors, and clean serializer boundaries.',
                'category': 'Engineering',
                'author': User.Role.ADMIN,
                'tags': ['Django', 'REST API', 'Testing'],
                'image': 'API Architecture Cover',
                'status': Article.Status.PUBLISHED,
                'days_ago': 142,
                'views': 640,
                'meta_title': 'Predictable REST API Design in Django REST Framework',
                'meta_description': 'Learn practical conventions for naming endpoints, handling pagination, and structuring serializers in Django REST Framework.',
                'content': (
                    '<h2>Start with consistent resource nouns</h2>'
                    '<p>Well-structured APIs make frontend integration faster and reduce surprising edge cases. Keep URLs focused on plural resource collections and reserve HTTP verbs for state changes.</p>'
                    '<blockquote>Consistency beats cleverness when multiple developers maintain the same contract over several years.</blockquote>'
                    '<h3>Recommended pagination envelope</h3>'
                    '<pre><code>{\n  "count": 48,\n  "total_pages": 5,\n  "current_page": 1,\n  "results": []\n}</code></pre>'
                    '<ul><li>Return <strong>400</strong> for validation errors with field-level details.</li>'
                    '<li>Return <strong>401</strong> for missing or expired tokens.</li>'
                    '<li>Return <strong>403</strong> when a user lacks permission for a resource.</li></ul>'
                ),
            },
            {
                'title': 'PostgreSQL Indexing Strategies for Read-Heavy Dashboards',
                'excerpt': 'When to add composite B-tree indexes, avoid unnecessary sequential scans, and measure query plans.',
                'category': 'Engineering',
                'author': User.Role.AUTHOR,
                'tags': ['PostgreSQL', 'Performance', 'Django'],
                'image': 'Database Indexing Banner',
                'status': Article.Status.PUBLISHED,
                'days_ago': 115,
                'views': 518,
                'meta_title': 'PostgreSQL Indexing for Fast Dashboards',
                'meta_description': 'Practical guidance on composite B-tree indexes, query plans, and keeping editorial dashboards responsive.',
                'content': (
                    '<h2>Measure before adding indexes</h2>'
                    '<p>Every index speeds up reads while adding write overhead. Run <code>EXPLAIN ANALYZE</code> against realistic row counts before changing production schemas.</p>'
                    '<table><thead><tr><th>Query Pattern</th><th>Recommended Index</th></tr></thead>'
                    '<tbody><tr><td>Filter by status, sort by published date</td><td>Composite (status, published_at)</td></tr>'
                    '<tr><td>Lookup article by URL slug</td><td>Unique index on slug</td></tr></tbody></table>'
                    '<p>Revisit unused indexes during quarterly maintenance to keep vacuum cycles lean.</p>'
                ),
            },
            {
                'title': 'Building a Modular Design System with Tailwind CSS',
                'excerpt': 'Organizing color tokens, spacing rules, and reusable component states for editorial applications.',
                'category': 'Design Systems',
                'author': User.Role.EDITOR,
                'tags': ['React', 'Accessibility'],
                'image': 'Design Grid Illustration',
                'status': Article.Status.PUBLISHED,
                'days_ago': 92,
                'views': 412,
                'meta_title': 'Modular Design Systems with Tailwind CSS',
                'meta_description': 'How to structure color scales, typography tokens, and accessible React primitives using Tailwind CSS.',
                'content': (
                    '<h2>Keep tokens purposeful</h2>'
                    '<p>Limit your core palette to one primary brand accent, a calm neutral surface scale, and clear semantic colors for success, warning, and destructive actions.</p>'
                    '<ol><li>Define spacing rhythm across cards, forms, and tables.</li>'
                    '<li>Pair muted labels with high-contrast body text.</li>'
                    '<li>Standardize focus rings for keyboard navigation.</li></ol>'
                ),
            },
            {
                'title': 'Implementing Role-Based Access Control with JWT',
                'excerpt': 'Protecting endpoints with custom permission classes, refresh token rotation, and least-privilege defaults.',
                'category': 'Engineering',
                'author': User.Role.ADMIN,
                'tags': ['Authentication', 'Django', 'REST API'],
                'image': 'API Architecture Cover',
                'status': Article.Status.PUBLISHED,
                'days_ago': 74,
                'views': 789,
                'meta_title': 'RBAC and JWT Security in Django & React',
                'meta_description': 'Design clean Administrator, Editor, and Author permission rules backed by short-lived JWT access tokens.',
                'content': (
                    '<h2>Enforce permissions on the server</h2>'
                    '<p>Hiding buttons in the browser improves usability, but real security lives in backend permission checks. Always validate object ownership before updating or deleting content.</p>'
                    '<ul><li><strong>Administrator:</strong> Users, roles, global settings, and all content.</li>'
                    '<li><strong>Editor:</strong> Categories, tags, media, and editorial review across authors.</li>'
                    '<li><strong>Author:</strong> Drafts and published articles they own.</li></ul>'
                ),
            },
            {
                'title': 'Editorial Calendars That Keep Teams on Schedule',
                'excerpt': 'Practical status workflows for moving drafts from outline to review to scheduled publication.',
                'category': 'Product Strategy',
                'author': User.Role.EDITOR,
                'tags': ['Workflow', 'SEO'],
                'image': 'Release Workflow Cover',
                'status': Article.Status.PUBLISHED,
                'days_ago': 55,
                'views': 305,
                'meta_title': 'Running a Reliable Editorial Publishing Calendar',
                'meta_description': 'Use clear draft, review, and scheduled states to reduce last-minute bottlenecks in content teams.',
                'content': (
                    '<h2>Reduce handoff friction</h2>'
                    '<p>A predictable workflow keeps writers focused on quality and editors focused on timing. Pair every draft with a target category, SEO description, and verified cover image before scheduling.</p>'
                    '<p>Review upcoming scheduled articles each Monday to balance topic variety across the month.</p>'
                ),
            },
            {
                'title': 'Web Accessibility Essentials for Content Editors',
                'excerpt': 'Simple habits around heading order, link labels, color contrast, and descriptive alt text.',
                'category': 'Design Systems',
                'author': User.Role.EDITOR,
                'tags': ['Accessibility', 'SEO'],
                'image': 'Accessibility Checklist Banner',
                'status': Article.Status.PUBLISHED,
                'days_ago': 38,
                'views': 274,
                'meta_title': 'Accessibility Checklist for Editors and Writers',
                'meta_description': 'A practical checklist covering headings, alt text, descriptive links, and readable contrast.',
                'content': (
                    '<h2>Small edits make big differences</h2>'
                    '<p>Accessibility begins long before code ships. Authors shape screen-reader navigation every time they structure headings or describe an image.</p>'
                    '<ul><li>Never skip heading levels purely for font size.</li>'
                    '<li>Write alt text explaining what matters in the image.</li>'
                    '<li>Avoid generic link labels like "click here".</li></ul>'
                ),
            },
            {
                'title': 'On-Page SEO Fundamentals for Modern Blogs',
                'excerpt': 'Writing concise meta descriptions, clean URL slugs, and structured internal links that readers appreciate.',
                'category': 'Product Strategy',
                'author': User.Role.AUTHOR,
                'tags': ['SEO', 'Workflow'],
                'image': 'Design Grid Illustration',
                'status': Article.Status.PUBLISHED,
                'days_ago': 21,
                'views': 390,
                'meta_title': 'On-Page SEO Basics for Content Teams',
                'meta_description': 'Optimize titles, slugs, meta descriptions, and image alt text without keyword stuffing.',
                'content': (
                    '<h2>Write for people first</h2>'
                    '<p>Clear URL slugs and accurate summaries improve click-through rates from search results without sacrificing readability. Aim for meta titles under 60 characters and descriptions near 150 characters.</p>'
                ),
            },
            {
                'title': 'Deploying Django and Vite Apps with Clean Environment Configs',
                'excerpt': 'Separating local SQLite development from production PostgreSQL, CORS allowlists, and secret management.',
                'category': 'DevOps & Cloud',
                'author': User.Role.ADMIN,
                'tags': ['Django', 'PostgreSQL', 'React'],
                'image': 'Release Workflow Cover',
                'status': Article.Status.PUBLISHED,
                'days_ago': 9,
                'views': 198,
                'meta_title': 'Environment Config Guide for Django & React',
                'meta_description': 'Keep secrets out of source control and switch cleanly between SQLite and PostgreSQL using .env files.',
                'content': (
                    '<h2>Never commit real credentials</h2>'
                    '<p>Provide an accurate <code>.env.example</code> documenting every required variable, and verify that <code>.env</code> is listed in <code>.gitignore</code> before your first commit.</p>'
                ),
            },
            {
                'title': 'Writing Reliable API Integration Tests in Django',
                'excerpt': 'Verifying authentication flows, permission denials, file uploads, and edge cases with APITestCase.',
                'category': 'Tutorials',
                'author': User.Role.AUTHOR,
                'tags': ['Testing', 'Django', 'REST API'],
                'image': 'Database Indexing Banner',
                'status': Article.Status.DRAFT,
                'days_ago': 6,
                'views': 0,
                'meta_title': '',
                'meta_description': 'Draft outline covering APITestCase patterns for CRUD endpoints and role permissions.',
                'content': (
                    '<h2>Test both happy paths and refusals</h2>'
                    '<p>Every protected endpoint deserves at least one test verifying that an unauthenticated request fails with 401 and a lower-privilege role fails with 403.</p>'
                ),
            },
            {
                'title': 'Optimizing Rich Media Uploads for Faster Page Loads',
                'excerpt': 'Practical guidance on aspect ratios, file size limits, MIME validation, and WebP compression.',
                'category': 'Tutorials',
                'author': User.Role.AUTHOR,
                'tags': ['Performance', 'Workflow'],
                'image': None,
                'status': Article.Status.DRAFT,
                'days_ago': 3,
                'views': 0,
                'meta_title': 'Optimizing CMS Image Uploads',
                'meta_description': '',
                'content': (
                    '<h2>Validate on upload</h2>'
                    '<p>Restrict file extensions and sizes early on the server so oversized assets never slow down article pages or exhaust disk quotas.</p>'
                ),
            },
            {
                'title': 'Quarterly Content Audit Playbook',
                'excerpt': 'Steps for identifying outdated posts, fixing missing metadata, and refreshing top-performing guides.',
                'category': 'Product Strategy',
                'author': User.Role.EDITOR,
                'tags': ['SEO', 'Workflow'],
                'image': 'Accessibility Checklist Banner',
                'status': Article.Status.SCHEDULED,
                'days_ago': 2,
                'scheduled_days_ahead': 5,
                'views': 0,
                'meta_title': 'Quarterly Content Audit Playbook',
                'meta_description': 'A repeatable checklist to refresh older articles and resolve missing SEO metadata.',
                'content': (
                    '<h2>Audit once a quarter</h2>'
                    '<p>Sort your archive by last updated date, verify internal links, and update screenshots or code snippets whenever dependencies ship breaking changes.</p>'
                ),
            },
            {
                'title': 'Building Accessible Data Tables in React',
                'excerpt': 'Keyboard-friendly sorting, clear empty states, responsive overflow wrappers, and pagination labels.',
                'category': 'Design Systems',
                'author': User.Role.ADMIN,
                'tags': ['React', 'Accessibility', 'Performance'],
                'image': 'Design Grid Illustration',
                'status': Article.Status.SCHEDULED,
                'days_ago': 1,
                'scheduled_days_ahead': 12,
                'views': 0,
                'meta_title': 'Accessible React Data Tables Guide',
                'meta_description': 'Design readable admin tables with proper headers, pagination controls, and mobile support.',
                'content': (
                    '<h2>Semantics before styling</h2>'
                    '<p>Always use native table headers with scope attributes, keep row actions concise, and wrap wide tables in horizontal scroll containers on smaller viewports.</p>'
                ),
            },
        ]

        created_articles = 0
        for spec in articles_spec:
            if Article.objects.filter(title=spec['title']).exists():
                continue
            created_dt = now - timedelta(days=spec['days_ago'])
            published_dt = created_dt + timedelta(hours=4) if spec['status'] == Article.Status.PUBLISHED else None
            scheduled_dt = (
                now + timedelta(days=spec.get('scheduled_days_ahead', 7))
                if spec['status'] == Article.Status.SCHEDULED
                else None
            )
            featured_media = media_items.get(spec['image']) if spec['image'] else None

            article = Article.objects.create(
                title=spec['title'],
                excerpt=spec['excerpt'],
                content=spec['content'],
                featured_image=featured_media,
                author=users[spec['author']],
                category=categories[spec['category']],
                status=spec['status'],
                view_count=spec['views'],
                published_at=published_dt,
                scheduled_for=scheduled_dt,
            )
            # Backdate created_at and updated_at so dashboard monthly charts show authentic history
            Article.objects.filter(pk=article.pk).update(created_at=created_dt, updated_at=published_dt or created_dt)

            for tag_name in spec['tags']:
                ArticleTag.objects.create(article=article, tag=tags[tag_name])

            SEOMetadata.objects.create(
                article=article,
                meta_title=spec['meta_title'],
                meta_description=spec['meta_description'],
                featured_image_alt=featured_media.alt_text if featured_media and spec['status'] == Article.Status.PUBLISHED else '',
                no_index=(spec['status'] == Article.Status.DRAFT),
            )
            created_articles += 1

        self.stdout.write(self.style.SUCCESS(f'Seeding complete. Created {created_articles} new articles.'))
        self.stdout.write('Demo credentials:')
        self.stdout.write('  Admin : admin@contentflow.local / AdminPassword123!')
        self.stdout.write('  Editor: editor@contentflow.local / EditorPassword123!')
        self.stdout.write('  Author: author@contentflow.local / AuthorPassword123!')
