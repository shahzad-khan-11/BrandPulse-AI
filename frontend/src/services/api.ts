/* eslint-disable @typescript-eslint/no-explicit-any */
import axios, { type AxiosRequestConfig } from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const BACKEND_ROOT_URL = API_URL.replace(/\/api\/?$/, '');

export type BackendReadinessState = 'checking' | 'waking' | 'ready' | 'db_unavailable' | 'unreachable';

/**
 * Performs a bounded, exponential-backoff readiness probe against /health/readiness
 * to wake a sleeping Render Free instance before the user submits credentials.
 */
export const warmBackendReadiness = async (
  onStatus?: (state: BackendReadinessState) => void,
  signal?: AbortSignal
): Promise<BackendReadinessState> => {
  const retryDelaysMs = [0, 1500, 3000, 5000];
  let wakingSignaled = false;
  const wakingHintTimer =
    typeof window !== 'undefined'
      ? window.setTimeout(() => {
          if (!signal?.aborted) {
            wakingSignaled = true;
            onStatus?.('waking');
          }
        }, 1200)
      : null;

  try {
    for (let attempt = 0; attempt < retryDelaysMs.length; attempt++) {
      if (signal?.aborted) return 'checking';
      const delay = retryDelaysMs[attempt];
      if (delay > 0) {
        if (!wakingSignaled) {
          wakingSignaled = true;
          onStatus?.('waking');
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (signal?.aborted) return 'checking';
      }

      try {
        const res = await axios.get(`${BACKEND_ROOT_URL}/health/readiness`, {
          timeout: 12000,
          signal,
        });
        if (res.status === 200 && res.data?.status === 'UP') {
          onStatus?.('ready');
          return 'ready';
        }
      } catch (err: any) {
        if (axios.isCancel(err) || signal?.aborted) return 'checking';
        const status = err?.response?.status;
        if (status === 503 && err?.response?.data?.database?.status === 'DOWN') {
          if (attempt === retryDelaysMs.length - 1) {
            onStatus?.('db_unavailable');
            return 'db_unavailable';
          }
        }
      }
    }

    onStatus?.('unreachable');
    return 'unreachable';
  } finally {
    if (wakingHintTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(wakingHintTimer);
    }
  }
};

export const formatAuthErrorMessage = (err: any, fallbackMessage: string): string => {
  if (!err?.response) {
    if (err?.code === 'ECONNABORTED') {
      return 'Server took too long to respond while waking up. Please wait a few seconds and try again.';
    }
    return 'Unable to reach the server. Please check your connection or wait a few seconds if the backend is waking up.';
  }
  const status = err.response.status;
  const data = err.response.data;
  if (status === 503 && data?.code === 'DATABASE_DISCONNECTED') {
    return 'Database connection is recovering. Please wait a few seconds and try again.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return data?.message || 'Backend service is starting up. Please wait a few seconds and retry.';
  }
  if (Array.isArray(data?.errors) && data.errors.length > 0 && data.errors[0]?.message) {
    return data.errors[0].message;
  }
  return data?.message || fallbackMessage;
};

const api = axios.create({
  baseURL: API_URL,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (error: any) => void }> = [];

// Track active slow requests to surface honest Render cold-start status
let pendingRequests = 0;
let wakingTimer: number | null = null;
let isServerWaking = false;

const notifyWakingStart = () => {
  pendingRequests += 1;
  if (pendingRequests === 1 && typeof window !== 'undefined' && wakingTimer === null) {
    wakingTimer = window.setTimeout(() => {
      wakingTimer = null;
      if (pendingRequests > 0 && !isServerWaking) {
        isServerWaking = true;
        window.dispatchEvent(new CustomEvent('bp:server-waking', { detail: { waking: true } }));
      }
    }, 2400);
  }
};

const notifyWakingEnd = () => {
  pendingRequests = Math.max(0, pendingRequests - 1);
  if (pendingRequests === 0 && typeof window !== 'undefined') {
    if (wakingTimer !== null) {
      window.clearTimeout(wakingTimer);
      wakingTimer = null;
    }
    if (isServerWaking) {
      isServerWaking = false;
      window.dispatchEvent(new CustomEvent('bp:server-waking', { detail: { waking: false } }));
    }
  }
};

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });
  failedQueue = [];
};

