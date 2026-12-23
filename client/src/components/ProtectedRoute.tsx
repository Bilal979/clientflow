import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.ts';

export function ProtectedRoute() {
  const { isAuthenticated, isLoading, sessionError, refreshSession } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="auth-container">
        <p>Checking session...</p>
      </div>
    );
  }

  if (sessionError && !isAuthenticated) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1>Session Error</h1>
          <p className="auth-error" role="alert">
            {sessionError}
          </p>
          <button type="button" onClick={() => void refreshSession()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
