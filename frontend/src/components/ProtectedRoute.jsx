import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './ui';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <PageLoader label="Restoring your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function RoleRoute({ allowRoles }) {
  const { user, loading } = useAuth();

  if (loading) return <PageLoader />;
  if (!user || !allowRoles.includes(user.role)) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Restricted section</h2>
        <p className="text-sm text-slate-500 mt-2">
          Your current account role does not have permission to view this page. Contact an Administrator if you need access.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center mt-6 px-4 py-2 rounded-lg bg-brand-700 text-white text-sm font-medium hover:bg-brand-800 transition-colors"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  return <Outlet />;
}
