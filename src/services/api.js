/**
 * Camada completa de serviços REST do Norteia-MEI para os endpoints PHP (`/<recurso>/index.php`).
 * Toda requisição dispara HTTP real via `apiRequest` (sem fallbacks locais em erros).
 */

import {
  API_BASE_URL,
  ApiError,
  apiRequest,
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
  buildQuery,
  setCsrfToken,
  getCsrfToken,
  clearCsrfToken,
  setAuthToken,
  getAuthToken,
  clearAuthToken,
} from '@/lib/apiClient';
import {
  isCofreAtivo,
  gerarCofreUsuario,
  desbloquearCofreUsuario,
  encodeEntidadeSensivel,
  decodeEntidadeSensivel,
  gerarHashBuscaCega,
  limparCofreMemoria,
} from '@/lib/piiCrypto';
import { sanitizeSvgSignaturePath } from '@/lib/security';
import {
  unwrapPayload,
  extractList,
  formaPagamentoParaApi,
  normalizarEmpresaApi,
  normalizarSessaoApi,
  normalizarClienteApi,
  normalizarServicoApi,
  normalizarReceitaApi,
  normalizarDespesaApi,
  normalizarReciboApi,
  normalizarNotaApi,
  normalizarImportacaoApi,
  normalizarDasPagamentosApi,
  normalizarDeclaracaoApi,
  normalizarPrecoApi,
  normalizarLeadApi,
  normalizarPreferenciasApi,
  normalizarMissoesApi,
} from '@/services/normalizers';

export {
  API_BASE_URL,
  ApiError,
  apiRequest,
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
  setCsrfToken,
  getCsrfToken,
  clearCsrfToken,
  setAuthToken,
  getAuthToken,
  clearAuthToken,
};

async function decifrarItem(tipo, item) {
  if (!item || !isCofreAtivo()) return item;
  try {
    return await decodeEntidadeSensivel(tipo, item);
  } catch {
    return item;
  }
}

async function decifrarLista(tipo, lista) {
  if (!Array.isArray(lista) || !lista.length) return [];
  if (!isCofreAtivo()) return lista;
  return Promise.all(lista.map((item) => decifrarItem(tipo, item)));
}

/* ============================================================================
 * 1. AUTENTICAÇÃO, ONBOARDING E DADOS DE EXEMPLO
 * ========================================================================== */

