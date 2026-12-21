import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit3, Trash2, Tags as TagsIcon } from 'lucide-react';
import { tagService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { slugifyText } from '../utils/format';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  PageLoader,
} from '../components/ui';

export default function TagsPage() {
  const { canManageTaxonomy } = useAuth();
  const toast = useToast();

  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quickName, setQuickName] = useState('');
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTags = async () => {
    setLoading(true);
    try {
      const res = await tagService.listAll();
      setTags(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load tags.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTags();
  }, []);

  const handleQuickCreate = async (e) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    setCreating(true);
    try {
      await tagService.create({ name: quickName.trim() });
      toast.success('Tag created.');
      setQuickName('');
      loadTags();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not create tag.'));
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (tag) => {
    setEditing(tag);
    setEditName(tag.name);
    setEditSlug(tag.slug);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await tagService.update(editing.id, {
        name: editName.trim(),
        slug: editSlug.trim() || slugifyText(editName),
      });
      toast.success('Tag updated.');
      setEditing(null);
      loadTags();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update tag.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await tagService.remove(deleteTarget.id);
      toast.success('Tag deleted.');
      setDeleteTarget(null);
      loadTags();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete tag.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tags"
        description="Assign cross-cutting topic labels so readers and editors can filter articles quickly."
      />

      {canManageTaxonomy ? (
        <Card className="p-4">
          <form onSubmit={handleQuickCreate} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder="Add a new tag (e.g. TypeScript, GraphQL)..."
              className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
            <Button type="submit" loading={creating}>
              <Plus className="w-4 h-4" />
              Add Tag
            </Button>
          </form>
        </Card>
      ) : (
        <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-sm text-slate-600">
          You have read-only access to tags. Administrators and Editors can manage them.
        </div>
      )}

      <Card className="p-5">
        {loading ? (
          <PageLoader label="Loading tags..." />
        ) : tags.length === 0 ? (
          <EmptyState
            icon={TagsIcon}
            title="No tags yet"
            description="Add tags to label and cross-reference your articles."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tags.map((tag) => (
              <div
                key={tag.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white transition-colors"
              >
                <Link to={`/articles?tag=${tag.id}`} className="min-w-0 flex-1 group">
                  <p className="text-sm font-semibold text-slate-800 group-hover:text-brand-700 truncate">
                    #{tag.name}
                  </p>
                  <p className="text-xs text-slate-400 font-mono truncate">
                    /{tag.slug} · {tag.article_count} {tag.article_count === 1 ? 'article' : 'articles'}
                  </p>
                </Link>
                {canManageTaxonomy && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(tag)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                      title="Edit tag"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(tag)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                      title="Delete tag"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Tag" size="sm">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tag name</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Slug</label>
            <input
              type="text"
              value={editSlug}
              onChange={(e) => setEditSlug(slugifyText(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save tag
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete tag"
        message={`Remove "#${deleteTarget?.name}" from all articles?`}
      />
    </div>
  );
}
