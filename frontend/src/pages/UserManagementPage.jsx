import { useEffect, useState } from 'react';
import { Plus, Edit3, ShieldCheck, Search, UserCheck, UserX } from 'lucide-react';
import { authService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';
import {
  Avatar,
  Button,
  Card,
  Modal,
  PageHeader,
  PageLoader,
  RoleBadge,
} from '../components/ui';

const EMPTY_FORM = {
  email: '',
  username: '',
  first_name: '',
  last_name: '',
  role: 'author',
  job_title: '',
  bio: '',
  is_active: true,
  password: '',
};

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [roleMatrix, setRoleMatrix] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = { page_size: 50 };
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;
      const [usersRes, matrixRes] = await Promise.all([
        authService.listUsers(params),
        authService.getRoleMatrix(),
      ]);
      setUsers(usersRes.data.results || []);
      setRoleMatrix(matrixRes.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(fetchUsers, 180);
    return () => window.clearTimeout(t);
  }, [search, roleFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      email: u.email,
      username: u.username,
      first_name: u.first_name || '',
      last_name: u.last_name || '',
      role: u.role,
      job_title: u.job_title || '',
      bio: u.bio || '',
      is_active: u.is_active,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const { password, ...patchPayload } = form;
        await authService.updateUser(editing.id, patchPayload);
        toast.success('User account updated.');
      } else {
        await authService.createUser(form);
        toast.success('User account created.');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save user account.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (targetUser) => {
    try {
      await authService.updateUser(targetUser.id, { is_active: !targetUser.is_active });
      toast.success(targetUser.is_active ? 'Account deactivated.' : 'Account activated.');
      fetchUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update account status.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage registered accounts, assign roles, and control platform access."
        actions={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Add User
          </Button>
        }
      />

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, username, or email..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">All roles</option>
            <option value="administrator">Administrator</option>
            <option value="editor">Editor</option>
            <option value="author">Author</option>
          </select>
        </div>
      </Card>

      {/* Users table */}
      <Card className="overflow-hidden">
        {loading ? (
          <PageLoader label="Loading users..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/80 text-left text-xs font-semibold text-slate-500 border-b border-slate-200/70">
                  <th className="px-5 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-center">Articles</th>
                  <th className="px-4 py-3 hidden md:table-cell">Joined</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.full_name} src={u.avatar_url} size="md" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">
                              {u.full_name}{' '}
                              {isSelf && <span className="text-xs font-normal text-slate-400">(you)</span>}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-medium text-slate-700">{u.article_count}</td>
                      <td className="px-4 py-3.5 hidden md:table-cell text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(u.date_joined)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                            title="Edit user"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => toggleActive(u)}
                              className={`p-1.5 rounded-lg ${
                                u.is_active
                                  ? 'text-slate-500 hover:bg-red-50 hover:text-red-600'
                                  : 'text-slate-500 hover:bg-emerald-50 hover:text-emerald-700'
                              }`}
                              title={u.is_active ? 'Deactivate account' : 'Activate account'}
                            >
                              {u.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Role permissions overview */}
      {roleMatrix.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-700" />
            <h2 className="text-base font-semibold text-slate-900">Role Permissions Matrix</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {roleMatrix.map((item) => (
              <Card key={item.role} className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <RoleBadge role={item.role} />
                  <span className="text-xs text-slate-400">{item.permissions.length} grants</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {item.permissions.map((perm) => (
                    <li key={perm} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
                      <span className="capitalize">{perm.replaceAll('_', ' ').replace(/\bseo\b/gi, 'SEO')}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.full_name}` : 'Create User Account'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">First name</label>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Last name</label>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) => setForm((p) => ({ ...p, last_name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={form.role}
                disabled={editing?.id === currentUser?.id}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="administrator">Administrator</option>
                <option value="editor">Editor</option>
                <option value="author">Author</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Job title</label>
              <input
                type="text"
                value={form.job_title}
                onChange={(e) => setForm((p) => ({ ...p, job_title: e.target.value }))}
                placeholder="e.g. Senior Editor"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {!editing && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Temporary password</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          )}

          {editing && editing.id !== currentUser?.id && (
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                className="rounded border-slate-300 text-brand-700"
              />
              Account is active and allowed to sign in
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save user' : 'Create user'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