export const authService = {
  async me() {
    try {
      const data = await apiRequest('/auth/me/index.php', {
        method: 'GET',
        suppressUnauthorizedEvent: true,
      });
      const sessao = normalizarSessaoApi(data);
      if (!sessao.logado) {
        return {
          logado: false,
          id: null,
          email: '',
          nome: '',
          onboardingConcluido: false,
          modo: 'real',
          temDadosExemplo: false,
          empresa: null,
        };
      }
      if (sessao.empresa) {
        sessao.empresa = await decifrarItem('empresa', sessao.empresa);
        if (!sessao.nome && sessao.empresa?.nome) {
          sessao.nome = sessao.empresa.nome;
        }
      }
      return sessao;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return {
          logado: false,
          id: null,
          email: '',
          nome: '',
          onboardingConcluido: false,
          modo: 'real',
          temDadosExemplo: false,
          empresa: null,
        };
      }
      throw err;
    }
  },

  async login({ email, senha, manterConectado = false }) {
    const emailLimpo = String(email || '').trim().toLowerCase();
    const payload = await apiRequest('/auth/index.php?action=login', {
      method: 'POST',
      body: {
        action: 'login',
        email: emailLimpo,
        senha,
        manterConectado: Boolean(manterConectado),
      },
      suppressUnauthorizedEvent: true,
    });

    const sessao = normalizarSessaoApi(payload, {
      logado: true,
      email: emailLimpo,
    });

    if (sessao.kdfSalt && sessao.chaveDadosCifrada && !isCofreAtivo()) {
      const cofreDesbloqueado = await desbloquearCofreUsuario(
        senha,
        sessao.kdfSalt,
        sessao.chaveDadosCifrada,
      ).catch(() => null);
      if (cofreDesbloqueado?.dekSessaoB64) {
        await apiRequest('/auth/index.php?action=vault-key', {
          method: 'POST',
          body: {
            action: 'vault-key',
            dekSessaoB64: cofreDesbloqueado.dekSessaoB64,
          },
          suppressUnauthorizedEvent: true,
        }).catch(() => null);
      }
    }

    if (sessao.empresa) {
      sessao.empresa = await decifrarItem('empresa', sessao.empresa);
      if (!sessao.nome && sessao.empresa?.nome) {
        sessao.nome = sessao.empresa.nome;
      }
    }

    return {
      ...sessao,
      manterConectado: Boolean(manterConectado),
    };
  },

  async register({ nome = '', email, senha }) {
    const cofre = await gerarCofreUsuario(senha).catch(() => ({}));
    const emailLimpo = String(email || '').trim().toLowerCase();

    const payload = await apiRequest('/auth/index.php?action=register', {
      method: 'POST',
      body: {
        action: 'register',
        nome: String(nome || '').trim(),
        email: emailLimpo,
        senha,
        ...cofre,
      },
      suppressUnauthorizedEvent: true,
    });

    return normalizarSessaoApi(payload, {
      logado: true,
      email: emailLimpo,
      nome: String(nome || '').trim(),
      onboardingConcluido: false,
      temDadosExemplo: false,
    });
  },

  async loginWithGoogle({ accessToken, credential, manterConectado = false }) {
    const body = {
      action: 'google',
      manterConectado: Boolean(manterConectado),
    };
    if (accessToken) {
      body.access_token = String(accessToken).trim();
    }
    if (credential) {
      body.credential = String(credential).trim();
    }

    const payload = await apiRequest('/auth/index.php?action=google', {
      method: 'POST',
      body,
      suppressUnauthorizedEvent: true,
    });

    const sessao = normalizarSessaoApi(payload, { logado: true });

    if (sessao.empresa) {
      sessao.empresa = await decifrarItem('empresa', sessao.empresa);
      if (!sessao.nome && sessao.empresa?.nome) {
        sessao.nome = sessao.empresa.nome;
      }
    }

    return {
      ...sessao,
      manterConectado: Boolean(manterConectado),
    };
  },

  async logout() {
    try {
      await apiRequest('/auth/index.php?action=logout', {
        method: 'POST',
        body: { action: 'logout' },
        suppressUnauthorizedEvent: true,
      });
    } catch (err) {
      // Se o token CSRF em RAM estiver ausente ou expirado, renova via /auth/me e tenta revogar novamente no servidor
      if (err instanceof ApiError && err.status === 403) {
        await apiRequest('/auth/me/index.php', {
          method: 'GET',
          suppressUnauthorizedEvent: true,
        }).catch(() => null);
        await apiRequest('/auth/index.php?action=logout', {
          method: 'POST',
          body: { action: 'logout' },
          suppressUnauthorizedEvent: true,
        }).catch(() => null);
      }
    } finally {
      clearCsrfToken();
      clearAuthToken();
      limparCofreMemoria();
    }
  },
};

