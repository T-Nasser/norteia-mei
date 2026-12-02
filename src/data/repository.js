/**
 * CAMADA ÚNICA DE DADOS. Toda leitura e gravação passa por aqui.
 * Etapa 1: persistência temporária offline no navegador + blindagem de privacidade (zero imagens, zero tokens, sem e-mail em chaves).
 * Etapa 4: quando VITE_PUBLIC_BACKEND_ENABLED=true, usa apiRequest() com cookies HttpOnly + Secure no Alwaysdata PHP/MySQL,
 * removendo qualquer dado pessoal do localStorage/IndexedDB.
 */
import { get, set, del, keys } from 'idb-keyval';
import { IS_BACKEND_ENABLED, clearCsrfToken } from '@/lib/apiClient';
import { clearVaultKeysInMemory } from '@/lib/piiCrypto';
import { clearAllSessionStorage } from '@/lib/redirect';

const K = {
  dados: (modo) => `norteia:dados:${modo}`,
  arquivo: (id) => `norteia:arquivo:${id}`,
};
const LS = {
  sessao: 'norteia:sessao',
  uso: 'norteia:uso',
  tema: 'norteia:tema',
  menu: 'norteia:menu-recolhido',
  csv: 'norteia:csv-mapas',
  precoCertoNovoVisto: 'norteia:preco-certo-novo-visto',
  precoCertoBannerOcultoAte: 'norteia:preco-certo-banner-oculto-ate',
  precoCertoRascunho: 'norteia:preco-certo-rascunho',
  missoesPrefix: 'norteia:missoes:',
};

const SESSAO_DESLOGADA = { logado: false, email: '', onboardingConcluido: false, modo: 'real', empresa: null };

let sessaoInMemory = { ...SESSAO_DESLOGADA };
let transicaoMeInMemory = { manualUnlock: false, checklist: null };

