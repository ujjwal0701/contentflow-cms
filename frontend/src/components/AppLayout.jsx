import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  PenSquare,
  Image as ImageIcon,
  FolderKanban,
  Tags,
  Users,
  Settings,
  SearchCheck,
  LogOut,
  Menu,
  X,
  Plus,
  Layers,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar, RoleBadge } from './ui';
import { roleLabel } from '../utils/format';

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navGroups = [
    {
      label: 'Workspace',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/articles', label: 'All Articles', icon: FileText },
        { to: '/articles/new', label: 'Create Article', icon: PenSquare },
        { to: '/media', label: 'Media Library', icon: ImageIcon },
      ],
    },
    {
      label: 'Organization',
      items: [
        { to: '/categories', label: 'Categories', icon: FolderKanban },
        { to: '/tags', label: 'Tags', icon: Tags },
        { to: '/seo', label: 'SEO Settings', icon: SearchCheck },
      ],
    },
    {
      label: 'Administration',
      items: [
        ...(isAdmin ? [{ to: '/users', label: 'User Management', icon: Users }] : []),
        { to: '/profile', label: 'Profile Settings', icon: Settings },
      ],
    },
  ];

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out of ContentFlow.');
    navigate('/login');
  };

  const renderSidebarContent = (onNavigate) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-brand-700 text-white flex items-center justify-center shadow-sm group-hover:bg-brand-800 transition-colors">
            <Layers className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <span className="text-base font-bold tracking-tight text-slate-900">ContentFlow</span>
            <p className="text-[11px] font-medium text-slate-400">Editorial CMS</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-brand-50 text-brand-800'
                            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-brand-700' : 'text-slate-400'}`} />
                          <span>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-100">
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
          <Avatar name={user?.full_name || user?.username} src={user?.avatar_url} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800 truncate">{user?.full_name}</p>
            <p className="text-xs text-slate-500 truncate">{roleLabel(user?.role)}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30">
        {renderSidebarContent(undefined)}
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent(() => setSidebarOpen(false))}
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">Workspace</span>
              <span>/</span>
              <RoleBadge role={user?.role} />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/articles/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-700 text-white text-sm font-medium hover:bg-brand-800 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Article</span>
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full hover:bg-slate-100 transition-colors"
              title="Profile settings"
            >
              <Avatar name={user?.full_name || user?.username} src={user?.avatar_url} size="sm" />
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