export const onboardingService = {
  async concluir(empresa, escolhaInicial = 'real') {
    const usarDadosExemplo = escolhaInicial === 'exemplo' || escolhaInicial === 'demo';
    const empresaLimpa = { ...(empresa || {}) };

    let empresaPayload = { ...empresaLimpa };
    let cnpjHashBusca = '';

    if (isCofreAtivo()) {
      empresaPayload = await encodeEntidadeSensivel('empresa', empresaLimpa).catch(() => ({ ...empresaLimpa }));
      if (empresaLimpa.cnpj) {
        cnpjHashBusca = await gerarHashBuscaCega(empresaLimpa.cnpj).catch(() => '');
      }
    }

    const data = await apiRequest('/onboarding/index.php', {
      method: 'POST',
      body: {
        ...empresaPayload,
        nomeExibicao: String(empresaLimpa.nome || '').trim(),
        cnpjHashBusca,
        usarDadosExemplo,
        escolhaInicial: usarDadosExemplo ? 'exemplo' : 'real',
      },
    });

    const sessao = normalizarSessaoApi(data, {
      logado: true,
      email: empresaLimpa.email || '',
      nome: empresaLimpa.nome || '',
      onboardingConcluido: true,
      temDadosExemplo: usarDadosExemplo,
      empresa: empresaLimpa,
    });

    const empresaDecifrada = sessao.empresa ? await decifrarItem('empresa', sessao.empresa) : null;

    return {
      ...sessao,
      onboardingConcluido: true,
      temDadosExemplo: usarDadosExemplo,
      empresa: {
        ...empresaLimpa,
        ...(empresaDecifrada || {}),
      },
    };
  },
};

export const dadosExemploService = {
  async limpar() {
    return apiRequest('/dados-exemplo/index.php', { method: 'DELETE' });
  },
};

/* ============================================================================
 * 2. CATÁLOGOS GLOBAIS E RESUMOS
 * ========================================================================== */

export const publicConfigService = {
  async obter() {
    return apiRequest('/public-config/index.php', { method: 'GET', suppressUnauthorizedEvent: true });
  },
};

export const resumosService = {
  async obter({ mes } = {}) {
    const qs = buildQuery({ mes });
    const res = await apiRequest(`/resumos/index.php${qs}`, { method: 'GET' });
    return unwrapPayload(res);
  },
};

/* ============================================================================
 * 3. EMPRESA / PERFIL MEI
 * ========================================================================== */

export const empresasService = {
  async obter() {
    const res = await apiRequest('/empresas/index.php', { method: 'GET' });
    const root = unwrapPayload(res);
    const emp = normalizarEmpresaApi(root.empresa ?? root.EMPRESA ?? root);
    return decifrarItem('empresa', emp);
  },

  async salvar(empresa) {
    const limpa = { ...(empresa || {}) };
    let payload = { ...limpa };
    let cnpjHashBusca = '';

    if (isCofreAtivo()) {
      payload = await encodeEntidadeSensivel('empresa', limpa).catch(() => ({ ...limpa }));
      if (limpa.cnpj) {
        cnpjHashBusca = await gerarHashBuscaCega(limpa.cnpj).catch(() => '');
      }
    }

    const res = await apiRequest('/empresas/index.php', {
      method: 'PUT',
      body: {
        ...payload,
        nomeExibicao: String(limpa.nome || '').trim(),
        cnpjHashBusca,
      },
    });
    const root = unwrapPayload(res);
    const emp = normalizarEmpresaApi(root.empresa ?? root.EMPRESA ?? root);
    const decifrada = emp ? await decifrarItem('empresa', emp) : null;
    return { ...limpa, ...(decifrada || {}) };
  },
};

/* ============================================================================
 * 4. CLIENTES E SERVIÇOS
 * ========================================================================== */

export const clientesService = {
  async listar({ search, pagina, porPagina = 50 } = {}) {
    const qs = buildQuery({ search, busca: search, pagina, por_pagina: porPagina });
    const res = await apiRequest(`/clientes/index.php${qs}`, { method: 'GET' });
    const itens = extractList(res, ['clientes', 'items', 'registros', 'data']).map(normalizarClienteApi).filter(Boolean);
    return decifrarLista('cliente', itens);
  },

  async salvar(cliente) {
    const limpo = { ...(cliente || {}) };
    let payload = { ...limpo };
    let docHashBusca = '';

    if (isCofreAtivo()) {
      payload = await encodeEntidadeSensivel('cliente', limpo).catch(() => ({ ...limpo }));
      if (limpo.doc) {
        docHashBusca = await gerarHashBuscaCega(limpo.doc).catch(() => '');
      }
    }

    const isUpdate = Boolean(limpo.id);
    const qs = isUpdate ? buildQuery({ id: limpo.id }) : '';
    const res = await apiRequest(`/clientes/index.php${qs}`, {
      method: isUpdate ? 'PUT' : 'POST',
      body: { ...payload, docHashBusca },
    });
    const root = unwrapPayload(res);
    const item = normalizarClienteApi(root.cliente ?? root.item ?? root);
    const decifrado = item ? await decifrarItem('cliente', item) : null;
    return {
      ...limpo,
      ...(decifrado || {}),
      id: decifrado?.id || limpo.id,
    };
  },

  async remover(id) {
    return apiRequest(`/clientes/index.php${buildQuery({ id })}`, { method: 'DELETE' });
  },
};

