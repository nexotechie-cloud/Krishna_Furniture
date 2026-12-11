import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { isAdminLoginBypassed } from './adminBypass';

export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your session…</div>;
  if (!auth) return <Navigate to="/customer/login" replace state={{ from: location.pathname }} />;
  return children;
};

/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as commented source:
export const RequirePermission = ({ permission, children }: { permission: string; children: ReactNode }) => {
  if (isAdminLoginBypassed) return children;
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your access…</div>;
  if (!auth) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!auth.permissions.includes(permission)) return <Navigate to="/admin/dashboard" replace />;
  return children;
};
*/
// NEW IMPLEMENTATION: same guard behavior with hooks called unconditionally.
export const RequirePermission = ({ permission, children }: { permission: string; children: ReactNode }) => {
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (isAdminLoginBypassed) return children;
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your access…</div>;
  if (!auth) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!auth.permissions.includes(permission)) return <Navigate to="/admin/dashboard" replace />;
  return children;
};

export const CustomerRoute = ({ children }: { children: ReactNode }) => {
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your session…</div>;
  const customer = auth?.roles.some(role => role.toLowerCase() === 'customer');
  if (!auth || !customer) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
};

/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as commented source:
export const AdminRoute = ({ children }: { children: ReactNode }) => {
  if (isAdminLoginBypassed) return children;
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your access…</div>;
  const employee = auth?.roles.some(role => role.toLowerCase() !== 'customer');
  if (!auth || !employee) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  return children;
};
*/
// NEW IMPLEMENTATION: active guard below establishes a backend test session
// before allowing bypassed admin pages to make protected API requests.
export const AdminRoute = ({ children }: { children: ReactNode }) => {
  const { auth, loading, establishAdminTestSession } = useAuth();
  const location = useLocation();
  const [adminTestResult, setAdminTestResult] = useState<{ attempt: number; session: boolean } | null>(null);
  const [adminTestAttempt, setAdminTestAttempt] = useState(0);
  useEffect(() => {
    if (!isAdminLoginBypassed) return;
    let active = true;
    establishAdminTestSession().then(session => {
      if (!active) return;
      setAdminTestResult({ attempt: adminTestAttempt, session: Boolean(session) });
    });
    return () => { active = false; };
  }, [establishAdminTestSession, adminTestAttempt]);
  if (isAdminLoginBypassed) {
    if (loading || adminTestResult?.attempt !== adminTestAttempt) return <div role="status" style={{ padding: 32 }}>Preparing admin test session…</div>;
    if (!adminTestResult.session || !auth) return (
      <div role="alert" style={{ padding: 32 }}>
        Unable to establish the admin test session. Check the backend test mode and configured admin account, then retry.
        <button type="button" onClick={() => setAdminTestAttempt(attempt => attempt + 1)}>Retry</button>
      </div>
    );
    return children;
  }
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your access…</div>;
  const employee = auth?.roles.some(role => role.toLowerCase() !== 'customer');
  if (!auth || !employee) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  return children;
};
