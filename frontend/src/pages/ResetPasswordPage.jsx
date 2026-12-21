import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Button } from '../components/ui';
import { authService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.resetPassword({
        token,
        new_password: newPassword,
        new_password_confirm: confirmPassword,
      });
      toast.success(res.data.detail || 'Password reset successfully.');
      navigate('/login');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid or expired reset link.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick a strong password with at least 8 characters."
      footer={
        <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
          Return to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="reset-new" className="block text-sm font-medium text-slate-700 mb-1.5">
            New password
          </label>
          <input
            id="reset-new"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          />
        </div>
        <div>
          <label htmlFor="reset-confirm" className="block text-sm font-medium text-slate-700 mb-1.5">
            Confirm new password
          </label>
          <input
            id="reset-confirm"
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat new password"
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          />
        </div>
        <Button type="submit" loading={loading} size="lg" className="w-full">
          Update password
        </Button>
      </form>
    </AuthShell>
  );
}