export const servicosService = {
  async listar({ search, pagina, porPagina = 50 } = {}) {
    const qs = buildQuery({ search, busca: search, pagina, por_pagina: porPagina });
    const res = await apiRequest(`/servicos/index.php${qs}`, { method: 'GET' });
    return extractList(res, ['servicos', 'items', 'registros', 'data']).map(normalizarServicoApi).filter(Boolean);
  },

  async salvar(servico) {
    const limpo = { ...(servico || {}) };
    const isUpdate = Boolean(limpo.id);
    const qs = isUpdate ? buildQuery({ id: limpo.id }) : '';
    const res = await apiRequest(`/servicos/index.php${qs}`, {
      method: isUpdate ? 'PUT' : 'POST',
      body: limpo,
    });
    const root = unwrapPayload(res);
    const item = normalizarServicoApi(root.servico ?? root.item ?? root);
    return { ...limpo, ...(item || {}), id: item?.id || limpo.id };
  },

  async remover(id) {
    return apiRequest(`/servicos/index.php${buildQuery({ id })}`, { method: 'DELETE' });
  },
};

/* ============================================================================
 * 5. FINANCEIRO (RECEITAS, DESPESAS E IMPORTAÇÕES OFX/CSV)
 * ========================================================================== */

export const receitasService = {
  async listar({ mes, search, pagina, porPagina = 50 } = {}) {
    const qs = buildQuery({ mes, competencia: mes, search, busca: search, pagina, por_pagina: porPagina });
    const res = await apiRequest(`/receitas/index.php${qs}`, { method: 'GET' });
    return extractList(res, ['receitas', 'items', 'registros', 'data']).map(normalizarReceitaApi).filter(Boolean);
  },

  async salvar(receita) {
    const limpo = {
      ...(receita || {}),
      formaPagamento: formaPagamentoParaApi(receita?.formaPagamento),
    };
    const isUpdate = Boolean(limpo.id);
    const qs = isUpdate ? buildQuery({ id: limpo.id }) : '';
    const res = await apiRequest(`/receitas/index.php${qs}`, {
      method: isUpdate ? 'PUT' : 'POST',
      body: limpo,
    });
    const root = unwrapPayload(res);
    const item = normalizarReceitaApi(root.receita ?? root.item ?? root);
    return {
      ...receita,
      ...(item || {}),
      id: item?.id || receita?.id,
    };
  },

  async remover(id) {
    return apiRequest(`/receitas/index.php${buildQuery({ id })}`, { method: 'DELETE' });
  },
};

export const despesasService = {
  async listar({ mes, search, pagina, porPagina = 50 } = {}) {
    const qs = buildQuery({ mes, competencia: mes, search, busca: search, pagina, por_pagina: porPagina });
    const res = await apiRequest(`/despesas/index.php${qs}`, { method: 'GET' });
    return extractList(res, ['despesas', 'items', 'registros', 'data']).map(normalizarDespesaApi).filter(Boolean);
  },

  async salvar(despesa) {
    const limpo = { ...(despesa || {}) };
    const isUpdate = Boolean(limpo.id);
    const qs = isUpdate ? buildQuery({ id: limpo.id }) : '';
    const res = await apiRequest(`/despesas/index.php${qs}`, {
      method: isUpdate ? 'PUT' : 'POST',
      body: limpo,
    });
    const root = unwrapPayload(res);
    const item = normalizarDespesaApi(root.despesa ?? root.item ?? root);
    return {
      ...despesa,
      ...(item || {}),
      id: item?.id || despesa?.id,
    };
  },

  async remover(id) {
    return apiRequest(`/despesas/index.php${buildQuery({ id })}`, { method: 'DELETE' });
  },
};

