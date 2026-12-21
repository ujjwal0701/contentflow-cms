# ContentFlow — Content Management System

ContentFlow is a full-stack content management system built with **React**, **Tailwind CSS**, **Django REST Framework**, and **PostgreSQL** (with SQLite supported for quick local setup). It provides an editorial dashboard for drafting, scheduling, publishing, and organizing digital content with role-based permissions, a media library, and SEO controls.

## Overview

ContentFlow separates the React single-page frontend from a modular Django REST API. Authentication uses rotating JSON Web Tokens (JWT) with refresh-token blacklisting on sign-out, and access rules are enforced on the server across three roles: **Administrator**, **Editor**, and **Author**.

## Key Features

- **Authentication & Accounts**
  - Registration, login, and logout with JWT access/refresh tokens and token blacklisting.
  - Forgot-password and single-use, expiring token-based password reset flow.
  - Profile settings page for name, username, job title, bio, avatar upload, and password changes.
- **Role-Based Access Control**
  - **Administrator**: User and role management, global SEO defaults, taxonomy, media, and all articles.
  - **Editor**: Categories, tags, media library, and editorial management across all articles.
  - **Author**: Create, edit, publish, and delete own articles; upload and delete own media files.
- **Editorial Dashboard**
  - Live database metrics for published, draft, and scheduled articles, registered users, categories, tags, and media.
  - Six-month created vs. published bar chart, status breakdown chart, and category distribution bars.
  - Recently created and recently updated article tables.
- **Article Management & Publishing Workflow**
  - Full CRUD with draft, scheduled, and published states.
  - Automatic promotion of scheduled articles once their target timestamp is reached.
  - Search by title, category, or tag; filter by status, category, tag, and author; sort and paginate.
  - One-click draft duplication and live article preview modal.
- **Rich Text Editor**
  - Formatting controls for bold, italic, underline, headings (H1–H3), bullet and numbered lists, blockquotes, code blocks, text alignment, hyperlinks, tables, and inline images from the media library.
  - Server-side HTML sanitization to strip unsafe tags and attributes before saving.
- **Media Library**
  - Drag-and-drop and click uploads for images (`jpg`, `jpeg`, `png`, `webp`, `gif`, up to 5 MB) and documents (`pdf`, `doc`, `docx`, `txt`, `md`, `csv`, up to 10 MB).
  - Extension, MIME type, and file size validation, image dimension extraction, search, preview modal, metadata editing, URL copy, and deletion.
- **Categories & Tags**
  - Create, edit, and delete categories (with custom accent colors and article counts) and tags.
  - Explicit `ArticleTag` join model linking articles and tags cleanly.
- **SEO Management**
  - Per-article meta title, meta description, URL slug, featured image alt text, canonical URL, `noindex` flag, and live search snippet preview.
  - Global site SEO defaults (Administrator-editable) and an automated SEO checklist scoring every article.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios, Lucide React, Recharts, Tiptap |
| Backend | Python, Django 5, Django REST Framework, SimpleJWT, django-filter, django-cors-headers, Pillow |
| Database | PostgreSQL (production / optional local) or SQLite (default local dev) |
| Utilities | python-dotenv, WhiteNoise, psycopg 3 |

## Application Architecture

```text
contentflow-cms/
├── backend/
│   ├── config/            # Settings, URL routing, WSGI/ASGI entrypoints
│   ├── accounts/          # Custom User model, JWT auth, reset tokens, RBAC permissions
│   ├── media_library/     # Media model, upload validators, CRUD endpoints
│   ├── content/           # Category, Tag, Article, ArticleTag, SEO, dashboard API & seed command
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/    # Layout, navigation, rich editor, modals, UI primitives
│   │   ├── context/       # AuthContext and ToastContext
│   │   ├── pages/         # 12+ routes covering auth, dashboard, content, media, taxonomy, users, SEO
│   │   ├── services/      # Axios client with token refresh and API endpoint wrappers
│   │   └── utils/         # Date, file size, and slug formatting helpers
│   ├── package.json
│   └── .env.example
├── docs/screenshots/      # Place captured application screenshots here
├── .env.example
└── .gitignore
```

## Database Schema Overview

