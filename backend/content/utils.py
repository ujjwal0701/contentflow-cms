from html import escape
from html.parser import HTMLParser
import math
import re

from django.utils import timezone
from django.utils.text import slugify


ALLOWED_HTML_TAGS = {
    'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'sub', 'sup',
    'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
    'a', 'img',
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    'div', 'span',
}

VOID_HTML_TAGS = {'br', 'hr', 'img'}

ALLOWED_HTML_ATTRS = {
    'a': {'href', 'title', 'target', 'rel'},
    'img': {'src', 'alt', 'title', 'width', 'height'},
    'th': {'colspan', 'rowspan', 'style'},
    'td': {'colspan', 'rowspan', 'style'},
    'p': {'style'},
    'h1': {'style'},
    'h2': {'style'},
    'h3': {'style'},
    'h4': {'style'},
    'h5': {'style'},
    'h6': {'style'},
    'code': {'class'},
    'pre': {'class'},
    'div': {'style'},
}

SAFE_URL_PREFIXES = ('http://', 'https://', '/', 'mailto:', '#')
SAFE_STYLE_PROP_RE = re.compile(r'^text-align\s*:\s*(left|center|right|justify)$', re.IGNORECASE)
STRIP_CONTENT_TAGS = {'script', 'style', 'iframe', 'object', 'embed'}


class _ContentSanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in STRIP_CONTENT_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth or tag not in ALLOWED_HTML_TAGS:
            return

        allowed = ALLOWED_HTML_ATTRS.get(tag, set())
        cleaned_attrs = []
        for name, value in attrs:
            name = name.lower()
            if name not in allowed or value is None:
                continue
            val = value.strip()
            if name in ('href', 'src'):
                lowered = val.lower().replace(' ', '')
                if not any(lowered.startswith(prefix) for prefix in SAFE_URL_PREFIXES):
                    continue
            if name == 'style':
                safe_rules = [
                    rule.strip()
                    for rule in val.split(';')
                    if SAFE_STYLE_PROP_RE.match(rule.strip())
                ]
                if not safe_rules:
                    continue
                val = '; '.join(safe_rules)
            cleaned_attrs.append(f'{name}="{escape(val, quote=True)}"')

        attr_str = (' ' + ' '.join(cleaned_attrs)) if cleaned_attrs else ''
        if tag in VOID_HTML_TAGS:
            self.parts.append(f'<{tag}{attr_str} />')
        else:
            self.parts.append(f'<{tag}{attr_str}>')

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in STRIP_CONTENT_TAGS:
            if self._skip_depth > 0:
                self._skip_depth -= 1
            return
        if self._skip_depth or tag not in ALLOWED_HTML_TAGS or tag in VOID_HTML_TAGS:
            return
        self.parts.append(f'</{tag}>')

    def handle_data(self, data):
        if not self._skip_depth:
            self.parts.append(escape(data))

    def get_html(self) -> str:
        return ''.join(self.parts)


def sanitize_html(raw_html: str) -> str:
    if not raw_html:
        return ''
    parser = _ContentSanitizer()
    parser.feed(raw_html)
    parser.close()
    return parser.get_html()


def strip_html_text(raw_html: str) -> str:
    text = re.sub(r'<[^>]+>', ' ', raw_html or '')
    return re.sub(r'\s+', ' ', text).strip()


def estimate_reading_time(raw_html: str, words_per_minute: int = 200) -> int:
    text = strip_html_text(raw_html)
    if not text:
        return 1
    words = len(text.split())
    return max(1, math.ceil(words / words_per_minute))


def generate_unique_slug(model_class, source_text: str, instance_id=None, max_length: int = 200) -> str:
    base_slug = slugify(source_text)[: max_length - 10].strip('-') or 'item'
    slug = base_slug
    counter = 2
    qs = model_class.objects.all()
    if instance_id is not None:
        qs = qs.exclude(pk=instance_id)
    while qs.filter(slug=slug).exists():
        slug = f'{base_slug}-{counter}'
        counter += 1
    return slug


def publish_due_scheduled_articles() -> int:
    """Transitions scheduled articles whose scheduled_for timestamp has passed to published."""
    from .models import Article

    now = timezone.now()
    due_qs = Article.objects.filter(status=Article.Status.SCHEDULED, scheduled_for__lte=now)
    count = 0
    for article in due_qs:
        article.status = Article.Status.PUBLISHED
        article.published_at = article.scheduled_for or now
        article.save(update_fields=['status', 'published_at', 'updated_at'])
        count += 1
    return count
