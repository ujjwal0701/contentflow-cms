"""
Idempotent build-time helper to apply Django migrations and seed sample data
when DATABASE_URL_UNPOOLED or DATABASE_URL is configured (e.g. on Vercel).
"""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))


def main():
    unpooled = os.getenv('DATABASE_URL_UNPOOLED', '').strip()
    pooled = os.getenv('DATABASE_URL', '').strip()
    if not unpooled and not pooled:
        print('No DATABASE_URL configured; skipping remote migrations.')
        return

    # Prefer the unpooled direct connection for schema migrations when available
    if unpooled:
        os.environ['DATABASE_URL'] = unpooled

    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

    import django
    from django.core.management import call_command

    django.setup()
    print('Applying database migrations...')
    call_command('migrate', '--noinput')

    print('Ensuring sample seed data exists (idempotent)...')
    call_command('seed_contentflow')
    print('Database setup complete.')


if __name__ == '__main__':
    main()
