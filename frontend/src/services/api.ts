import axios from 'axios';
import { cacheResponse, getFromCache, isCacheableUrl, writeMutationToCache } from '../db/cache';
import { isOnline, setOnline } from '../db/connectivity';
import { enqueueMutation } from '../db/syncQueue';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  headers: { 'Content-Type': 'application/json' },
  timeout: 8000,
});

api.interceptors.request.use(async (config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (!isOnline()) {
    const method = (config.method || 'get').toUpperCase();
    const url = config.url || '';
    if (method === 'GET' && isCacheableUrl(url)) {
      const data = await getFromCache(url);
      if (data !== null && data !== undefined) {
        throw {
          __offlineCache: true,
          data,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }
    }
  }

  return config;
});

const WRITABLE_FIRST = new Set([
  'cycles',
  'mortalites',
  'stocks',
  'depenses',
  'ventes',
  'clients',
  'parametrages',
  'alertes',
  'vaccinations',
  'validations',
  'risques',
  'produits-veterinaires',
]);

function pathSegments(url: string): string[] {
  return (url.split('?')[0] || '').split('/').filter(Boolean);
}

function isQueuableWrite(url: string): boolean {
  const segments = pathSegments(url);
  const first = (segments[0] || '').toLowerCase();
  if (first === 'cycles' && segments[segments.length - 1] === 'cloture') {
    return false;
  }
  return WRITABLE_FIRST.has(first);
}

function operationOf(method: string, url: string): 'create' | 'update' | 'delete' {
  if (method === 'DELETE') return 'delete';
  if (method === 'POST') return pathSegments(url).length > 1 ? 'update' : 'create';
  return 'update';
}

function parseBody(data: unknown): unknown {
  if (data == null) return undefined;
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return data;
    }
  }
  return data;
}

api.interceptors.response.use(
  (res) => {
    setOnline(true);
    const method = res.config.method?.toUpperCase();
    const url = res.config.url || '';
    if (method === 'GET' && isCacheableUrl(url)) {
      cacheResponse(url, res.data).catch(() => undefined);
    } else if (method && method !== 'GET' && isQueuableWrite(url)) {
      writeMutationToCache({ url, method, payload: res.data }).catch(() => undefined);
    }
    return res;
  },
  async (err) => {
    if (err?.__offlineCache) {
      return { data: err.data, status: 200, statusText: 'OK', headers: {}, config: err.config };
    }

    const method = err.config?.method?.toUpperCase();
    const url: string = err.config?.url || '';
    const isNetworkError = !err.response || err.code === 'ERR_NETWORK' || err.message === 'Network Error';

    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
      return Promise.reject(err);
    }

    if (isNetworkError) {
      setOnline(false);
      if (method === 'GET' && isCacheableUrl(url)) {
        const data = await getFromCache(url);
        if (data !== null && data !== undefined) {
          return { data, status: 200, statusText: 'OK', headers: {}, config: err.config };
        }
      } else if (method && method !== 'GET' && isQueuableWrite(url)) {
        const payload = parseBody(err.config?.data);
        const entity = pathSegments(url)[0] || 'unknown';
        const operation = operationOf(method, url);
        if (
          operation === 'update' &&
          payload &&
          typeof payload === 'object' &&
          pathSegments(url).length === 2
        ) {
          const p = payload as Record<string, unknown>;
          if (typeof p.updated_at !== 'string') {
            p.updated_at = new Date().toISOString();
          }
        }
        await enqueueMutation({ entity, operation, url, method, payload });
        const record = await writeMutationToCache({ url, method, payload });
        const data =
          record ?? (method === 'DELETE' ? { success: true } : (payload ?? {}));
        return { data, status: 200, statusText: 'OK', headers: {}, config: err.config };
      }
    }

    return Promise.reject(err);
  }
);

export default api;
