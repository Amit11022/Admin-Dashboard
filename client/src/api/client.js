const TOKEN_KEY = 'adminhub_token';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(apiUrl(path), { ...options, headers });
  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      const data = await res.json().catch(() => ({}));
      message = data.error || message;
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res.text();
}

function toQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      sp.set(key, String(val));
    }
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export const authApi = {
  login: (credentials) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  demoLogin: () => request('/api/auth/demo', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  health: () => request('/api/health'),
};

export const dashboardApi = {
  getStats: (months = 12) => request(`/api/dashboard/stats${toQuery({ months })}`),
};

export const usersApi = {
  list: (params) => request(`/api/users${toQuery(params)}`),
  get: (id) => request(`/api/users/${id}`),
  create: (payload) => request('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    request(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),
  bulkStatus: (ids, status) =>
    request('/api/users/bulk-status', { method: 'PATCH', body: JSON.stringify({ ids, status }) }),
  bulkDelete: (ids) =>
    request('/api/users/bulk', { method: 'DELETE', body: JSON.stringify({ ids }) }),
};

export const productsApi = {
  list: (params) => request(`/api/products${toQuery(params)}`),
  create: (payload) =>
    request('/api/products', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    request(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => request(`/api/products/${id}`, { method: 'DELETE' }),
};

export const ordersApi = {
  list: (params) => request(`/api/orders${toQuery(params)}`),
  create: (payload) => request('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    request(`/api/orders/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => request(`/api/orders/${id}`, { method: 'DELETE' }),
};

export const reportsApi = {
  summary: (months = 12) => request(`/api/reports/summary${toQuery({ months })}`),
  activity: (limit = 40) => request(`/api/reports/activity${toQuery({ limit })}`),
  async downloadExport(type, format = 'csv') {
    const token = getStoredToken();
    const res = await fetch(apiUrl(`/api/reports/export${toQuery({ type, format })}`), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error('Failed to export report');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-report.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
