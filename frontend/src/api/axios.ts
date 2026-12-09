import axios, { AxiosError } from 'axios';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { isAdminLoginBypassed } from '../auth/adminBypass';

let adminTestToken: string | null = null;
let adminTestTokenExpiresAt: number | null = null;

export const setAdminTestToken = (token: string | null, expiresAt?: string) => {
  adminTestToken = token;
  adminTestTokenExpiresAt = token && expiresAt ? new Date(expiresAt).getTime() : null;
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as commented source:
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
      config.headers.set('X-CSRF-Protection', '1');
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error: AxiosError) => Promise.reject(error)
);
*/
// NEW IMPLEMENTATION: active interceptors below add bearer-token injection and
// admin test-session expiry handling while keeping the original CSRF behavior.
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (adminTestToken && adminTestTokenExpiresAt && adminTestTokenExpiresAt <= Date.now()) {
      setAdminTestToken(null);
      window.dispatchEvent(new Event('admin-test-session-expired'));
    }
    if (isAdminLoginBypassed && adminTestToken && /^\/admin(?:\/|$)/.test(window.location.pathname)) {
      config.headers.set('Authorization', `Bearer ${adminTestToken}`);
    }
    if (config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
      config.headers.set('X-CSRF-Protection', '1');
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error: AxiosError) => {
    if (error.response?.status === 401 && adminTestToken) {
      setAdminTestToken(null);
      window.dispatchEvent(new Event('admin-test-session-expired'));
    }
    return Promise.reject(error);
  }
);

export default api;