- **User (`accounts.User`)**: Email-based login, unique username, role (`administrator`, `editor`, `author`), profile details, avatar, active state, timestamps.
- **PasswordResetToken (`accounts.PasswordResetToken`)**: Foreign key to `User`, SHA-256 token hash, expiration timestamp, single-use flag.
- **Media (`media_library.Media`)**: File storage reference, original filename, file type (`image` / `document`), MIME type, size, dimensions, alt text, uploader foreign key.
- **Category (`content.Category`)**: Name, unique slug, description, accent color.
- **Tag (`content.Tag`)**: Name, unique slug.
- **Article (`content.Article`)**: Title, unique slug, excerpt, sanitized HTML content, optional featured image FK (`Media`), author FK (`User`), optional category FK (`Category`), status (`draft`, `scheduled`, `published`), reading time estimate, view count, scheduled/published/created/updated timestamps.
- **ArticleTag (`content.ArticleTag`)**: Explicit through-table enforcing uniqueness on `(article, tag)` with `assigned_at` timestamp.
- **SEOMetadata (`content.SEOMetadata`)**: One-to-one with `Article` storing meta title, meta description, image alt text, canonical URL, and `no_index`.
- **SiteSEOSettings (`content.SiteSEOSettings`)**: Singleton record storing global default site title, separator, description, base URL, indexing default, and social handle.

## Pages Included

1. Login Page (`/login`)
2. Registration Page (`/register`)
3. Forgot Password (`/forgot-password`) & Reset Password (`/reset-password/:token`)
4. Dashboard (`/`)
5. All Articles (`/articles`)
6. Create Article (`/articles/new`)
7. Edit Article (`/articles/:id/edit`)
8. Media Library (`/media`)
9. Categories (`/categories`)
10. Tags (`/tags`)
11. User Management (`/users`, Administrator only)
12. Profile Settings (`/profile`)
13. SEO Settings (`/seo`)

## Screenshots

Add screenshots to `docs/screenshots/` and reference them here once captured:

- `docs/screenshots/dashboard.png` — Dashboard metrics, charts, and recent activity
- `docs/screenshots/editor.png` — Article editor with rich text toolbar and SEO panel
- `docs/screenshots/media-library.png` — Media upload grid and preview inspector
- `docs/screenshots/user-management.png` — Role management and permissions matrix

## Local Setup & Installation

### Prerequisites

- Python 3.11+
- Node.js 18+ and npm
- PostgreSQL 14+ (optional; SQLite works out of the box)

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/contentflow-cms.git
cd contentflow-cms
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies and copy the environment file:

```bash
pip install -r requirements.txt
cp .env.example .env
```

*(On Windows PowerShell, use `Copy-Item .env.example .env`.)*

Update `backend/.env` with a strong `DJANGO_SECRET_KEY`.

### 3. Database Configuration

**Option A — SQLite (default for quick local development)**

Keep `DB_ENGINE=sqlite` in `backend/.env`.

**Option B — PostgreSQL**

Create a database and user in PostgreSQL, then set these variables in `backend/.env`:

```env
DB_ENGINE=postgresql
POSTGRES_DB=contentflow
POSTGRES_USER=contentflow_user
POSTGRES_PASSWORD=your_strong_password
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=5432
```

### 4. Run Migrations & Seed Sample Data

```bash
python manage.py migrate
python manage.py seed_contentflow
```

The seed command is safe to re-run and creates 3 users, 5 categories, 10 tags, 5 sample PNG cover images, 2 sample documents, and 12 articles spanning six months.

#### Demo Credentials (Local Development Only)

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@contentflow.local` | `AdminPassword123!` |
| Editor | `editor@contentflow.local` | `EditorPassword123!` |
| Author | `author@contentflow.local` | `AuthorPassword123!` |

### 5. Start the Backend Server

```bash
python manage.py runserver 8000
```

The API will be available at `http://127.0.0.1:8000/api/`.

### 6. Frontend Setup & Start

Open a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

*(On Windows PowerShell, use `Copy-Item .env.example .env` and `npm.cmd` if script execution is restricted.)*

Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/media` requests to `http://127.0.0.1:8000` during local development.

### Production Build Check

```bash
cd frontend
npm run build
```

## Environment Variables

See `.env.example`, `backend/.env.example`, and `frontend/.env.example` for complete templates:

- `DJANGO_SECRET_KEY`: Secret key for signing tokens and sessions.
- `DJANGO_DEBUG`: Set to `False` in production.
- `DJANGO_ALLOWED_HOSTS`: Comma-separated allowed hostnames.
- `DB_ENGINE`: `sqlite` or `postgresql`.
- `POSTGRES_*`: Connection settings when `DB_ENGINE=postgresql`.
- `CORS_ALLOWED_ORIGINS`: Comma-separated frontend origins allowed to access the API.
- `FRONTEND_URL`: Base URL used in password reset emails.
- `JWT_ACCESS_TOKEN_MINUTES` / `JWT_REFRESH_TOKEN_DAYS`: Token lifetime configuration.
- `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`: SMTP settings for password resets (defaults to console output in dev).
- `EXPOSE_RESET_LINK_IN_DEV`: Only returns reset links in API responses when `DJANGO_DEBUG=True`; set to `False` in production.
- `VITE_API_BASE_URL`: Frontend API base URL (default `http://127.0.0.1:8000/api`).

## API Documentation

