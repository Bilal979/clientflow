import { useState } from 'react';
import { useAuth } from '../context/useAuth.ts';

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>ClientFlow</h1>
        <p>
          Signed in as <strong>{user?.name}</strong> ({user?.email})
        </p>
        <button type="button" onClick={() => void handleLogout()} disabled={loggingOut}>
          {loggingOut ? 'Signing out...' : 'Sign out'}
        </button>
      </div>
    </div>
  );
}
