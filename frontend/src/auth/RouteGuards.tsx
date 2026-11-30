import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';

export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your session…</div>;
  if (!auth) return <Navigate to="/customer/login" replace state={{ from: location.pathname }} />;
  return children;
};

export const RequirePermission = ({ permission, children }: { permission: string; children: ReactNode }) => {
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your access…</div>;
  if (!auth) return <Navigate to="/customer/login" replace state={{ from: location.pathname }} />;
  if (!auth.permissions.includes(permission)) return <Navigate to="/" replace />;
  return children;
};
