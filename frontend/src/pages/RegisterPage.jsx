import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    username: '',
    email: '',
    password: '',
    password_confirm: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.password_confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await register({
        ...form,
        email: form.email.trim(),
        username: form.username.trim(),
      });
      toast.success('Account created! Welcome to ContentFlow.');
      navigate('/');
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create your account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="New accounts start with Author access and can create articles immediately."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-first" className="block text-sm font-medium text-slate-700 mb-1.5">
              First name
            </label>
            <input
              id="reg-first"
              type="text"
              required
              value={form.first_name}
              onChange={handleChange('first_name')}
              placeholder="Alex"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div>
            <label htmlFor="reg-last" className="block text-sm font-medium text-slate-700 mb-1.5">
              Last name
            </label>
            <input
              id="reg-last"
              type="text"
              required
              value={form.last_name}
              onChange={handleChange('last_name')}
              placeholder="Rivera"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-username" className="block text-sm font-medium text-slate-700 mb-1.5">
            Username
          </label>
          <input
            id="reg-username"
            type="text"
            required
            value={form.username}
            onChange={handleChange('username')}
            placeholder="alex.rivera"
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1.5">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={form.email}
            onChange={handleChange('email')}
            placeholder="alex@company.com"
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700 mb-1.5">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={handleChange('password')}
              placeholder="Min. 8 chars"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div>
            <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700 mb-1.5">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              minLength={8}
              value={form.password_confirm}
              onChange={handleChange('password_confirm')}
              placeholder="Repeat password"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
        </div>

        <Button type="submit" loading={loading} size="lg" className="w-full mt-2">
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
