/**
 * Cliente HTTP preparado para autenticação via Cookie HttpOnly + Secure (Alwaysdata PHP).
 * Regras estritas de segurança:
 * 1. NUNCA lê nem grava tokens em localStorage ou sessionStorage.
 * 2. Sempre envia `credentials: 'include'` para o navegador anexar o cookie HttpOnly automaticamente.
 * 3. Token CSRF fica EXCLUSIVAMENTE em memória RAM (variável JS volátil).
 */

import { clearVaultKeysInMemory, hidratarCofreSessaoB64 } from '@/lib/piiCrypto';

export const API_BASE_URL = (import.meta.env.VITE_PUBLIC_API_URL || '/api').replace(/\/+$/, '');
export const IS_BACKEND_ENABLED = import.meta.env.VITE_PUBLIC_BACKEND_ENABLED === 'true';

let csrfTokenInMemory = null;

export function setCsrfToken(token) {
  csrfTokenInMemory = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function getCsrfToken() {
  return csrfTokenInMemory;
}

export function clearCsrfToken() {
  csrfTokenInMemory = null;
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

export async function apiRequest(
  endpoint,
  { method = 'GET', body, headers = {}, signal, timeoutMs = 15000 } = {},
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
      clearVaultKeysInMemory();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('norteia:unauthorized'));
      }
      throw new ApiError(data?.message || 'Sessão expirada. Entre novamente.', {
        status: 401,
        code: data?.code || 'UNAUTHORIZED',
        details: data,
      });
    }

    if (!response.ok) {
      throw new ApiError(data?.message || `Erro na requisição (${response.status}).`, {
        status: response.status,
        code: data?.code || 'HTTP_ERROR',
        details: data,
      });
    }

    if (data && typeof data === 'object') {
      if (typeof data.csrfToken === 'string') {
        setCsrfToken(data.csrfToken);
      }
      if (typeof data.vaultSessionKey === 'string') {
        await hidratarCofreSessaoB64(data.vaultSessionKey).catch(() => false);
        delete data.vaultSessionKey;
      }
    }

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
