/**
 * Camada de preferências visuais e estado volátil em memória RAM.
 * Regras de segurança:
 * - Zero dados de negócio (clientes, vendas, despesas, recibos, empresa) em localStorage ou IndexedDB.
 * - Zero tokens de autenticação ou sessão persistidos em localStorage/sessionStorage.
 * - Mantém em localStorage apenas preferências puramente visuais de interface (tema, menu, avisos visuais).
 */
import { clearAuthToken, clearCsrfToken } from '@/lib/apiClient';
import { clearVaultKeysInMemory } from '@/lib/piiCrypto';
import { clearAllSessionStorage } from '@/lib/redirect';

const LS_VISUAL = {
  tema: 'norteia:tema',
  menu: 'norteia:menu-recolhido',
  precoCertoNovoVisto: 'norteia:preco-certo-novo-visto',
  precoCertoBannerOcultoAte: 'norteia:preco-certo-banner-oculto-ate',
};

const SESSAO_DESLOGADA = {
  logado: false,
  id: null,
  email: '',
  nome: '',
  onboardingConcluido: false,
  modo: 'real',
  temDadosExemplo: false,
  empresa: null,
};

let sessaoInMemory = { ...SESSAO_DESLOGADA };
let transicaoMeInMemory = { manualUnlock: false, checklist: null };
let csvMapasInMemory = {};
let precoCertoRascunhoInMemory = null;
const arquivosInMemory = new Map();

function limparChavesLegacyLocalStorage() {
  if (typeof window === 'undefined') return;
  try {
    const legadas = [
      'norteia:sessao',
      'norteia:uso',
      'norteia:csv-mapas',
      'norteia:preco-certo-rascunho',
      'norteia_manter_conectado',
      'norteia_transicao_me_manual_unlock',
      'norteia_transicao_me_checklist',
    ];
    legadas.forEach((k) => window.localStorage.removeItem(k));
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith('norteia:missoes:'))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignora em contextos sem acesso ao storage
  }
}

export const repository = {
  /* ----------------------------- Sessão (exclusiva em RAM) ---------------------------- */
  getSessao() {
    limparChavesLegacyLocalStorage();
    return sessaoInMemory;
  },
  setSessao(s) {
    sessaoInMemory = s ? { ...SESSAO_DESLOGADA, ...s } : { ...SESSAO_DESLOGADA };
    limparChavesLegacyLocalStorage();
  },
  limparRastrosSessao() {
    sessaoInMemory = { ...SESSAO_DESLOGADA };
    transicaoMeInMemory = { manualUnlock: false, checklist: null };
    csvMapasInMemory = {};
    precoCertoRascunhoInMemory = null;
    arquivosInMemory.clear();
    clearCsrfToken();
    clearAuthToken();
    clearVaultKeysInMemory();
    clearAllSessionStorage();
    limparChavesLegacyLocalStorage();
  },

  /* ----------------------- Estado em memória de transição e CSV --------------------- */
  getTransicaoME() {
    return transicaoMeInMemory;
  },
  salvarTransicaoME(patch = {}) {
    transicaoMeInMemory = { ...transicaoMeInMemory, ...patch };
    return transicaoMeInMemory;
  },
  getCsvMapas() {
    return csvMapasInMemory;
  },
  setCsvMapasAll(mapas = {}) {
    csvMapasInMemory = mapas && typeof mapas === 'object' ? { ...mapas } : {};
  },
  setCsvMapa(sig, mapa) {
    csvMapasInMemory = { ...csvMapasInMemory, [sig]: mapa };
    return csvMapasInMemory;
  },

  /* ------------------- Metadados de comprovantes em sessão (zero imagens no banco) ------------------ */
  async salvarArquivo(id, file) {
    arquivosInMemory.set(id, {
      nome: file.name,
      tipo: file.type || 'application/pdf',
      tamanho: file.size,
      registradoEm: new Date().toISOString(),
    });
  },
  async obterArquivo(id) {
    return arquivosInMemory.get(id) || null;
  },
  async removerArquivo(id) {
    arquivosInMemory.delete(id);
  },

  /* -------------------------- Preferências puramente visuais de interface ------------------------- */
  getTema: () => {
    try {
      return window.localStorage.getItem(LS_VISUAL.tema) || 'escuro';
    } catch {
      return 'escuro';
    }
  },
  setTema: (t) => {
    try {
      window.localStorage.setItem(LS_VISUAL.tema, t);
    } catch {
      // Ignora em contextos restritos
    }
  },
  getMenuRecolhido: () => {
    try {
      const v = window.localStorage.getItem(LS_VISUAL.menu);
      return v === null ? null : v === '1';
    } catch {
      return null;
    }
  },
  setMenuRecolhido: (v) => {
    try {
      window.localStorage.setItem(LS_VISUAL.menu, v ? '1' : '0');
    } catch {
      // Ignora em contextos restritos
    }
  },
  getPrecoCertoNovoVisto: () => {
    try {
      return window.localStorage.getItem(LS_VISUAL.precoCertoNovoVisto) === '1';
    } catch {
      return false;
    }
  },
  setPrecoCertoNovoVisto: (v = true) => {
    try {
      if (v) window.localStorage.setItem(LS_VISUAL.precoCertoNovoVisto, '1');
      else window.localStorage.removeItem(LS_VISUAL.precoCertoNovoVisto);
    } catch {
      // Ignora em contextos restritos
    }
  },
  getPrecoCertoBannerOcultoAte: () => {
    try {
      const val = Number(window.localStorage.getItem(LS_VISUAL.precoCertoBannerOcultoAte) || 0);
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  },
  ocultarPrecoCertoBannerPorDias: (dias = 14) => {
    try {
      const ate = Date.now() + dias * 24 * 60 * 60 * 1000;
      window.localStorage.setItem(LS_VISUAL.precoCertoBannerOcultoAte, String(ate));
      return ate;
    } catch {
      return 0;
    }
  },
  getPrecoCertoRascunho: () => precoCertoRascunhoInMemory,
  setPrecoCertoRascunho: (rascunho) => {
    precoCertoRascunhoInMemory = rascunho ? { ...rascunho } : null;
  },

  /* ------------------------------ Estatística em memória ----------------------------- */
  getUso() {
    return { dias: [], lancamentos: 0, importacoesXML: 0, importacoesExtrato: 0, dasPagos: 0 };
  },
};
