import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { Button } from '../components/ui';
import { authService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setResult(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to process your request right now.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll generate a single-use reset link valid for 60 minutes."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-brand-700 hover:text-brand-800">
          <ArrowLeft className="w-4 h-4" />
          Back to sign in
        </Link>
      }
    >
      {result ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-sm leading-relaxed">{result.detail}</p>
          </div>
          {result.dev_reset_token && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-2">
              <p className="font-semibold">Development mode shortcut</p>
              <p className="text-xs text-amber-800">
                SMTP is not configured locally, so the reset token is also printed in the backend terminal. You can open it directly here:
              </p>
              <Link
                to={`/reset-password/${result.dev_reset_token}`}
                className="inline-block font-semibold text-brand-700 underline underline-offset-2"
              >
                Continue to reset password →
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700 mb-1.5">
              Account email address
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <Button type="submit" loading={loading} size="lg" className="w-full">
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
