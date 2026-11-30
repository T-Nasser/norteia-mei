const POST_LOGIN_REDIRECT_KEY = 'norteia:post_login_redirect';

const ROTAS_AUTENTICADAS_PREFIXOS = [
  '/preco-certo',
  '/das',
  '/notas',
  '/financeiro',
  '/clientes',
  '/declaracao',
  '/saude',
  '/simulador',
  '/contadores',
  '/configuracoes',
];

/**
 * Sanitiza um caminho de redirecionamento interno para prevenir ataques de Open Redirect
 * quando integrado a fluxos de autenticação/OAuth no backend.
 */
export function sanitizeRedirectPath(rawPath, fallback = '/') {
  if (typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, 'https://norteia.local');
    if (parsed.origin !== 'https://norteia.local') return fallback;
    if (
      parsed.pathname.startsWith('/entrar') ||
      parsed.pathname.startsWith('/apresentacao')
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}` || fallback;
  } catch {
    return fallback;
  }
}

export function isProtectedAppPath(pathname = '') {
  return ROTAS_AUTENTICADAS_PREFIXOS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function savePostLoginRedirect(destino) {
  if (typeof window === 'undefined') return;
  const safe = sanitizeRedirectPath(destino, '/');
  try {
    if (safe === '/') {
      window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
    } else {
      window.sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, safe);
    }
  } catch {
    // Ignora falha em navegação privada restrita
  }
}

export function readPostLoginRedirect(search = '') {
  const param = new URLSearchParams(search).get('redirect');
  if (param) {
    return sanitizeRedirectPath(param, '/');
  }
  if (typeof window === 'undefined') return '/';
  try {
    const stored = window.sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY);
    return stored ? sanitizeRedirectPath(stored, '/') : '/';
  } catch {
    return '/';
  }
}

export function consumePostLoginRedirect(search = '') {
  const target = readPostLoginRedirect(search);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
    } catch {
      // Ignora falha de armazenamento
    }
  }
  return target;
}

/**
 * Monta a URL de login preservando a funcionalidade desejada tanto via query param
 * quanto em sessionStorage (resiliente a redirects externos de OAuth no backend).
 */
export function buildAuthUrl(destino = '/', { aba = 'entrar' } = {}) {
  const safeDestino = sanitizeRedirectPath(destino, '/');
  savePostLoginRedirect(safeDestino);

  const params = new URLSearchParams();
  if (aba === 'criar') params.set('aba', 'criar');
  if (safeDestino !== '/') params.set('redirect', safeDestino);
  const qs = params.toString();
  return qs ? `/entrar?${qs}` : '/entrar';
}

/**
 * Retorna um nome amigável da funcionalidade de destino para contextualizar a tela de login.
 */
export function describeRedirectTarget(destino = '/') {
  const safe = sanitizeRedirectPath(destino, '/');
  if (safe === '/') return null;

  const parsed = new URL(safe, 'https://norteia.local');
  if (parsed.searchParams.get('missoes') === '1') return 'o Modo de Missões';
  if (parsed.pathname.startsWith('/preco-certo')) return 'o Preço Certo';
  if (parsed.pathname.startsWith('/das')) return 'a Central do DAS';
  if (parsed.pathname.startsWith('/financeiro')) return 'o Financeiro';
  if (parsed.pathname.startsWith('/notas')) return 'Recibos e Notas';
  if (parsed.pathname.startsWith('/clientes')) return 'Clientes e Serviços';
  if (parsed.pathname.startsWith('/contadores')) return 'Contadores';
  if (parsed.pathname.startsWith('/configuracoes')) return 'Configurações';
  if (parsed.pathname.startsWith('/declaracao')) return 'a Declaração Anual (DASN)';
  if (parsed.pathname.startsWith('/saude')) return 'Saúde do MEI';
  if (parsed.pathname.startsWith('/simulador')) return 'o Simulador';
  return 'a funcionalidade escolhida';
}
