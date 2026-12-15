let csrfTokenMemory = null;
let onUnauthorizedHandler = null;

export function setCsrfToken(token) {
  csrfTokenMemory = token || null;
}

export function getCsrfToken() {
  return csrfTokenMemory;
}

export function setUnauthorizedHandler(fn) {
  onUnauthorizedHandler = fn;
}

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(path, { method = 'GET', body, params, signal } = {}) {
  let url = `/api/v1${path}`;
  if (params && typeof params === 'object') {
    const search = new URLSearchParams();
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== null && val !== '') {
        search.set(key, String(val));
      }
    }
    const qs = search.toString();
    if (qs) url += `?${qs}`;
  }

  const headers = {};
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (isMutating && csrfTokenMemory) {
    headers['X-CSRF-Token'] = csrfTokenMemory;
  }

  const response = await fetch(url, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok) {
    const code = json?.error?.code || 'REQUEST_FAILED';
    const message = json?.error?.message || `Request failed with status ${response.status}`;
    const details = json?.error?.details || null;

    if (response.status === 401 && path !== '/auth/login' && path !== '/auth/register' && path !== '/auth/me') {
      onUnauthorizedHandler?.();
    }

    throw new ApiError(response.status, code, message, details);
  }

  return json;
}
