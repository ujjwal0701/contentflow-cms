import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Globe, AlertCircle, CheckCircle2, Edit3 } from 'lucide-react';
import { seoService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button, Card, PageHeader, PageLoader, StatusBadge } from '../components/ui';

export default function SEOSettingsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [settings, setSettings] = useState(null);
  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([seoService.getSettings(), seoService.getAudit()])
      .then(([settingsRes, auditRes]) => {
        setSettings(settingsRes.data);
        setAudit(auditRes.data);
      })
      .catch((err) => toast.error(extractErrorMessage(err, 'Failed to load SEO configuration.')))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await seoService.updateSettings({
        site_title: settings.site_title,
        title_separator: settings.title_separator,
        default_meta_description: settings.default_meta_description,
        base_url: settings.base_url,
        default_robots_index: settings.default_robots_index,
        twitter_handle: settings.twitter_handle,
      });
      setSettings(res.data);
      toast.success('Global SEO settings saved.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save SEO settings.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading SEO diagnostics..." />;
  if (!settings || !audit) return null;

  const { summary, articles } = audit;

  return (
    <div className="space-y-6">
      <PageHeader
        title="SEO Settings"
        description="Configure global metadata defaults and review search readiness across all articles."
      />

      {/* Summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Average SEO Score</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{summary.average_score}%</p>
          <div className="h-2 rounded-full bg-slate-100 mt-3 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                summary.average_score >= 80
                  ? 'bg-emerald-600'
                  : summary.average_score >= 50
                  ? 'bg-amber-500'
                  : 'bg-red-500'
              }`}
              style={{ width: `${summary.average_score}%` }}
            />
          </div>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Missing Meta Titles</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{summary.missing_meta_title}</p>
          <p className="text-xs text-slate-400 mt-1">Out of {summary.total_articles} articles</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Missing Descriptions</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{summary.missing_meta_description}</p>
          <p className="text-xs text-slate-400 mt-1">Recommended 140–160 chars</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Missing Image Alt Text</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{summary.missing_image_alt}</p>
          <p className="text-xs text-slate-400 mt-1">{summary.no_index_count} marked noindex</p>
        </Card>
      </div>

      {/* Global defaults form */}
      <Card className="p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-brand-700" />
            <h2 className="text-base font-semibold text-slate-900">Global Metadata Defaults</h2>
          </div>
          {!isAdmin && (
            <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
              Read-only (Admin required)
            </span>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Site title</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.site_title}
                onChange={(e) => setSettings((s) => ({ ...s, site_title: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title separator</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.title_separator}
                onChange={(e) => setSettings((s) => ({ ...s, title_separator: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Default meta description</label>
            <textarea
              rows={2}
              disabled={!isAdmin}
              value={settings.default_meta_description}
              onChange={(e) => setSettings((s) => ({ ...s, default_meta_description: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Canonical base URL</label>
              <input
                type="url"
                disabled={!isAdmin}
                value={settings.base_url}
                onChange={(e) => setSettings((s) => ({ ...s, base_url: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Social handle</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.twitter_handle}
                onChange={(e) => setSettings((s) => ({ ...s, twitter_handle: e.target.value }))}
                placeholder="@contentflow_cms"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={settings.default_robots_index}
              onChange={(e) => setSettings((s) => ({ ...s, default_robots_index: e.target.checked }))}
              className="rounded border-slate-300 text-brand-700"
            />
            Allow search engines to index published articles by default
          </label>

          {isAdmin && (
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                <Save className="w-4 h-4" />
                Save defaults
              </Button>
            </div>
          )}
        </form>
      </Card>

      {/* Per-article SEO audit */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Article SEO Checklist</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Scored across URL slug (20), meta title (30), meta description (30), and image alt text (20)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/80 text-left text-xs font-semibold text-slate-500 border-b border-slate-200/70">
                <th className="px-5 py-3">Article</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Meta Title</th>
                <th className="px-4 py-3 text-center">Description</th>
                <th className="px-4 py-3 text-center">Alt Text</th>
                <th className="px-4 py-3 text-center">Score</th>
                <th className="px-5 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {articles.map((item) => {
                const hasTitle = Boolean(item.meta_title);
                const hasDesc = Boolean(item.meta_description);
                const hasAlt = !item.has_featured_image || Boolean(item.featured_image_alt);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 min-w-[240px]">
                      <p className="font-medium text-slate-800 line-clamp-1">{item.title}</p>
                      <p className="text-[11px] font-mono text-slate-400 truncate max-w-[260px]">
                        /{item.slug}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      {hasTitle ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-500 mx-auto" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {hasDesc ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-500 mx-auto" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {hasAlt ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-500 mx-auto" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          item.score >= 80
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.score >= 50
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {item.score}%
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        to={`/articles/${item.id}/edit`}
                        className="inline-flex p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                        title="Edit SEO fields"
                      >
                        <Edit3 className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
