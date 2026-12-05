/**
 * Cliente HTTP central do Norteia-MEI para a API PHP na Alwaysdata.
 * - Lê a URL base exclusivamente de `import.meta.env.VITE_API_URL`.
 * - Envia `credentials: 'include'` em todas as requisições (cookies HttpOnly).
 * - Envia `Authorization: Bearer <token>` quando o backend retornar `token` e `X-CSRF-Token` em RAM.
 * - Nunca faz fallback silencioso para dados falsos/locais em erros HTTP ou de rede.
 */

import { clearVaultKeysInMemory, hidratarCofreSessaoB64 } from '@/lib/piiCrypto';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://nasser.alwaysdata.net/api'
).replace(/\/+$/, '');

let csrfTokenInMemory = null;
let authTokenInMemory = null;

export function setCsrfToken(token) {
  csrfTokenInMemory = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function getCsrfToken() {
  return csrfTokenInMemory;
}

export function clearCsrfToken() {
  csrfTokenInMemory = null;
}

export function setAuthToken(token) {
  authTokenInMemory = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function getAuthToken() {
  return authTokenInMemory;
}

export function clearAuthToken() {
  authTokenInMemory = null;
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(params || {})) {
    if (val === undefined || val === null || val === '') continue;
    qs.set(key, String(val));
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

function firstValidationError(bag) {
  if (!bag) return null;
  if (Array.isArray(bag)) {
    const item = bag.find((entry) => typeof entry === 'string' && entry.trim());
    return item ? item.trim() : null;
  }
  if (typeof bag === 'object') {
    for (const val of Object.values(bag)) {
      if (typeof val === 'string' && val.trim()) return val.trim();
      if (Array.isArray(val) && typeof val[0] === 'string' && val[0].trim()) return val[0].trim();
    }
  }
  return null;
}

function extractApiErrorMessage(data, fallback) {
  if (typeof data === 'string' && data.trim()) {
    const trimmed = data.trim();
    if (/^\s*<(?:!doctype|html)\b/i.test(trimmed)) {
      return fallback;
    }
    return trimmed.slice(0, 220);
  }
  if (!data || typeof data !== 'object') return fallback;

  return (
    firstValidationError(data.errors) ||
    firstValidationError(data.erros) ||
    (typeof data.message === 'string' && data.message.trim()) ||
    (typeof data.mensagem === 'string' && data.mensagem.trim()) ||
    (typeof data.erro === 'string' && data.erro.trim()) ||
    (typeof data.error === 'string' && data.error.trim()) ||
    fallback
  );
}

async function syncSecurityContext(response, data) {
  const headerCsrf = response.headers.get('x-csrf-token');
  const bodyCsrf =
    data && typeof data === 'object'
      ? data.csrfToken || data.csrf_token || data.data?.csrfToken || data.data?.csrf_token
      : null;

  const nextCsrf =
    (typeof bodyCsrf === 'string' && bodyCsrf) || (typeof headerCsrf === 'string' && headerCsrf) || null;
  if (nextCsrf) {
    setCsrfToken(nextCsrf);
  }

  if (data && typeof data === 'object') {
    const bodyToken =
      data.token ||
      data.accessToken ||
      data.access_token ||
      data.data?.token ||
      data.data?.accessToken ||
      data.data?.access_token;
    if (typeof bodyToken === 'string' && bodyToken.trim()) {
      setAuthToken(bodyToken);
    }

    const vaultKey = data.vaultSessionKey || data.data?.vaultSessionKey;
    if (typeof vaultKey === 'string' && vaultKey.trim()) {
      await hidratarCofreSessaoB64(vaultKey).catch(() => false);
      if ('vaultSessionKey' in data) delete data.vaultSessionKey;
      if (data.data && typeof data.data === 'object' && 'vaultSessionKey' in data.data) {
        delete data.data.vaultSessionKey;
      }
    }
  }
}

export async function apiRequest(
  endpoint,
  { method = 'GET', body, headers = {}, signal, timeoutMs = 20000, suppressUnauthorizedEvent = false } = {},
) {
  const normalizedMethod = String(method).toUpperCase();
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${path}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  const finalHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (authTokenInMemory && !finalHeaders.Authorization) {
    finalHeaders.Authorization = `Bearer ${authTokenInMemory}`;
  }

  let payload = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    if (!finalHeaders['Content-Type']) {
      finalHeaders['Content-Type'] = 'application/json';
    }
    payload = typeof body === 'string' ? body : JSON.stringify(body);
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(normalizedMethod) && csrfTokenInMemory) {
    finalHeaders['X-CSRF-Token'] = csrfTokenInMemory;
  }

  try {
    const response = await fetch(url, {
      method: normalizedMethod,
      headers: finalHeaders,
      body: ['GET', 'HEAD'].includes(normalizedMethod) ? undefined : payload,
      credentials: 'include',
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => null);

    if (response.status === 401) {
      clearCsrfToken();
      clearAuthToken();
      clearVaultKeysInMemory();
      if (!suppressUnauthorizedEvent && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('norteia:unauthorized'));
      }
      throw new ApiError(extractApiErrorMessage(data, 'Sessão expirada. Entre novamente.'), {
        status: 401,
        code: data?.code || 'UNAUTHORIZED',
        details: data,
      });
    }

    if (!response.ok) {
      throw new ApiError(extractApiErrorMessage(data, `Erro na requisição (${response.status}).`), {
        status: response.status,
        code: data?.code || 'HTTP_ERROR',
        details: data,
      });
    }

    if (data && typeof data === 'object' && data.ok === false) {
      throw new ApiError(extractApiErrorMessage(data, 'Não foi possível concluir a operação.'), {
        status: response.status,
        code: data?.code || 'API_ERROR',
        details: data,
      });
    }

    await syncSecurityContext(response, data);
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ApiError('Tempo limite de conexão com o servidor excedido.', {
        status: 408,
        code: 'TIMEOUT',
      });
    }
    throw new ApiError('Não foi possível conectar ao servidor.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export const apiGet = (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'GET' });
export const apiPost = (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'POST', body });
export const apiPut = (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'PUT', body });
export const apiPatch = (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'PATCH', body });
export const apiDelete = (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'DELETE' });
