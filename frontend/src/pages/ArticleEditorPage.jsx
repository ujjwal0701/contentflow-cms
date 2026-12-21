import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  Save,
  Send,
  Trash2,
  Image as ImageIcon,
  CalendarClock,
  Globe,
  X,
} from 'lucide-react';
import { articleService, categoryService, tagService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { slugifyText, toDateTimeLocalValue } from '../utils/format';
import { Button, Card, ConfirmDialog, PageLoader, StatusBadge } from '../components/ui';
import RichTextEditor from '../components/RichTextEditor';
import MediaPickerModal from '../components/MediaPickerModal';
import ArticlePreviewModal from '../components/ArticlePreviewModal';

const INITIAL_FORM = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  category: '',
  tag_ids: [],
  status: 'draft',
  scheduled_for: '',
  featured_image: null,
  featured_image_detail: null,
  seo: {
    meta_title: '',
    meta_description: '',
    featured_image_alt: '',
    canonical_url: '',
    no_index: false,
  },
};

export default function ArticleEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { user, canManageAllContent } = useAuth();

  const [form, setForm] = useState(INITIAL_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [articleMeta, setArticleMeta] = useState(null);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([categoryService.listAll(), tagService.listAll()])
      .then(([catRes, tagRes]) => {
        setCategories(catRes.data || []);
        setTags(tagRes.data || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEditing) {
      setForm(INITIAL_FORM);
      setSlugTouched(false);
      setArticleMeta(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    articleService
      .get(id)
      .then((res) => {
        if (!active) return;
        const a = res.data;
        setArticleMeta(a);
        setSlugTouched(true);
        setForm({
          title: a.title || '',
          slug: a.slug || '',
          excerpt: a.excerpt || '',
          content: a.content || '',
          category: a.category?.id || '',
          tag_ids: (a.tags || []).map((t) => t.id),
          status: a.status || 'draft',
          scheduled_for: toDateTimeLocalValue(a.scheduled_for),
          featured_image: a.featured_image || null,
          featured_image_detail: a.featured_image_detail || null,
          seo: {
            meta_title: a.seo?.meta_title || '',
            meta_description: a.seo?.meta_description || '',
            featured_image_alt: a.seo?.featured_image_alt || '',
            canonical_url: a.seo?.canonical_url || '',
            no_index: Boolean(a.seo?.no_index),
          },
        });
      })
      .catch((err) => {
        toast.error(extractErrorMessage(err, 'Could not load article.'));
        navigate('/articles');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEditing]);

  const handleTitleChange = (value) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: slugTouched ? prev.slug : slugifyText(value),
    }));
  };

  const toggleTag = (tagId) => {
    setForm((prev) => ({
      ...prev,
      tag_ids: prev.tag_ids.includes(tagId)
        ? prev.tag_ids.filter((t) => t !== tagId)
        : [...prev.tag_ids, tagId],
    }));
  };

  const updateSeo = (field, value) => {
    setForm((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        [field]: value,
      },
    }));
  };

  const saveArticle = async (overrideStatus) => {
    const nextStatus = overrideStatus || form.status;
    if (!form.title.trim()) {
      toast.error('Please enter an article title.');
      return;
    }
    if (nextStatus === 'scheduled' && !form.scheduled_for) {
      toast.error('Choose a future date and time to schedule publication.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      excerpt: form.excerpt.trim(),
      content: form.content,
      category: form.category ? Number(form.category) : null,
      tag_ids: form.tag_ids,
      status: nextStatus,
      scheduled_for:
        nextStatus === 'scheduled' && form.scheduled_for
          ? new Date(form.scheduled_for).toISOString()
          : null,
      featured_image: form.featured_image || null,
      seo: {
        meta_title: form.seo.meta_title.trim(),
        meta_description: form.seo.meta_description.trim(),
        featured_image_alt: form.seo.featured_image_alt.trim(),
        canonical_url: form.seo.canonical_url.trim(),
        no_index: Boolean(form.seo.no_index),
      },
    };

    setSaving(true);
    try {
      const res = isEditing
        ? await articleService.update(id, payload)
        : await articleService.create(payload);

      setArticleMeta(res.data);
      setForm((prev) => ({
        ...prev,
        slug: res.data.slug,
        status: res.data.status,
      }));
      toast.success(
        nextStatus === 'published'
          ? 'Article published successfully.'
          : nextStatus === 'scheduled'
          ? 'Article scheduled for publication.'
          : 'Draft saved.'
      );
      if (!isEditing) {
        navigate(`/articles/${res.data.id}/edit`, { replace: true });
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save article.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await articleService.remove(id);
      toast.success('Article deleted.');
      navigate('/articles');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete article.'));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <PageLoader label="Loading article editor..." />;

  const readOnly = isEditing && articleMeta && !canManageAllContent && articleMeta.author?.id !== user?.id;
  const selectedCategory = categories.find((c) => c.id === Number(form.category));
  const selectedTags = tags.filter((t) => form.tag_ids.includes(t.id));

  const previewPayload = {
    title: form.title,
    excerpt: form.excerpt,
    content: form.content,
    status: form.status,
    category: selectedCategory,
    tags: selectedTags,
    author: articleMeta?.author || user,
    featured_image_detail: form.featured_image_detail,
    seo: form.seo,
    published_at: articleMeta?.published_at,
    updated_at: articleMeta?.updated_at,
    reading_time_minutes: Math.max(
      1,
      Math.ceil((form.content.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length || 1) / 200)
    ),
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Sticky header action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/articles"
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            aria-label="Back to articles"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {isEditing ? 'Edit Article' : 'Create Article'}
              </h1>
              <StatusBadge status={form.status} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEditing
                ? `Editing article #${id}${articleMeta?.author ? ` by ${articleMeta.author.full_name}` : ''}`
                : 'Write your story, assign metadata, and publish or schedule it.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="secondary" onClick={() => setPreviewOpen(true)}>
            <Eye className="w-4 h-4" />
            Preview
          </Button>
          {!readOnly && (
            <>
              <Button variant="secondary" loading={saving} onClick={() => saveArticle('draft')}>
                <Save className="w-4 h-4" />
                Save draft
              </Button>
              <Button loading={saving} onClick={() => saveArticle(form.status === 'scheduled' ? 'scheduled' : 'published')}>
                <Send className="w-4 h-4" />
                {form.status === 'scheduled' ? 'Save schedule' : isEditing && form.status === 'published' ? 'Update & Publish' : 'Publish'}
              </Button>
            </>
          )}
        </div>
      </div>

      {readOnly && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
          You have read-only access to this article because it belongs to another author.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main editor column */}
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5 sm:p-6 space-y-4">
            <div>
              <label htmlFor="article-title" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Title
              </label>
              <input
                id="article-title"
                type="text"
                disabled={readOnly}
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Write a clear, engaging headline..."
                className="w-full px-4 py-3 text-lg font-semibold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label htmlFor="article-slug" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                URL Slug
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden focus-within:ring-2 focus-within:ring-brand-600/30 focus-within:border-brand-600">
                <span className="px-3 py-2 text-xs font-mono bg-slate-50 text-slate-400 border-r border-slate-200">
                  /articles/
                </span>
                <input
                  id="article-slug"
                  type="text"
                  disabled={readOnly}
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((prev) => ({ ...prev, slug: slugifyText(e.target.value) }));
                  }}
                  placeholder="seo-friendly-url-slug"
                  className="flex-1 px-3 py-2 text-sm font-mono focus:outline-none disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label htmlFor="article-excerpt" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Excerpt / Summary
              </label>
              <textarea
                id="article-excerpt"
                rows={2}
                disabled={readOnly}
                value={form.excerpt}
                onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
                placeholder="Brief summary displayed on cards and listing views..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600 disabled:bg-slate-50 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Body Content
              </label>
              <RichTextEditor
                value={form.content}
                onChange={(html) => setForm((prev) => ({ ...prev, content: html }))}
              />
            </div>
          </Card>

          {/* SEO panel */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Globe className="w-4 h-4 text-brand-700" />
              <h2 className="text-base font-semibold text-slate-900">SEO Metadata</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">Meta title</label>
                  <span className={`text-[11px] ${form.seo.meta_title.length > 60 ? 'text-amber-600' : 'text-slate-400'}`}>
                    {form.seo.meta_title.length}/60 recommended
                  </span>
                </div>
                <input
                  type="text"
                  disabled={readOnly}
                  value={form.seo.meta_title}
                  onChange={(e) => updateSeo('meta_title', e.target.value)}
                  placeholder={form.title || 'Title shown in search results'}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">Meta description</label>
                  <span className={`text-[11px] ${form.seo.meta_description.length > 160 ? 'text-amber-600' : 'text-slate-400'}`}>
                    {form.seo.meta_description.length}/160 recommended
                  </span>
                </div>
                <textarea
                  rows={2}
                  disabled={readOnly}
                  value={form.seo.meta_description}
                  onChange={(e) => updateSeo('meta_description', e.target.value)}
                  placeholder="Concise summary for search engines (140–160 characters)."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Featured image alt text</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={form.seo.featured_image_alt}
                  onChange={(e) => updateSeo('featured_image_alt', e.target.value)}
                  placeholder="Describe the image for accessibility & SEO"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Canonical URL (optional)</label>
                <input
                  type="url"
                  disabled={readOnly}
                  value={form.seo.canonical_url}
                  onChange={(e) => updateSeo('canonical_url', e.target.value)}
                  placeholder="https://example.com/original-article"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={readOnly}
                checked={form.seo.no_index}
                onChange={(e) => updateSeo('no_index', e.target.checked)}
                className="rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              />
              Exclude this article from search engine indexing (noindex)
            </label>

            {/* Live search snippet preview */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
                Search Preview
              </p>
              <p className="text-xs text-emerald-700 truncate">
                https://contentflow.example.com/articles/{form.slug || 'your-article-slug'}
              </p>
              <p className="text-base font-medium text-sky-800 mt-0.5 truncate">
                {form.seo.meta_title || form.title || 'Article Title'}
              </p>
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                {form.seo.meta_description || form.excerpt || 'Add a meta description to control how this article appears in search results.'}
              </p>
            </div>
          </Card>
        </div>

        {/* Right inspector sidebar */}
        <div className="space-y-5">
          {/* Publishing status */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Publishing</h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Status</label>
              <select
                disabled={readOnly}
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
              </select>
            </div>

            {form.status === 'scheduled' && (
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                  Schedule publication
                </label>
                <input
                  type="datetime-local"
                  disabled={readOnly}
                  value={form.scheduled_for}
                  onChange={(e) => setForm((prev) => ({ ...prev, scheduled_for: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
                />
              </div>
            )}

            {isEditing && !readOnly && (
              <div className="pt-3 border-t border-slate-100">
                <Button
                  variant="dangerOutline"
                  size="sm"
                  className="w-full"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="w-4 h-4" />
                  Delete article
                </Button>
              </div>
            )}
          </Card>

          {/* Featured image */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Featured Image</h2>
            {form.featured_image_detail?.file_url ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 group">
                <img
                  src={form.featured_image_detail.file_url}
                  alt={form.seo.featured_image_alt || form.featured_image_detail.alt_text || 'Featured'}
                  className="w-full aspect-[16/10] object-cover"
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, featured_image: null, featured_image_detail: null }))}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/70 text-white hover:bg-red-600 transition-colors"
                    aria-label="Remove featured image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="aspect-[16/10] rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-400 gap-1.5">
                <ImageIcon className="w-6 h-6" />
                <span className="text-xs">No cover image selected</span>
              </div>
            )}
            {!readOnly && (
              <Button variant="secondary" size="sm" className="w-full" onClick={() => setMediaModalOpen(true)}>
                <ImageIcon className="w-4 h-4" />
                {form.featured_image ? 'Change image' : 'Choose from Media Library'}
              </Button>
            )}
          </Card>

          {/* Category */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Category</h2>
            <select
              disabled={readOnly}
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            >
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </Card>

          {/* Tags */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Tags</h2>
            {tags.length === 0 ? (
              <p className="text-xs text-slate-400">No tags available yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => {
                  const active = form.tag_ids.includes(tag.id);
                  return (
                    <button
                      type="button"
                      key={tag.id}
                      disabled={readOnly}
                      onClick={() => toggleTag(tag.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-brand-700 text-white border-brand-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      <MediaPickerModal
        open={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        onSelect={(mediaItem) => {
          setForm((prev) => ({
            ...prev,
            featured_image: mediaItem.id,
            featured_image_detail: mediaItem,
            seo: {
              ...prev.seo,
              featured_image_alt: prev.seo.featured_image_alt || mediaItem.alt_text || '',
            },
          }));
        }}
      />

      <ArticlePreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        article={previewPayload}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete article"
        message={`Permanently delete "${form.title}"? This action cannot be undone.`}
      />
    </div>
  );
}
