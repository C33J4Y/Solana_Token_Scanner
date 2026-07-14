const API_BASE = '/api';

async function handleResponse(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `API error: ${res.status}`);
  }
  return res.json();
}

export const api = {
  get(path) {
    return fetch(`${API_BASE}${path}`).then(handleResponse);
  },

  post(path, body) {
    return fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(handleResponse);
  },

  put(path, body) {
    return fetch(`${API_BASE}${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(handleResponse);
  },

  delete(path) {
    return fetch(`${API_BASE}${path}`, { method: 'DELETE' }).then(handleResponse);
  },
};

// Convenience methods
export const scanner = {
  getStatus: () => api.get('/scanner/status'),
  start: () => api.post('/scanner/start', {}),
  stop: () => api.post('/scanner/stop'),
  getResults: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return api.get(`/scanner/results?${qs}`);
  },
  getStats: () => api.get('/scanner/stats'),
  getCharter: () => api.get('/scanner/charter'),
  clearResults: () => api.delete('/scanner/results'),
};

export const tokens = {
  get: (mint) => api.get(`/tokens/${mint}`),
  getOHLCV: (mint, interval = '15m', hours = 24) =>
    api.get(`/tokens/${mint}/ohlcv?interval=${interval}&hours=${hours}`),
  getReport: (mint) => api.get(`/tokens/${mint}/report`),
  getHolders: (mint) => api.get(`/tokens/${mint}/holders`),
  search: (q) => api.get(`/tokens/search?q=${q}`),
};

