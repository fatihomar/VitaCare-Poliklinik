import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || 'http://localhost:8000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let sessionExpiredHandler = null;
let csrfTokenCache = null;
let csrfPromise = null;

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

export function getCookie(name) {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie ? document.cookie.split('; ') : [];
  for (const entry of cookies) {
    const idx = entry.indexOf('=');
    if (idx === -1) continue;
    const key = entry.slice(0, idx);
    if (key === name) {
      return decodeURIComponent(entry.slice(idx + 1));
    }
  }
  return null;
}

export async function ensureCsrfToken(force = false) {
  const fromCookie = getCookie('csrftoken');
  if (fromCookie && !force) {
    csrfTokenCache = fromCookie;
    return fromCookie;
  }
  if (csrfTokenCache && !force) {
    return csrfTokenCache;
  }
  if (!csrfPromise) {
    csrfPromise = axios
      .get(`${API_BASE_URL}/auth/csrf/`, { withCredentials: true })
      .then((res) => {
        const token = getCookie('csrftoken') || res.data?.csrfToken || null;
        csrfTokenCache = token;
        return token;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

const UNSAFE_METHODS = new Set(['post', 'put', 'patch', 'delete']);

apiClient.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (UNSAFE_METHODS.has(method)) {
    const token = getCookie('csrftoken') || (await ensureCsrfToken());
    if (token) {
      config.headers = config.headers || {};
      config.headers['X-CSRFToken'] = token;
    }
  }
  return config;
});

// Single-flight refresh queue to prevent concurrent duplicate refresh requests
let isRefreshing = false;
let pendingQueue = [];

function processQueue(error) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve();
    }
  });
  pendingQueue = [];
}

const SKIP_REFRESH_PATHS = [
  '/auth/login/',
  '/auth/register/',
  '/auth/logout/',
  '/auth/token/refresh/',
  '/auth/csrf/',
];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || '';

    const shouldSkip = SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path));

    if (status === 401 && originalRequest && !originalRequest._retry && !shouldSkip) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then(() => apiClient(originalRequest));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const csrf = getCookie('csrftoken') || (await ensureCsrfToken());
        await axios.post(
          `${API_BASE_URL}/auth/token/refresh/`,
          {},
          {
            withCredentials: true,
            headers: csrf ? { 'X-CSRFToken': csrf } : {},
          }
        );
        processQueue(null);
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError);
        if (typeof sessionExpiredHandler === 'function') {
          sessionExpiredHandler();
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

const FIELD_LABELS = {
  email: 'E-posta',
  password: 'Şifre',
  first_name: 'Ad',
  last_name: 'Soyad',
  doctor: 'Doktor',
  appointment_date: 'Tarih',
  appointment_time: 'Saat',
  category: 'Bölüm',
  status: 'Durum',
};

function translateKnownBackendMessage(text) {
  if (!text) return text;
  const lower = text.toLowerCase();
  if (lower.includes('too similar to')) {
    return 'Şifre, e-posta adresinize veya adınıza çok benziyor. Lütfen farklı bir şifre seçin.';
  }
  if (lower.includes('too common')) {
    return 'Bu şifre çok yaygın kullanılıyor. Lütfen daha güçlü bir şifre seçin.';
  }
  if (lower.includes('entirely numeric')) {
    return 'Şifre tamamen rakamlardan oluşamaz.';
  }
  if (lower.includes('already exists')) {
    return 'Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut.';
  }
  if (lower.includes('invalid credentials')) {
    return 'E-posta veya şifre hatalı. Lütfen bilgilerinizi kontrol edin.';
  }
  if (lower.includes('already booked')) {
    return 'Seçilen doktor için bu tarih ve saat zaten dolu.';
  }
  if (lower.includes('booked in the past')) {
    return 'Geçmiş bir tarih veya saat için randevu oluşturulamaz.';
  }
  return text;
}

export function extractApiError(err, fallback = 'Beklenmeyen bir hata oluştu.') {
  if (!err?.response) {
    return 'Sunucuya ulaşılamıyor. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }

  const status = err.response.status;
  const data = err.response.data;

  if (status === 429) {
    return 'Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.';
  }
  if (status >= 500) {
    return 'Sunucu tarafında geçici bir hata oluştu. Lütfen biraz sonra tekrar deneyin.';
  }

  if (!data) {
    if (status === 401) return 'Oturumunuz sona erdi. Lütfen tekrar giriş yapın.';
    if (status === 403) return 'Bu işlem için yetkiniz bulunmuyor.';
    if (status === 404) return 'İstenen kayıt bulunamadı.';
    return fallback;
  }
  if (typeof data === 'string') {
    return translateKnownBackendMessage(data);
  }
  if (typeof data.detail === 'string') {
    return translateKnownBackendMessage(data.detail);
  }
  if (typeof data === 'object') {
    const messages = Object.entries(data)
      .map(([key, value]) => {
        const rawText = Array.isArray(value) ? value.join(' ') : String(value);
        const text = translateKnownBackendMessage(rawText);
        if (key === 'detail' || key === 'non_field_errors' || key === 'code') return text;
        const label = FIELD_LABELS[key] || key;
        return `${label}: ${text}`;
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(' | ');
    }
  }
  return fallback;
}

export default apiClient;
