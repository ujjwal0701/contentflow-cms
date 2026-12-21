import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  FileCheck2,
  FilePenLine,
  Users,
  FolderKanban,
  Clock3,
  Plus,
  ArrowUpRight,
  Image as ImageIcon,
} from 'lucide-react';
import { dashboardService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatRelativeDate } from '../utils/format';
import { Card, PageHeader, PageLoader, StatusBadge, Button } from '../components/ui';

function StatCard({ label, value, icon: Icon, accentClass, meta, to }) {
  const inner = (
    <Card className="p-5 hover:border-slate-300 transition-colors h-full">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="text-3xl font-bold tracking-tight text-slate-900 mt-1.5">{value}</p>
          {meta && <p className="text-xs text-slate-400 mt-1.5">{meta}</p>}
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${accentClass}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </Card>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}

function RecentArticleTable({ title, items, timestampKey, emptyText }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <Link to="/articles" className="text-xs font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1">
          View all
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-8 text-sm text-slate-500 text-center">{emptyText}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/70 text-left text-xs font-semibold text-slate-500 border-b border-slate-100">
                <th className="px-5 py-2.5">Title</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 hidden sm:table-cell">Category</th>
                <th className="px-5 py-2.5 text-right">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((article) => (
                <tr key={article.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-3">
                    <Link
                      to={`/articles/${article.id}/edit`}
                      className="font-medium text-slate-800 hover:text-brand-700 line-clamp-1"
                    >
                      {article.title}
                    </Link>
                    <p className="text-xs text-slate-400 mt-0.5">{article.author?.full_name}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusBadge status={article.status} />
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell text-slate-600 whitespace-nowrap">
                    {article.category?.name || 'Uncategorized'}
                  </td>
                  <td className="px-5 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                    {formatRelativeDate(article[timestampKey])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await dashboardService.getStats();
        if (active) setData(res.data);
      } catch (err) {
        if (active) toast.error(extractErrorMessage(err, 'Failed to load dashboard statistics.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <PageLoader label="Loading dashboard metrics..." />;
  if (!data) return null;

  const { counts, monthly_publishing, status_breakdown, category_breakdown, recently_created, recently_updated } = data;
  const maxCategoryCount = Math.max(1, ...category_breakdown.map((c) => c.count));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.first_name || user?.username}`}
        description="Live overview of your editorial pipeline, publishing cadence, and workspace activity."
        actions={
          <>
            <Link to="/media">
              <Button variant="secondary">
                <ImageIcon className="w-4 h-4" />
                Media Library
              </Button>
            </Link>
            <Link to="/articles/new">
              <Button>
                <Plus className="w-4 h-4" />
                Create Article
              </Button>
            </Link>
          </>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Published Articles"
          value={counts.published_articles}
          icon={FileCheck2}
          accentClass="bg-brand-50 text-brand-700"
          meta={`${counts.total_articles} total articles in workspace`}
          to="/articles?status=published"
        />
        <StatCard
          label="Draft Articles"
          value={counts.draft_articles}
          icon={FilePenLine}
          accentClass="bg-slate-100 text-slate-700"
          meta={`${counts.scheduled_articles} scheduled for release`}
          to="/articles?status=draft"
        />
        <StatCard
          label="Registered Users"
          value={counts.total_users}
          icon={Users}
          accentClass="bg-sky-50 text-sky-700"
          meta={`${counts.active_users} active accounts`}
          to={isAdmin ? '/users' : undefined}
        />
        <StatCard
          label="Categories"
          value={counts.total_categories}
          icon={FolderKanban}
          accentClass="bg-amber-50 text-amber-700"
          meta={`${counts.total_tags} tags · ${counts.total_media} media files`}
          to="/categories"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="p-5 xl:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Publishing Activity</h2>
              <p className="text-xs text-slate-500 mt-0.5">Articles created vs. published over the last 6 months</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />
                Created
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-brand-700" />
                Published
              </span>
            </div>
          </div>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly_publishing} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="created" name="Created" fill="#cbd5e1" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="published" name="Published" fill="#0f766e" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">Content Status</h2>
            <p className="text-xs text-slate-500 mt-0.5">Distribution across editorial stages</p>
          </div>
          <div className="h-[195px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={status_breakdown.filter((s) => s.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={78}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {status_breakdown
                    .filter((s) => s.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-auto pt-2 border-t border-slate-100">
            {status_breakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-semibold text-slate-800">{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Category breakdown bar card */}
      {category_breakdown.length > 0 && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Articles by Category</h2>
              <p className="text-xs text-slate-500 mt-0.5">Live distribution of assigned content categories</p>
            </div>
            <Link to="/categories" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              Manage categories
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
            {category_breakdown.map((cat) => (
              <div key={cat.id} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{cat.name}</span>
                  <span className="text-xs font-semibold text-slate-500">{cat.count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(8, (cat.count / maxCategoryCount) * 100)}%`,
                      backgroundColor: cat.accent_color || '#0f766e',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Recent tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <RecentArticleTable
          title="Recently Created"
          items={recently_created}
          timestampKey="created_at"
          emptyText="No articles created yet."
        />
        <RecentArticleTable
          title="Recently Updated"
          items={recently_updated}
          timestampKey="updated_at"
          emptyText="No recent updates yet."
        />
      </div>

      {counts.scheduled_articles > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <Clock3 className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            You have <strong>{counts.scheduled_articles}</strong> scheduled{' '}
            {counts.scheduled_articles === 1 ? 'article' : 'articles'} queued to publish automatically once due.
          </span>
          <Link to="/articles?status=scheduled" className="ml-auto text-xs font-semibold text-amber-800 underline">
            Inspect queue
          </Link>
        </div>
      )}
    </div>
  );
}