// Lightweight short-TTL + in-flight deduplication cache for shared read-only endpoints
const getResponseCache = new Map<string, { expiresAt: number; data: any }>();
const getInFlightCache = new Map<string, Promise<any>>();

export const cachedGet = async <T = any>(
  url: string,
  config?: AxiosRequestConfig,
  ttlMs = 5000
): Promise<T> => {
  const tokenKey = typeof localStorage !== 'undefined' ? localStorage.getItem('token') || 'anon' : 'anon';
  const cacheKey = `${tokenKey.slice(-12)}:${url}:${JSON.stringify(config?.params || {})}`;
  const now = Date.now();

  const cached = getResponseCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data as T;
  }

  const existingInFlight = getInFlightCache.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight as Promise<T>;
  }

  const reqPromise = api
    .get<T>(url, config)
    .then((res) => {
      getResponseCache.set(cacheKey, { expiresAt: Date.now() + ttlMs, data: res });
      return res as unknown as T;
    })
    .finally(() => {
      getInFlightCache.delete(cacheKey);
    });

  getInFlightCache.set(cacheKey, reqPromise);
  return reqPromise;
};

export const invalidateApiCache = (prefix?: string) => {
  if (!prefix) {
    getResponseCache.clear();
    return;
  }
  for (const key of getResponseCache.keys()) {
    if (key.includes(prefix)) {
      getResponseCache.delete(key);
    }
  }
};

const isRetryableColdStartError = (error: any): boolean => {
  if (axios.isCancel(error)) return false;
  const method = String(error?.config?.method || '').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return false;
  const status = error?.response?.status;
  return !error?.response || status === 502 || status === 503 || status === 504;
};

// Interceptor to add JWT token and track Render cold-start latency
api.interceptors.request.use(
  (config) => {
    notifyWakingStart();
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      if (typeof config.headers.set === 'function') {
        config.headers.set('Authorization', `Bearer ${token}`);
      } else {
        config.headers.Authorization = `Bearer ${token}`;
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    notifyWakingEnd();
    return Promise.reject(error);
  }
);

// Interceptor to handle automatic token refresh rotation & safe GET cold-start retries
api.interceptors.response.use(
  (response) => {
    notifyWakingEnd();
    return response;
  },
  async (error) => {
    notifyWakingEnd();
    const originalRequest = error.config;

    if (!originalRequest || axios.isCancel(error)) {
      return Promise.reject(error);
    }

    // Bounded retry for safe idempotent GET requests during Render Free cold start
    if (isRetryableColdStartError(error)) {
      const retryCount = Number(originalRequest._coldRetryCount || 0);
      if (retryCount < 2 && !originalRequest.signal?.aborted) {
        originalRequest._coldRetryCount = retryCount + 1;
        const delayMs = retryCount === 0 ? 1000 : 2500;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        if (originalRequest.signal?.aborted) {
          return Promise.reject(error);
        }
        return api(originalRequest);
      }
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              if (originalRequest.headers) {
                if (typeof originalRequest.headers.set === 'function') {
                  originalRequest.headers.set('Authorization', `Bearer ${token}`);
                } else {
                  originalRequest.headers.Authorization = `Bearer ${token}`;
                  originalRequest.headers['Authorization'] = `Bearer ${token}`;
                }
              }
              resolve(api(originalRequest));
            },
            reject: (err: any) => reject(err),
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        invalidateApiCache();
        window.dispatchEvent(new Event('unauthorized'));
        isRefreshing = false;
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(`${API_URL}/auth/refresh`, { token: refreshToken });
        const { accessToken, refreshToken: newRefreshToken } = response.data;

        localStorage.setItem('token', accessToken);
        localStorage.setItem('refreshToken', newRefreshToken);

        if (originalRequest.headers) {
          if (typeof originalRequest.headers.set === 'function') {
            originalRequest.headers.set('Authorization', `Bearer ${accessToken}`);
          } else {
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            originalRequest.headers['Authorization'] = `Bearer ${accessToken}`;
          }
        }

        processQueue(null, accessToken);
        isRefreshing = false;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        invalidateApiCache();
        window.dispatchEvent(new Event('unauthorized'));
        isRefreshing = false;
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
