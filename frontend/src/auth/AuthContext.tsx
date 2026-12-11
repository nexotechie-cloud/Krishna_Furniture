import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import axios from 'axios';
import api, { setAdminTestToken } from '../api/axios';
import { isAdminLoginBypassed } from './adminBypass';

// ORIGINAL IMPLEMENTATION (Git HEAD) imports, retained as source:
// import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
// import api from '../api/axios';
// NEW IMPLEMENTATION: active imports above add token state and bypass configuration.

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
  testModeSession?: boolean;
}

// ORIGINAL IMPLEMENTATION (Git HEAD):
// export interface AuthSnapshot {
//   user: AuthUser;
//   roles: string[];
//   permissions: string[];
// }
// NEW IMPLEMENTATION: the active type above adds the admin test-session marker.

interface AuthContextValue {
  auth: AuthSnapshot | null;
  loading: boolean;
  refreshAuth: () => Promise<AuthSnapshot | null>;
  logout: () => Promise<void>;
  establishAdminTestSession: () => Promise<AuthSnapshot | null>;
}

// ORIGINAL IMPLEMENTATION (Git HEAD):
// interface AuthContextValue {
//   auth: AuthSnapshot | null;
//   loading: boolean;
//   refreshAuth: () => Promise<AuthSnapshot | null>;
//   logout: () => Promise<void>;
// }
// NEW IMPLEMENTATION: the active context also exposes admin test-session setup.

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

// ORIGINAL IMPLEMENTATION (Git HEAD), retained line-by-line as commented source:
// export const AuthProvider = ({ children }: { children: ReactNode }) => {
//   const [auth, setAuth] = useState<AuthSnapshot | null>(null);
//   const [loading, setLoading] = useState(true);
//
//   const refreshAuth = useCallback(async () => {
//     try {
//       const current = await readCurrentSession();
//       if (!current) { setAuth(null); return null; }
//       setAuth({ user: current.user, roles: current.roles || [], permissions: current.permissions || [] });
//       return current;
//     } catch {
//       setAuth(null);
//       return null;
//     }
//   }, []);
//
//   useEffect(() => {
//     let active = true;
//     readCurrentSession().catch(() => null).then(current => {
//       if (!active) return;
//       if (current) {
//         setAuth({ user: current.user, roles: current.roles || [], permissions: current.permissions || [] });
//       }
//     }).catch(() => {
//       if (active) setAuth(null);
//     }).finally(() => { if (active) setLoading(false); });
//     return () => { active = false; };
//   }, []);
//
//   const logout = useCallback(async () => {
//     setAuth(null);
//     try { await api.post('/auth/logout'); } catch { /* local customer access is cleared immediately */ }
//   }, []);
//
//   const value = useMemo(() => ({ auth, loading, refreshAuth, logout }), [auth, loading, refreshAuth, logout]);
//   return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
// };
// NEW IMPLEMENTATION: active provider below adds bearer-session setup and renewal.
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [auth, setAuth] = useState<AuthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const adminTestSessionRequest = useRef<Promise<AuthSnapshot | null> | null>(null);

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

  const establishAdminTestSession = useCallback(() => {
    if (!isAdminLoginBypassed) return Promise.resolve(null);
    if (!adminTestSessionRequest.current) {
      adminTestSessionRequest.current = api.post<{
        success: boolean;
        user: AuthSnapshot['user'];
        roles: string[];
        permissions: string[];
        adminTestToken: string;
        expiresAt: string;
      }>('/auth/admin-test-session').then(({ data }) => {
        if (!data.success || !data.adminTestToken || !data.expiresAt) throw new Error('Admin test session was not issued');
        setAdminTestToken(data.adminTestToken, data.expiresAt);
        return api.get<{ success: boolean } & AuthSnapshot>('/auth/me').then(({ data: current }) => {
          if (!current.success) throw new Error('Admin test session could not be validated');
          const snapshot = {
            user: current.user,
            roles: current.roles || [],
            permissions: current.permissions || [],
            testModeSession: true,
          };
          setAuth(snapshot);
          return snapshot;
        });
      }).catch(() => {
        setAdminTestToken(null);
        adminTestSessionRequest.current = null;
        return null;
      });
    }
    return adminTestSessionRequest.current;
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = isAdminLoginBypassed && window.location.pathname.startsWith('/admin')
      ? establishAdminTestSession()
      : readCurrentSession();
    initialize.catch(() => null).then(current => {
      if (!active) return;
      if (current) {
        setAuth({ user: current.user, roles: current.roles || [], permissions: current.permissions || [], testModeSession: current.testModeSession });
      }
    }).catch(() => {
      if (active) setAuth(null);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [establishAdminTestSession]);

  const logout = useCallback(async () => {
    setAuth(null);
    try { await api.post('/auth/logout'); } catch { /* local customer access is cleared immediately */ }
    setAdminTestToken(null);
    adminTestSessionRequest.current = null;
  }, []);

  useEffect(() => {
    const renewAdminTestSession = () => {
      if (!isAdminLoginBypassed || !window.location.pathname.startsWith('/admin')) return;
      setAuth(null);
      adminTestSessionRequest.current = null;
      void establishAdminTestSession();
    };
    window.addEventListener('admin-test-session-expired', renewAdminTestSession);
    return () => window.removeEventListener('admin-test-session-expired', renewAdminTestSession);
  }, [establishAdminTestSession]);

  const value = useMemo(() => ({ auth, loading, refreshAuth, logout, establishAdminTestSession }), [auth, loading, refreshAuth, logout, establishAdminTestSession]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components -- expose the auth hook with its provider.
export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
};
