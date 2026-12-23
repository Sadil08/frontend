import { dailyLimitReason, fileProblemReason, signInReason } from '@/services/apiErrors';
import axios from 'axios';
import { message } from 'antd';
import { API_URL } from '@/utils/apiUrl';
import { isSessionHeld } from '@/utils/sessionHold';
import { CLIENT_HEADERS, markSignedOut } from '@/utils/session';
import { captcha } from '@/services/captcha';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** the caller shows its own inline status, so skip the global error toast */
    silent?: boolean;
  }
}

const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true, // AUTH-1: the session is a cookie
  headers: CLIENT_HEADERS,
});

const isBrowser = () => typeof window !== 'undefined';

// The captcha token goes with the forms the server guards, and is spent by them, win or lose.
apiClient.interceptors.request.use((config) => {
  if (captcha.isGuarded(config.url, config.method) && captcha.token()) config.headers.set('X-Captcha-Token', captcha.token());
  return config;
});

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

// FE-A3.6: retry transient failures on idempotent GETs only, with backoff + jitter.
const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRIES = 2;

apiClient.interceptors.response.use(
  (response) => {
    if (captcha.isGuarded(response.config.url, response.config.method)) captcha.spent();
    return response;
  },
  async (error) => {
    if (captcha.isGuarded(error.config?.url, error.config?.method)) captcha.spent();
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
      // The session has ended → forget it and bounce to login (but don't loop on the /me probe),
      // unless a screen holds unsaved work: it keeps the page and asks the student to sign in again.
      if (isBrowser() && !isSessionHeld()) {
        markSignedOut();
        const onAuthProbe = url?.includes('/api/auth/me');
        const onLogin = window.location.pathname.startsWith('/login');
        if (!onAuthProbe && !onLogin) {
          window.location.href = '/login';
        }
      }
    } else if (isBrowser() && !cfg?.silent && !url?.startsWith('/api/auth/')) {
      // Auth screens handle their own messaging; elsewhere show a friendly toast.
      const reason = error.response?.data?.error;
      message.error((status === 429 && dailyLimitReason(reason)) || (status === 400 && (fileProblemReason(reason) || signInReason(error))) || friendlyMessage(status));
    }
    return Promise.reject(error);
  }
);

export default apiClient;