export const importacoesService = {
  async listar() {
    const res = await apiRequest('/importacoes/index.php', { method: 'GET' });
    return extractList(res, ['importacoes', 'items', 'registros', 'data']).map(normalizarImportacaoApi).filter(Boolean);
  },

  async importar({ itens, conta, banco, tipo }) {
    const res = await apiRequest('/importacoes/index.php', {
      method: 'POST',
      body: {
        lancamentos: itens,
        itens,
        conta,
        origem: conta,
        banco,
        tipo: tipo || 'CSV',
      },
    });
    const root = unwrapPayload(res);
    return {
      importacao: normalizarImportacaoApi(root.importacao ?? root.item ?? root),
      receitas: extractList(root, ['receitas']).map(normalizarReceitaApi).filter(Boolean),
      despesas: extractList(root, ['despesas']).map(normalizarDespesaApi).filter(Boolean),
    };
  },
};

/* ============================================================================
 * 6. RECIBOS E NOTAS FISCAIS
 * ========================================================================== */

export const recibosService = {
  async listar({ search, pagina, porPagina = 50 } = {}) {
    const qs = buildQuery({ search, busca: search, pagina, por_pagina: porPagina });
    const res = await apiRequest(`/recibos/index.php${qs}`, { method: 'GET' });
    const itens = extractList(res, ['recibos', 'items', 'registros', 'data']).map(normalizarReciboApi).filter(Boolean);
    return decifrarLista('recibo', itens);
  },

  async salvar(payload) {
    const recibo = payload?.recibo ? { ...payload.recibo } : { ...(payload || {}) };
    const safeVetor =
      recibo.assinaturaTipo === 'desenhada'
        ? sanitizeSvgSignaturePath(recibo.assinaturaCanvas || recibo.assinatura?.vetor || '')
        : '';

    let corpoCifrado = { ...recibo };
    let docPagadorHash = '';
    if (isCofreAtivo()) {
      corpoCifrado = await encodeEntidadeSensivel('recibo', recibo).catch(() => ({ ...recibo }));
      const docRaw = recibo.docPagador || recibo.clienteDoc;
      if (docRaw) docPagadorHash = await gerarHashBuscaCega(docRaw).catch(() => '');
    }

    const isUpdate = Boolean(recibo.id);
    const qs = isUpdate ? buildQuery({ id: recibo.id }) : '';
    const res = await apiRequest(`/recibos/index.php${qs}`, {
      method: isUpdate ? 'PUT' : 'POST',
      body: {
        ...corpoCifrado,
        docPagadorHash,
        assinaturaTipo: safeVetor ? 'desenhada' : 'nome',
        assinaturaVetor: safeVetor,
        registrarReceita: Boolean(payload?.registrarReceita ?? recibo.registrarReceita ?? true),
        servicoId: payload?.servicoId || recibo.servicoId || null,
      },
    });
    const root = unwrapPayload(res);
    const item = normalizarReciboApi(root.recibo ?? root.item ?? root);
    const decifrado = item ? await decifrarItem('recibo', item) : null;
    const receitaCriada = root.receita ? normalizarReceitaApi(root.receita) : null;
    return {
      recibo: { ...recibo, ...(decifrado || {}), id: decifrado?.id || recibo.id },
      receita: receitaCriada,
    };
  },

  async cancelar(id, { motivo = '', estornarReceita = true } = {}) {
    return apiRequest(`/recibos/index.php${buildQuery({ id })}`, {
      method: 'PUT',
      body: {
        id,
        acao: 'cancelar',
        situacao: 'cancelado',
        motivoCancelamento: motivo,
        estornarReceita: Boolean(estornarReceita),
      },
    });
  },

  async registrarEnvio(id, canal) {
    return apiRequest(`/recibos/index.php${buildQuery({ id })}`, {
      method: 'PUT',
      body: {
        id,
        acao: 'registrar_envio',
        canal,
      },
    });
  },

  async remover(id) {
    return apiRequest(`/recibos/index.php${buildQuery({ id })}`, { method: 'DELETE' });
  },
};

