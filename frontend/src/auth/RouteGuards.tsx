import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { isAdminLoginBypassed } from './adminBypass';

export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your session…</div>;
  if (!auth) return <Navigate to="/customer/login" replace state={{ from: location.pathname }} />;
  return children;
};

export const RequirePermission = ({ permission, children }: { permission: string; children: ReactNode }) => {
  if (isAdminLoginBypassed) return children;
  const { auth, loading } = useAuth();
  const location = useLocation();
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

export const AdminRoute = ({ children }: { children: ReactNode }) => {
  if (isAdminLoginBypassed) return children;
  const { auth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" style={{ padding: 32 }}>Checking your access…</div>;
  const employee = auth?.roles.some(role => role.toLowerCase() !== 'customer');
  if (!auth || !employee) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  return children;
};
