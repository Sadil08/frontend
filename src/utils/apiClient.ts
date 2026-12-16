import { dailyLimitReason, fileProblemReason } from '@/services/apiErrors';
import axios from 'axios';
import { message } from 'antd';
import { API_URL } from '@/utils/apiUrl';
import { isSessionHeld } from '@/utils/sessionHold';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** the caller shows its own inline status, so skip the global error toast */
    silent?: boolean;
  }
}

const apiClient = axios.create({
  baseURL: API_URL,
});

const isBrowser = () => typeof window !== 'undefined';

// FE-A1.3: map status codes to fixed, user-friendly messages — never surface raw backend
// error bodies (which could leak internal detail).
function friendlyMessage(status?: number): string {
  switch (status) {
    case 400:
      return 'Some details were invalid. Please check and try again.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return "You don't have permission to do that.";
    case 404:
      return 'The requested item could not be found.';
    case 409:
      return 'That action conflicts with the current state. Please refresh and retry.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    default:
      if (status && status >= 500) return 'Something went wrong on our end. Please try again.';
      return 'An unexpected error occurred. Please try again.';
  }
}

// Attach the bearer token (SSR-safe: localStorage only exists in the browser).
apiClient.interceptors.request.use(
  (config) => {
    if (isBrowser()) {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// FE-A3.6: retry transient failures on idempotent GETs only, with backoff + jitter.
const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRIES = 2;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const cfg = error.config;
    const url: string | undefined = cfg?.url;

    if (cfg && status && RETRYABLE.has(status) && cfg.method?.toLowerCase() === 'get') {
      const c = cfg as typeof cfg & { __retryCount?: number };
      c.__retryCount = (c.__retryCount || 0) + 1;
      if (c.__retryCount <= MAX_RETRIES) {
        const delay = 300 * 2 ** (c.__retryCount - 1) + Math.random() * 150;
        await new Promise((r) => setTimeout(r, delay));
        return apiClient(c);
      }
    }

    if (status === 401) {
      // Expired/invalid token → drop it and bounce to login (but don't loop on the /me probe),
      // unless a screen holds unsaved work: it keeps the page and asks the student to sign in again.
      if (isBrowser() && !isSessionHeld()) {
        localStorage.removeItem('token');
        const onAuthProbe = url?.includes('/api/auth/me');
        const onLogin = window.location.pathname.startsWith('/login');
        if (!onAuthProbe && !onLogin) {
          window.location.href = '/login';
        }
      }
    } else if (isBrowser() && !cfg?.silent && !url?.startsWith('/api/auth/')) {
      // Auth screens handle their own messaging; elsewhere show a friendly toast.
      const reason = error.response?.data?.error;
      message.error((status === 429 && dailyLimitReason(reason)) || (status === 400 && fileProblemReason(reason)) || friendlyMessage(status));
    }
    return Promise.reject(error);
  }
);

export default apiClient;