export const notasService = {
  async listar({ search, pagina, porPagina = 50 } = {}) {
    const qs = buildQuery({ search, busca: search, pagina, por_pagina: porPagina });
    const res = await apiRequest(`/notas/index.php${qs}`, { method: 'GET' });
    const itens = extractList(res, ['notas', 'items', 'registros', 'data']).map(normalizarNotaApi).filter(Boolean);
    return decifrarLista('nota', itens);
  },

  async salvar({ nota, registrarReceita = true, servicoId = null, origemRegistro = 'xml', file = null }) {
    const notaLimpa = { ...(nota || {}), origemRegistro: nota?.origemRegistro || origemRegistro };
    let payloadNota = { ...notaLimpa };
    let docTomadorHash = '';

    if (isCofreAtivo()) {
      payloadNota = await encodeEntidadeSensivel('nota', notaLimpa).catch(() => ({ ...notaLimpa }));
      if (notaLimpa.clienteDoc) {
        docTomadorHash = await gerarHashBuscaCega(notaLimpa.clienteDoc).catch(() => '');
      }
    }

    const res = await apiRequest('/notas/index.php', {
      method: 'POST',
      body: {
        ...payloadNota,
        docTomadorHash,
        registrarReceita: Boolean(registrarReceita),
        servicoId,
        comprovanteNome: file?.name || notaLimpa.comprovanteNome || null,
        comprovanteTamanho: file?.size || null,
      },
    });
    const root = unwrapPayload(res);
    const notaSalva = normalizarNotaApi(root.nota ?? root.item ?? root);
    const notaDecifrada = notaSalva ? await decifrarItem('nota', notaSalva) : null;
    const receitaCriada = root.receita ? normalizarReceitaApi(root.receita) : null;
    return {
      nota: { ...notaLimpa, ...(notaDecifrada || {}), id: notaDecifrada?.id || notaLimpa.id },
      receita: receitaCriada,
    };
  },

  async remover(id, { excluirReceita = false } = {}) {
    return apiRequest(`/notas/index.php${buildQuery({ id, excluir_receita: excluirReceita ? '1' : '0' })}`, {
      method: 'DELETE',
    });
  },
};

/* ============================================================================
 * 7. DAS, DECLARAÇÃO ANUAL (DASN) E PREÇO CERTO
 * ========================================================================== */

export const dasService = {
  async listar() {
    const res = await apiRequest('/das/index.php', { method: 'GET' });
    return normalizarDasPagamentosApi(res);
  },

  async marcarPago(competencia, info = {}) {
    const res = await apiRequest('/das/index.php', {
      method: 'POST',
      body: {
        competencia,
        dataPagamento: info.dataPagamento,
        valorPago: info.valorPago ?? null,
        comprovanteNome: info.comprovanteNome ?? info.comprovanteId ?? null,
        comprovanteTamanho: info.comprovanteTamanho ?? null,
      },
    });
    return unwrapPayload(res);
  },

  async desmarcarPago(competencia) {
    return apiRequest(`/das/index.php${buildQuery({ competencia })}`, { method: 'DELETE' });
  },
};

