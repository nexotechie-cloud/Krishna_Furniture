import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import axios from 'axios';
import api from '../api/axios';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  name: string;
}

export interface AuthSnapshot {
  user: AuthUser;
  roles: string[];
  permissions: string[];
}

interface AuthContextValue {
  auth: AuthSnapshot | null;
  loading: boolean;
  refreshAuth: () => Promise<AuthSnapshot | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// A missing session is the normal state for visitors on public customer pages.
// Keep that expected 401 out of the auth flow while allowing other failures to
// remain distinguishable from an unauthenticated visitor.
const readCurrentSession = async () => {
  try {
    const response = await api.get<{ success: boolean } & AuthSnapshot>('/auth/me');
    return response.data.success ? response.data : null;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    throw error;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [auth, setAuth] = useState<AuthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const current = await readCurrentSession();
      if (!current) { setAuth(null); return null; }
      setAuth({ user: current.user, roles: current.roles || [], permissions: current.permissions || [] });
      return current;
    } catch {
      setAuth(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    readCurrentSession().catch(() => null).then(current => {
      if (!active) return;
      if (current) {
        setAuth({ user: current.user, roles: current.roles || [], permissions: current.permissions || [] });
      }
    }).catch(() => {
      if (active) setAuth(null);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const logout = useCallback(async () => {
    setAuth(null);
    try { await api.post('/auth/logout'); } catch { /* local customer access is cleared immediately */ }
  }, []);

  const value = useMemo(() => ({ auth, loading, refreshAuth, logout }), [auth, loading, refreshAuth, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components -- expose the auth hook with its provider.
export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
};
