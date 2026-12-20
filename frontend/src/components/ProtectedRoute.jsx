import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-600">
        <div className="flex items-center gap-3 text-sm font-medium">
          <span className="h-5 w-5 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
          Oturum doğrulanıyor...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const fallbackRoute = user.role === 'doctor' ? '/dashboard' : '/appointment';
    return <Navigate to={fallbackRoute} replace />;
  }

  return children;
}
