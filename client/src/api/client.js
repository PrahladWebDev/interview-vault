import axios from 'axios';

// In-memory access token. Deliberately NOT persisted to localStorage so an
// XSS payload can't read it off disk; the refresh token lives in an httpOnly
// cookie the browser sends automatically.
let accessToken = null;
let onUnauthorized = () => {};

export function setAccessToken(token) {
  accessToken = token;
}

// keepalive: the request outlives the page (browsers allow about 64 KB for it)
export function saveWhileClosing(id, body) {
  try {
    fetch(`/api/questions/${id}`, { method: 'PATCH', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}`, 'X-Timezone': timezone }, body: JSON.stringify(body) }).catch(() => {});
  } catch { /* nothing more can be done: the page is closing */ }
}

export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // send the refresh cookie
});

api.interceptors.request.use((config) => {
  config.headers['X-Timezone'] = timezone; // so "today" means your today
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
let refreshPromise = null;

// Shared by the 401 interceptor below and by AuthContext's initial session
// restore. The refresh endpoint rotates the refresh token (old one is
// invalidated as soon as it's used), so if two callers fire a refresh at
// nearly the same time — e.g. React StrictMode double-invoking an effect on
// mount — the second call would get rejected because the first already
// rotated the cookie out from under it, logging the user straight back out.
// Deduping to a single in-flight request avoids that race entirely.
export function refreshSession() {
  if (!refreshPromise) {
    // Tabs share the cookie, and each refresh replaces it: one tab at a time
    const ask = () => api.post('/auth/refresh');
    refreshPromise = (navigator.locks ? navigator.locks.request('iv-refresh', ask) : ask()).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && !config._retry && !/^\/auth\/(refresh|login|register|forgot|reset)/.test(config.url)) {
      config._retry = true;
      try {
        const { data } = await refreshSession();
        setAccessToken(data.accessToken);
        config.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(config);
      } catch (refreshError) {
        if (refreshError.response?.status === 401) {
          setAccessToken(null);
          onUnauthorized();
        }
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);