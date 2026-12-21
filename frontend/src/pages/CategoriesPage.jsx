import { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, FolderKanban } from 'lucide-react';
import { categoryService } from '../services/endpoints';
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

const COLOR_SWATCHES = ['#0f766e', '#0369a1', '#4338ca', '#b45309', '#be123c', '#047857', '#475569'];

export default function CategoriesPage() {
  const { canManageTaxonomy } = useAuth();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '', accent_color: '#0f766e' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const res = await categoryService.listAll();
      setCategories(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load categories.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', slug: '', description: '', accent_color: '#0f766e' });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      accent_color: cat.accent_color || '#0f766e',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || slugifyText(form.name),
        description: form.description.trim(),
        accent_color: form.accent_color,
      };
      if (editing) {
        await categoryService.update(editing.id, payload);
        toast.success('Category updated.');
      } else {
        await categoryService.create(payload);
        toast.success('Category created.');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await categoryService.remove(deleteTarget.id);
      toast.success('Category deleted.');
      setDeleteTarget(null);
      loadCategories();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete category.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="Group articles into clear editorial sections."
        actions={
          canManageTaxonomy && (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Category
            </Button>
          )
        }
      />

      {!canManageTaxonomy && (
        <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-sm text-slate-600">
          You have read-only access to categories. Administrators and Editors can create or update them.
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <PageLoader label="Loading categories..." />
        ) : categories.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No categories yet"
            description="Create your first category to start organizing content."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/80 text-left text-xs font-semibold text-slate-500 border-b border-slate-200/70">
                  <th className="px-5 py-3">Category</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3 hidden md:table-cell">Description</th>
                  <th className="px-4 py-3 text-center">Articles</th>
                  {canManageTaxonomy && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.accent_color || '#0f766e' }}
                        />
                        {cat.name}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-500">{cat.slug}</td>
                    <td className="px-4 py-3.5 hidden md:table-cell text-slate-600 max-w-md truncate">
                      {cat.description || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                        {cat.article_count}
                      </span>
                    </td>
                    {canManageTaxonomy && (
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                            title="Edit category"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cat)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Delete category"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'New Category'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  name: e.target.value,
                  slug: editing ? prev.slug : slugifyText(e.target.value),
                }))
              }
              placeholder="e.g. Engineering"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Slug</label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm((prev) => ({ ...prev, slug: slugifyText(e.target.value) }))}
              placeholder="engineering"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Brief overview of what belongs here."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600 resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">Accent color</label>
            <div className="flex items-center gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  type="button"
                  key={hex}
                  onClick={() => setForm((prev) => ({ ...prev, accent_color: hex }))}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${
                    form.accent_color === hex ? 'border-slate-900 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select color ${hex}`}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Create category'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete category"
        message={`Delete "${deleteTarget?.name}"? Articles in this category will become uncategorized.`}
      />
    </div>
  );
}