export const declaracoesService = {
  async listar() {
    const res = await apiRequest('/declaracoes/index.php', { method: 'GET' });
    return extractList(res, ['declaracoes', 'items', 'registros', 'data']).map(normalizarDeclaracaoApi).filter(Boolean);
  },

  async salvar(declaracao) {
    const res = await apiRequest('/declaracoes/index.php', {
      method: 'POST',
      body: declaracao,
    });
    const root = unwrapPayload(res);
    const item = normalizarDeclaracaoApi(root.declaracao ?? root.item ?? root);
    return { ...(declaracao || {}), ...(item || {}) };
  },
};

export const precosService = {
  async listar({ search, pagina, porPagina = 50 } = {}) {
    const qs = buildQuery({ search, busca: search, pagina, por_pagina: porPagina });
    const res = await apiRequest(`/precos/index.php${qs}`, { method: 'GET' });
    return extractList(res, ['precos', 'items', 'registros', 'data']).map(normalizarPrecoApi).filter(Boolean);
  },

  async salvar(preco) {
    const limpo = { ...(preco || {}) };
    const isUpdate = Boolean(limpo.id);
    const qs = isUpdate ? buildQuery({ id: limpo.id }) : '';
    const res = await apiRequest(`/precos/index.php${qs}`, {
      method: isUpdate ? 'PUT' : 'POST',
      body: limpo,
    });
    const root = unwrapPayload(res);
    const item = normalizarPrecoApi(root.preco ?? root.item ?? root);
    return { ...limpo, ...(item || {}), id: item?.id || limpo.id };
  },

  async remover(id) {
    return apiRequest(`/precos/index.php${buildQuery({ id })}`, { method: 'DELETE' });
  },
};

/* ============================================================================
 * 8. LEADS, MISSÕES E PREFERÊNCIAS
 * ========================================================================== */

export const leadsService = {
  async listar() {
    const res = await apiRequest('/leads/index.php', { method: 'GET' });
    const itens = extractList(res, ['leads', 'items', 'registros', 'data']).map(normalizarLeadApi).filter(Boolean);
    return decifrarLista('lead', itens);
  },

  async criar(lead) {
    const limpo = {
      nomeSolicitante: lead.nomeSolicitante || lead.nome || '',
      emailSolicitante: lead.emailSolicitante || lead.email || '',
      telefoneSolicitante: lead.telefoneSolicitante || lead.contato || '',
      mensagem: lead.mensagem || lead.motivo || '',
      contadorId: lead.contadorId || null,
      cidade: lead.cidade || '',
    };
    let payload = { ...limpo };
    if (isCofreAtivo()) {
      payload = await encodeEntidadeSensivel('lead', limpo).catch(() => ({ ...limpo }));
    }
    const res = await apiRequest('/leads/index.php', {
      method: 'POST',
      body: { ...payload, contadorId: limpo.contadorId, cidade: limpo.cidade },
    });
    const root = unwrapPayload(res);
    const item = normalizarLeadApi(root.lead ?? root.item ?? root);
    const decifrado = item ? await decifrarItem('lead', item) : null;
    return { ...lead, ...(decifrado || {}) };
  },
};

export const missoesService = {
  async obter() {
    const res = await apiRequest('/missoes/index.php', { method: 'GET' });
    return normalizarMissoesApi(res);
  },

  async salvar(payload) {
    const res = await apiRequest('/missoes/index.php', {
      method: 'PUT',
      body: payload,
    });
    return normalizarMissoesApi(res);
  },
};

export const preferenciasService = {
  async obter() {
    const [prefRes, missRes] = await Promise.all([
      apiRequest('/preferencias/index.php', { method: 'GET' }),
      apiRequest('/missoes/index.php', { method: 'GET' }).catch(() => null),
    ]);
    return normalizarPreferenciasApi(prefRes, missRes);
  },

  async salvar(payload) {
    const res = await apiRequest('/preferencias/index.php', {
      method: 'PUT',
      body: payload,
    });
    return normalizarPreferenciasApi(res);
  },
};
