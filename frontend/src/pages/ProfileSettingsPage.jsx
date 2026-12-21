import { useRef, useState } from 'react';
import { Camera, KeyRound, Save } from 'lucide-react';
import { authService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Button, Card, PageHeader, RoleBadge } from '../components/ui';

export default function ProfileSettingsPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const avatarInputRef = useRef(null);

  const [profileForm, setProfileForm] = useState({
    username: user?.username || '',
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    job_title: user?.job_title || '',
    bio: user?.bio || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    new_password_confirm: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile(profileForm);
      setUser(res.data);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('avatar', file);
    setUploadingAvatar(true);
    try {
      const res = await authService.updateProfile(formData, true);
      setUser(res.data);
      toast.success('Profile photo updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Avatar upload failed.'));
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    try {
      const res = await authService.updateProfile({ remove_avatar: true });
      setUser(res.data);
      toast.info('Profile photo removed.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not remove avatar.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.new_password !== pwForm.new_password_confirm) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await authService.changePassword(pwForm);
      toast.success(res.data.detail || 'Password updated.');
      setPwForm({ current_password: '', new_password: '', new_password_confirm: '' });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update password.'));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Profile Settings"
        description="Manage your public author details, avatar, and account password."
      />

      {/* Profile card */}
      <Card className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-100">
          <Avatar name={user?.full_name || user?.username} src={user?.avatar_url} size="xl" />
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900">{user?.full_name}</h2>
              <RoleBadge role={user?.role} />
            </div>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <input
                ref={avatarInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={handleAvatarUpload}
              />
              <Button
                variant="secondary"
                size="sm"
                loading={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
              >
                <Camera className="w-4 h-4" />
                Change photo
              </Button>
              {user?.avatar_url && (
                <Button variant="ghost" size="sm" onClick={handleRemoveAvatar} disabled={uploadingAvatar}>
                  Remove
                </Button>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">First name</label>
              <input
                type="text"
                value={profileForm.first_name}
                onChange={(e) => setProfileForm((p) => ({ ...p, first_name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Last name</label>
              <input
                type="text"
                value={profileForm.last_name}
                onChange={(e) => setProfileForm((p) => ({ ...p, last_name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
              <input
                type="text"
                required
                value={profileForm.username}
                onChange={(e) => setProfileForm((p) => ({ ...p, username: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Job title</label>
              <input
                type="text"
                value={profileForm.job_title}
                onChange={(e) => setProfileForm((p) => ({ ...p, job_title: e.target.value }))}
                placeholder="e.g. Technical Writer"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Bio</label>
            <textarea
              rows={3}
              value={profileForm.bio}
              onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Short author bio displayed alongside your articles."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600 resize-none"
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={savingProfile}>
              <Save className="w-4 h-4" />
              Save profile
            </Button>
          </div>
        </form>
      </Card>

      {/* Password card */}
      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <KeyRound className="w-4 h-4 text-brand-700" />
          <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div className="max-w-sm">
            <label className="block text-xs font-medium text-slate-700 mb-1">Current password</label>
            <input
              type="password"
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New password</label>
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.new_password}
                onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Confirm new password</label>
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.new_password_confirm}
                onChange={(e) => setPwForm((p) => ({ ...p, new_password_confirm: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
              />
            </div>
          </div>
          <div className="flex justify-end pt-1">
            <Button type="submit" variant="secondary" loading={savingPw}>
              Update password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