All endpoints are prefixed with `/api/`. Protected endpoints expect `Authorization: Bearer <access_token>`.

### Authentication & Users

| Method | Endpoint | Description | Access |
| --- | --- | --- | --- |
| `POST` | `/auth/register/` | Register a new Author account and receive JWT tokens | Public |
| `POST` | `/auth/login/` | Authenticate with email/password and receive JWT tokens | Public |
| `POST` | `/auth/logout/` | Blacklist refresh token | Authenticated |
| `POST` | `/auth/token/refresh/` | Rotate access and refresh tokens | Public (refresh token) |
| `GET`, `PATCH` | `/auth/me/` | Fetch or update current user profile and avatar | Authenticated |
| `POST` | `/auth/change-password/` | Change current password | Authenticated |
| `POST` | `/auth/forgot-password/` | Request single-use password reset token | Public |
| `POST` | `/auth/reset-password/` | Reset password using token | Public |
| `GET` | `/auth/authors/` | List authors for article filter dropdowns | Authenticated |
| `GET`, `POST` | `/auth/users/` | List or create user accounts | Administrator |
| `GET`, `PATCH`, `DELETE` | `/auth/users/{id}/` | Inspect, update role/status, or delete a user | Administrator |
| `GET` | `/auth/users/role_matrix/` | View permissions granted to each role | Administrator |

### Content, Taxonomy & Dashboard

| Method | Endpoint | Description | Access |
| --- | --- | --- | --- |
| `GET` | `/health/` | Service health check | Public |
| `GET` | `/dashboard/` | Aggregated stats, 6-month chart data, recent articles | Authenticated |
| `GET`, `POST` | `/articles/` | List (search/filter/sort/paginate) or create article | Authenticated |
| `GET`, `PATCH`, `DELETE` | `/articles/{id}/` | Retrieve, update, or delete an article | Owner / Editor / Admin |
| `POST` | `/articles/{id}/publish/` | Publish immediately | Owner / Editor / Admin |
| `POST` | `/articles/{id}/unpublish/` | Move back to draft | Owner / Editor / Admin |
| `POST` | `/articles/{id}/duplicate/` | Create a draft copy | Authenticated |
| `GET`, `POST` | `/categories/` | List (`?all=true` unpaginated) or create category | Read: Auth / Write: Editor, Admin |
| `GET`, `PATCH`, `DELETE` | `/categories/{id}/` | Inspect, update, or delete category | Read: Auth / Write: Editor, Admin |
| `GET`, `POST` | `/tags/` | List (`?all=true` unpaginated) or create tag | Read: Auth / Write: Editor, Admin |
| `GET`, `PATCH`, `DELETE` | `/tags/{id}/` | Inspect, update, or delete tag | Read: Auth / Write: Editor, Admin |

### Media & SEO

| Method | Endpoint | Description | Access |
| --- | --- | --- | --- |
| `GET`, `POST` | `/media/` | Search/filter media or upload image/document (`multipart/form-data`) | Authenticated |
| `GET`, `PATCH`, `DELETE` | `/media/{id}/` | Inspect, edit metadata, or delete uploaded file | Owner / Editor / Admin |
| `GET`, `PATCH` | `/seo/settings/` | Read or update global SEO defaults | Read: Auth / Write: Admin |
| `GET` | `/seo/audit/` | Computed SEO completeness checklist across articles | Authenticated |

## Testing

Run the Django automated test suite covering authentication, JWT blacklisting, password reset tokens, role permissions, article workflows, scheduled publishing, HTML sanitization, filtering, dashboard aggregation, and media upload validation:

```bash
cd backend
python manage.py test accounts media_library content
```

## Future Improvements

- Public-facing blog reader frontend consuming published articles by slug.
- Background task scheduler (Celery Beat) for scheduled publishing at scale and outbound email delivery.
- Article revision history with side-by-side diffs and restore support.
- Object storage integration (S3-compatible storage) for production media files.
- Full-text PostgreSQL search (`SearchVector`) and multi-language content support.

## Acknowledgements & Third-Party Libraries

This application's backend models, permissions, API views, editor integration, dashboard UI, and sample data were written specifically for ContentFlow. It relies on the following open-source libraries:

- **Django** (BSD-3-Clause) and **Django REST Framework** (BSD-3-Clause)
- **djangorestframework-simplejwt** (MIT), **django-cors-headers** (MIT), **django-filter** (BSD-3-Clause)
- **Pillow** (HPND), **psycopg** (LGPL-3.0), **python-dotenv** (BSD-3-Clause), **WhiteNoise** (MIT)
- **React**, **React Router**, **Vite**, **Tailwind CSS**, **Axios**, **Lucide React**, **Recharts**, and **Tiptap** (MIT)

## License

MIT License — feel free to adapt or extend for personal and portfolio use.