/** Gera identificador anônimo não reversível para evitar expor o e-mail do usuário em chaves do localStorage. */
function hashEscopoConta(email = '') {
  const input = String(email || 'conta').trim().toLowerCase() || 'conta';
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `u_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function limparChavesPessoaisLegacy() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LS.sessao);
    window.localStorage.removeItem(LS.uso);
    window.localStorage.removeItem(LS.csv);
    window.localStorage.removeItem(LS.precoCertoRascunho);
    window.localStorage.removeItem('norteia_manter_conectado');
  } catch {
    // Ignora em contextos sem localStorage
  }
}

function migrarChavesMissoesComEmail(sessao) {
  if (typeof window === 'undefined' || !sessao?.email) return;
  try {
    const emailNorm = String(sessao.email).trim().toLowerCase();
    const legadoKey = `${LS.missoesPrefix}real:${emailNorm}`;
    const novaKey = `${LS.missoesPrefix}real:${hashEscopoConta(emailNorm)}`;
    const legado = window.localStorage.getItem(legadoKey);
    if (legado !== null) {
      if (window.localStorage.getItem(novaKey) === null) {
        window.localStorage.setItem(novaKey, legado);
      }
      window.localStorage.removeItem(legadoKey);
    }
    // Remove quaisquer outras chaves legadas contendo '@' no nome
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(LS.missoesPrefix) && k.includes('@'))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignora falhas de acesso ao storage
  }
}

const MISSOES_ESTADO_PADRAO = {
  version: 1,
  preferences: {
    welcomeSeen: false,
    welcomeChoice: 'pending', // 'pending' | 'accepted' | 'declined'
    welcomeRespondedAt: null,
    discoveryCalloutSeen: false,
    celebratedTotal: 0,
  },
  missions: {},
};

function chaveMissoes(sessao) {
  if (sessao?.modo === 'real') {
    migrarChavesMissoesComEmail(sessao);
    return `${LS.missoesPrefix}real:${hashEscopoConta(sessao?.email)}`;
  }
  return `${LS.missoesPrefix}demo`;
}

function normalizarEstadoMissoes(raw) {
  const base = raw && typeof raw === 'object' ? raw : {};
  const prefs = base.preferences && typeof base.preferences === 'object' ? base.preferences : {};
  const missions = base.missions && typeof base.missions === 'object' ? base.missions : {};
  return {
    version: 1,
    preferences: {
      ...MISSOES_ESTADO_PADRAO.preferences,
      ...prefs,
    },
    missions: { ...missions },
  };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const simularErro = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('simularErro');
let primeiraCarga = true;

export const repository = {
  /* ----------------------------- Sessão (memória/local) ---------------------------- */
  getSessao() {
    if (IS_BACKEND_ENABLED) {
      limparChavesPessoaisLegacy();
      return sessaoInMemory;
    }
    try {
      const raw = localStorage.getItem(LS.sessao);
      if (!raw) {
        return { ...SESSAO_DESLOGADA };
      }
      const parsed = JSON.parse(raw);
      // Nunca mantém dados pessoais em localStorage se o usuário não estiver ativamente logado
      if (!parsed?.logado) {
        localStorage.removeItem(LS.sessao);
        return { ...SESSAO_DESLOGADA };
      }
      return parsed;
    } catch {
      return { ...SESSAO_DESLOGADA };
    }
  },
  setSessao(s) {
    if (IS_BACKEND_ENABLED) {
      sessaoInMemory = s ? { ...s } : { ...SESSAO_DESLOGADA };
      limparChavesPessoaisLegacy();
      return;
    }
    if (s && s.logado) {
      localStorage.setItem(LS.sessao, JSON.stringify(s));
    } else {
      localStorage.removeItem(LS.sessao);
    }
  },
  limparRastrosSessao() {
    sessaoInMemory = { ...SESSAO_DESLOGADA };
    transicaoMeInMemory = { manualUnlock: false, checklist: null };
    clearCsrfToken();
    clearVaultKeysInMemory();
    clearAllSessionStorage();
    try {
      localStorage.removeItem(LS.sessao);
      localStorage.removeItem(LS.precoCertoRascunho);
    } catch {
      // Ignora em contextos restritos
    }
  },

  /* ----------------------- Estado de Transição para ME --------------------- */
  getTransicaoME() {
    return transicaoMeInMemory;
  },
  salvarTransicaoME(patch = {}) {
    transicaoMeInMemory = { ...transicaoMeInMemory, ...patch };
    return transicaoMeInMemory;
  },

  /* --------------------------------- Dados -------------------------------- */
  async carregarDados(modo) {
    if (primeiraCarga) { await wait(450); primeiraCarga = false; }
    if (simularErro()) throw new Error('Não foi possível carregar seus dados.');
    return (await get(K.dados(modo))) || null;
  },
  async salvarDados(modo, dados) {
    await set(K.dados(modo), dados);
  },

  /** Simula a latência de uma tela (para os estados de carregamento estarem prontos para a API). */
  async carregarTela() {
    await wait(220);
    if (simularErro()) throw new Error('Não foi possível carregar esta tela.');
  },

  /* ------------------- Metadados de comprovantes (zero imagens) ------------------ */
  async salvarArquivo(id, file) {
    await set(K.arquivo(id), {
      nome: file.name,
      tipo: file.type || 'application/pdf',
      tamanho: file.size,
      registradoEm: new Date().toISOString(),
    });
  },
  async obterArquivo(id) {
    return get(K.arquivo(id));
  },
  async removerArquivo(id) {
    await del(K.arquivo(id));
  },

  /* -------------------------- Preferências locais ------------------------- */
  getTema: () => localStorage.getItem(LS.tema) || 'escuro',
  setTema: (t) => localStorage.setItem(LS.tema, t),
  getMenuRecolhido: () => {
    const v = localStorage.getItem(LS.menu);
    return v === null ? null : v === '1';
  },
  setMenuRecolhido: (v) => localStorage.setItem(LS.menu, v ? '1' : '0'),
  getCsvMapas: () => { try { return JSON.parse(localStorage.getItem(LS.csv)) || {}; } catch { return {}; } },
  setCsvMapa: (sig, mapa) => {
    const all = repository.getCsvMapas();
    all[sig] = mapa;
    localStorage.setItem(LS.csv, JSON.stringify(all));
  },

  /* ----------------------- Preferências Preço Certo ----------------------- */
  getPrecoCertoNovoVisto: () => {
    try {
      return localStorage.getItem(LS.precoCertoNovoVisto) === '1';
    } catch {
      return false;
    }
  },
  setPrecoCertoNovoVisto: (v = true) => {
    try {
      if (v) localStorage.setItem(LS.precoCertoNovoVisto, '1');
      else localStorage.removeItem(LS.precoCertoNovoVisto);
    } catch {}
  },
  getPrecoCertoBannerOcultoAte: () => {
    try {
      const val = Number(localStorage.getItem(LS.precoCertoBannerOcultoAte) || 0);
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  },
  ocultarPrecoCertoBannerPorDias: (dias = 14) => {
    try {
      const ate = Date.now() + dias * 24 * 60 * 60 * 1000;
      localStorage.setItem(LS.precoCertoBannerOcultoAte, String(ate));
      return ate;
    } catch {
      return 0;
    }
  },
  getPrecoCertoRascunho: () => {
    try {
      const raw = localStorage.getItem(LS.precoCertoRascunho);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setPrecoCertoRascunho: (rascunho) => {
    try {
      if (rascunho) localStorage.setItem(LS.precoCertoRascunho, JSON.stringify(rascunho));
      else localStorage.removeItem(LS.precoCertoRascunho);
    } catch {}
  },

  /* ------------------------------ Dados de uso ----------------------------- */
  getUso() {
    try {
      return { dias: [], lancamentos: 0, importacoesXML: 0, importacoesExtrato: 0, dasPagos: 0, ...JSON.parse(localStorage.getItem(LS.uso) || '{}') };
    } catch { return { dias: [], lancamentos: 0, importacoesXML: 0, importacoesExtrato: 0, dasPagos: 0 }; }
  },
  registrarUso(campo, inc = 1) {
    const u = repository.getUso();
    if (campo === 'dia') {
      const hoje = new Date().toISOString().slice(0, 10);
      if (!u.dias.includes(hoje)) u.dias.push(hoje);
    } else u[campo] = (u[campo] || 0) + inc;
    localStorage.setItem(LS.uso, JSON.stringify(u));
  },

  /* ---------------------------- Modo de Missões ----------------------------
   * Etapa 1: salvo no localStorage por escopo (demo vs. conta real).
   * Etapa 2 (futuro Banco de Dados): quando o banco for criado, estas informações
   * (decisão do convite único, aviso de descoberta e progresso por missão) deverão
   * ser salvas diretamente no banco de dados da conta autenticada sem alterar as telas.
   * ------------------------------------------------------------------------ */
  getMissoesEstado(sessao) {
    try {
      const raw = localStorage.getItem(chaveMissoes(sessao));
      return normalizarEstadoMissoes(raw ? JSON.parse(raw) : null);
    } catch {
      return normalizarEstadoMissoes(null);
    }
  },
  salvarPreferenciasMissoes(sessao, patch = {}) {
    const atual = repository.getMissoesEstado(sessao);
    const proximo = {
      ...atual,
      preferences: {
        ...atual.preferences,
        ...patch,
      },
    };
    try {
      localStorage.setItem(chaveMissoes(sessao), JSON.stringify(proximo));
    } catch {}
    return proximo;
  },
  salvarProgressoMissao(sessao, missaoId, patch = {}) {
    const atual = repository.getMissoesEstado(sessao);
    const anteriorMissao = atual.missions?.[missaoId] || {
      status: 'not_started',
      lastStep: 0,
      totalSteps: 4,
      completedCount: 0,
      completedAt: null,
      updatedAt: null,
    };
    const proximo = {
      ...atual,
      missions: {
        ...atual.missions,
        [missaoId]: {
          ...anteriorMissao,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      },
    };
    try {
      localStorage.setItem(chaveMissoes(sessao), JSON.stringify(proximo));
    } catch {}
    return proximo;
  },

  /* ----------------------------- Apagar tudo ------------------------------ */
  async apagarTudo() {
    const all = await keys();
    await Promise.all(all.filter((k) => String(k).startsWith('norteia:')).map((k) => del(k)));
    Object.values(LS).forEach((k) => { if (k !== LS.tema && k !== LS.missoesPrefix) localStorage.removeItem(k); });
    Object.keys(localStorage)
      .filter((k) => k.startsWith(LS.missoesPrefix))
      .forEach((k) => localStorage.removeItem(k));
  },
};

