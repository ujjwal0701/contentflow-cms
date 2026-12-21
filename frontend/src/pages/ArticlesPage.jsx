import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Eye,
  Edit3,
  Trash2,
  Copy,
  Send,
  Archive,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { articleService, authService, categoryService, tagService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PageLoader,
  Pagination,
  StatusBadge,
} from '../components/ui';
import ArticlePreviewModal from '../components/ArticlePreviewModal';

export default function ArticlesPage() {
  const { user, canManageAllContent } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [articles, setArticles] = useState([]);
  const [meta, setMeta] = useState({ count: 0, total_pages: 1, current_page: 1, page_size: 10 });
  const [loading, setLoading] = useState(true);

  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [authors, setAuthors] = useState([]);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [tag, setTag] = useState(searchParams.get('tag') || '');
  const [author, setAuthor] = useState(searchParams.get('author') || '');
  const [ordering, setOrdering] = useState('-created_at');
  const [page, setPage] = useState(1);

  const [previewArticle, setPreviewArticle] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([categoryService.listAll(), tagService.listAll(), authService.listAuthors()])
      .then(([catRes, tagRes, authRes]) => {
        setCategories(catRes.data || []);
        setTags(tagRes.data || []);
        setAuthors(authRes.data || []);
      })
      .catch(() => {});
  }, []);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: 10,
        ordering,
      };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      if (category) params.category = category;
      if (tag) params.tag = tag;
      if (author) params.author = author;

      const res = await articleService.list(params);
      setArticles(res.data.results || []);
      setMeta({
        count: res.data.count || 0,
        total_pages: res.data.total_pages || 1,
        current_page: res.data.current_page || 1,
        page_size: res.data.page_size || 10,
      });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load articles.'));
    } finally {
      setLoading(false);
    }
  }, [page, ordering, search, status, category, tag, author]);

  useEffect(() => {
    const timer = window.setTimeout(fetchArticles, 180);
    return () => window.clearTimeout(timer);
  }, [fetchArticles]);

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setCategory('');
    setTag('');
    setAuthor('');
    setOrdering('-created_at');
    setPage(1);
    setSearchParams({});
  };

  const canModify = (article) => canManageAllContent || article.author?.id === user?.id;

  const handlePreview = async (article) => {
    try {
      const res = await articleService.get(article.id);
      setPreviewArticle(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load article preview.'));
    }
  };

  const handleTogglePublish = async (article) => {
    try {
      if (article.status === 'published') {
        await articleService.unpublish(article.id);
        toast.info('Article moved back to drafts.');
      } else {
        await articleService.publish(article.id);
        toast.success('Article published.');
      }
      fetchArticles();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Action failed.'));
    }
  };

  const handleDuplicate = async (article) => {
    try {
      await articleService.duplicate(article.id);
      toast.success('Draft copy created.');
      fetchArticles();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not duplicate article.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await articleService.remove(deleteTarget.id);
      toast.success('Article deleted.');
      setDeleteTarget(null);
      fetchArticles();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete article.'));
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = search || status || category || tag || author;

  return (
    <div className="space-y-5">
      <PageHeader
        title="All Articles"
        description="Search, filter, preview, and manage every piece of content in your workspace."
        actions={
          <Link to="/articles/new">
            <Button>
              <Plus className="w-4 h-4" />
              New Article
            </Button>
          </Link>
        }
      />

      {/* Filter toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, category, or tag..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          >
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="scheduled">Scheduled</option>
          </select>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={author}
            onChange={(e) => {
              setAuthor(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          >
            <option value="">All authors</option>
            {authors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name}
              </option>
            ))}
          </select>

          <select
            value={ordering}
            onChange={(e) => {
              setOrdering(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          >
            <option value="-created_at">Newest created</option>
            <option value="created_at">Oldest created</option>
            <option value="-updated_at">Recently updated</option>
            <option value="-published_at">Recently published</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>

        {(tags.length > 0 || hasFilters) && (
          <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-400">Tag:</span>
              <select
                value={tag}
                onChange={(e) => {
                  setTag(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Any tag</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    #{t.name}
                  </option>
                ))}
              </select>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-brand-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset filters
              </button>
            )}
          </div>
        )}
      </Card>

      {/* Articles table */}
      <Card className="overflow-hidden">
        {loading ? (
          <PageLoader label="Fetching articles..." />
        ) : articles.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No articles found"
            description={
              hasFilters
                ? 'Try adjusting or clearing your search filters.'
                : 'Create your first article to start building your editorial library.'
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : (
                <Link to="/articles/new">
                  <Button>
                    <Plus className="w-4 h-4" />
                    Create article
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50/80 text-left text-xs font-semibold text-slate-500 border-b border-slate-200/70">
                    <th className="px-5 py-3">Article</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Author</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 hidden md:table-cell">Created</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {articles.map((article) => {
                    const editable = canModify(article);
                    return (
                      <tr key={article.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 min-w-[260px]">
                          <div className="flex items-center gap-3">
                            {article.featured_image_detail?.file_url ? (
                              <img
                                src={article.featured_image_detail.file_url}
                                alt={article.title}
                                className="w-12 h-9 rounded-lg object-cover border border-slate-200 shrink-0 hidden sm:block"
                              />
                            ) : (
                              <div className="w-12 h-9 rounded-lg bg-slate-100 border border-slate-200 hidden sm:flex items-center justify-center text-slate-400 shrink-0">
                                <FileText className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <Link
                                to={editable ? `/articles/${article.id}/edit` : '#'}
                                onClick={(e) => {
                                  if (!editable) {
                                    e.preventDefault();
                                    handlePreview(article);
                                  }
                                }}
                                className="font-semibold text-slate-800 hover:text-brand-700 line-clamp-1"
                              >
                                {article.title}
                              </Link>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="text-[11px] font-mono text-slate-400 truncate max-w-[180px]">
                                  /{article.slug}
                                </span>
                                {article.tags?.slice(0, 2).map((t) => (
                                  <span
                                    key={t.id}
                                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium"
                                  >
                                    #{t.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {article.category ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-700">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: article.category.accent_color || '#0f766e' }}
                              />
                              {article.category.name}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                          {article.author?.full_name}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge status={article.status} />
                          {article.status === 'scheduled' && article.scheduled_for && (
                            <p className="text-[11px] text-amber-700 mt-0.5">
                              {formatDate(article.scheduled_for)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 hidden md:table-cell whitespace-nowrap text-xs text-slate-500">
                          {formatDate(article.created_at)}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handlePreview(article)}
                              title="Preview article"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(article)}
                              title="Duplicate as draft"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            {editable && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePublish(article)}
                                  title={article.status === 'published' ? 'Move to draft' : 'Publish now'}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-brand-50 hover:text-brand-700"
                                >
                                  {article.status === 'published' ? (
                                    <Archive className="w-4 h-4" />
                                  ) : (
                                    <Send className="w-4 h-4" />
                                  )}
                                </button>
                                <Link
                                  to={`/articles/${article.id}/edit`}
                                  title="Edit article"
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(article)}
                                  title="Delete article"
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={meta.current_page}
              totalPages={meta.total_pages}
              totalCount={meta.count}
              pageSize={meta.page_size}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <ArticlePreviewModal
        open={Boolean(previewArticle)}
        onClose={() => setPreviewArticle(null)}
        article={previewArticle}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete article"
        message={`Permanently delete "${deleteTarget?.title}"? This action cannot be undone.`}
      />
    </div>
  );
}
