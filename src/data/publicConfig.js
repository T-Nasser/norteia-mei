/**
 * Catálogos globais hidratados exclusivamente por `GET /public-config/index.php`.
 * Mantém referências vivas (mutação in-place) inicializadas vazias para impedir
 * duplicação ou fallback silencioso de dados hardcoded do banco no frontend.
 */

import { publicConfigService } from '@/services/api';
import { unwrapPayload, toBool, toNum, toStr, registerCatalogMaps } from '@/services/normalizers';

export const AVISOS_GLOBAIS = [];

export const fiscalConfig = {
  anoReferencia: 0,
  salarioMinimo: 0,
  aliquotaINSS: 0,
  adicionalISS: 0,
  adicionalICMS: 0,
  limiteAnual: 0,
  limiteMensalAbertura: 0,
  diaVencimentoDAS: 0,
  ajusteDiaNaoUtil: 'proximo',
  avisosDiasAntes: [],
  declaracao: { mesPrazo: 5, diaPrazo: 31, diasDestaqueInicio: 60 },
  zonas: { atencao: 0.8, limite: 1 },
  tamanhoMaxComprovanteMB: 5,
  textos: { obrigatoriedadeNFSe: '' },
  links: {
    pgmei: '',
    emissorNacional: '',
    passoAPassoMei: '',
    dasnSimei: '',
    parcelamento: '',
    regrasMei: '',
  },
};

export const ATIVIDADES = [];
export const CATEGORIAS_DESPESA = [];
export const ORIGENS = [];
export const FORMAS_PAGAMENTO_RECEITA = [];
export const CONTADORES = [];
export const PERGUNTAS = [];
export const GUIA_NFSE_CONTENT = {
  faixaRecibos: { titulo: '', texto: '', nota2027: '', ctaGuia: 'Ver o guia de NFS-e' },
  destaques: [],
  passoAPasso: [],
  linksOficiais: {
    emissorNacional: { label: '', url: '' },
    passoAPassoMei: { label: '', url: '' },
  },
  perguntasFrequentes: [],
  avisoRodape:
    'O Norteia MEI é uma ferramenta independente e não tem vínculo com o governo. As regras e os endereços oficiais podem mudar; confira sempre nos canais oficiais.',
};
export const MISSIONS_CATALOG = [];
export const PASSOS_MISSOES = [];
export const CHECKLIST_ITENS = [];
export const PROFISSOES_PRECO_CERTO = [];
export const EXEMPLOS_PRECO_CERTO = {};
export const MOTIVOS_MIGRACAO_ME = [];
export const CHECKLIST_PASSOS_ME = [];
export const CHECKLIST_FASES_ME = [];

function replaceArray(target, nextItems) {
  if (!Array.isArray(target) || !Array.isArray(nextItems)) return;
  target.splice(0, target.length, ...nextItems);
}

function hydrateAvisosGlobais(rawList) {
  if (!Array.isArray(rawList)) {
    replaceArray(AVISOS_GLOBAIS, []);
    return;
  }
  const mapped = rawList.map((a) => ({
    id: a.id ?? a.ID_AVISO_GLOBAL_SISTEMA ?? null,
    chave: toStr(a.chave ?? a.CHAVE),
    valor: toStr(a.valorTexto ?? a.VALOR_TEXTO ?? a.valor),
    ativo: toBool(a.ativo ?? a.ATIVO, true),
  }));
  replaceArray(AVISOS_GLOBAIS, mapped);
}

function hydrateFiscalConfig(raw) {
  if (!raw || typeof raw !== 'object') return;
  const avisosRaw = raw.avisosDiasAntes ?? raw.AVISOS_DIAS_ANTES;
  const avisosDiasAntes = Array.isArray(avisosRaw)
    ? avisosRaw.map((n) => toNum(n, 0)).filter(Boolean)
    : typeof avisosRaw === 'string' && avisosRaw.trim()
    ? avisosRaw.split(',').map((s) => toNum(s.trim(), 0)).filter(Boolean)
    : [];

  fiscalConfig.anoReferencia = toNum(raw.anoReferencia ?? raw.ANO_REFERENCIA, 0);
  fiscalConfig.salarioMinimo = toNum(raw.salarioMinimo ?? raw.SALARIO_MINIMO, 0);
  fiscalConfig.aliquotaINSS = toNum(raw.aliquotaINSS ?? raw.ALIQUOTA_INSS, 0);
  fiscalConfig.adicionalISS = toNum(raw.adicionalISS ?? raw.ADICIONAL_ISS, 0);
  fiscalConfig.adicionalICMS = toNum(raw.adicionalICMS ?? raw.ADICIONAL_ICMS, 0);
  fiscalConfig.limiteAnual = toNum(raw.limiteAnual ?? raw.LIMITE_ANUAL, 0);
  fiscalConfig.limiteMensalAbertura = toNum(
    raw.limiteMensalAbertura ?? raw.LIMITE_MENSAL_ABERTURA,
    0,
  );
  fiscalConfig.diaVencimentoDAS = toNum(raw.diaVencimentoDAS ?? raw.DIA_VENCIMENTO_DAS, 0);
  fiscalConfig.ajusteDiaNaoUtil = toStr(
    raw.ajusteDiaNaoUtil ?? raw.AJUSTE_DIA_NAO_UTIL ?? 'proximo',
  ).toLowerCase();
  fiscalConfig.avisosDiasAntes = avisosDiasAntes;
  fiscalConfig.tamanhoMaxComprovanteMB = toNum(
    raw.tamanhoMaxComprovanteMB ?? raw.TAMANHO_MAX_COMPROVANTE_MB,
    5,
  );

  fiscalConfig.declaracao = {
    mesPrazo: toNum(raw.declaracao?.mesPrazo ?? raw.MES_PRAZO_DECLARACAO, 5),
    diaPrazo: toNum(raw.declaracao?.diaPrazo ?? raw.DIA_PRAZO_DECLARACAO, 31),
    diasDestaqueInicio: toNum(
      raw.declaracao?.diasDestaqueInicio ?? raw.DIAS_DESTAQUE_DECLARACAO,
      60,
    ),
  };

  fiscalConfig.zonas = {
    atencao: toNum(raw.zonas?.atencao ?? raw.ZONA_ATENCAO, 0.8),
    limite: toNum(raw.zonas?.limite ?? raw.ZONA_LIMITE, 1),
  };

  const obrigatoriedade = raw.textos?.obrigatoriedadeNFSe ?? raw.TEXTO_OBRIGATORIEDADE_NFSE ?? '';
  fiscalConfig.textos = { obrigatoriedadeNFSe: toStr(obrigatoriedade) };

  const links = raw.links || {};
  fiscalConfig.links = {
    pgmei: toStr(links.pgmei ?? raw.LINK_PGMEI),
    emissorNacional: toStr(links.emissorNacional ?? raw.LINK_EMISSOR_NACIONAL),
    passoAPassoMei: toStr(links.passoAPassoMei ?? raw.LINK_PASSO_A_PASSO_MEI),
    dasnSimei: toStr(links.dasnSimei ?? raw.LINK_DASN_SIMEI),
    parcelamento: toStr(links.parcelamento ?? raw.LINK_PARCELAMENTO),
    regrasMei: toStr(links.regrasMei ?? raw.LINK_REGRAS_MEI),
  };
}

function hydrateCnaes(rawList) {
  if (!Array.isArray(rawList)) return;
  const mapped = rawList.map((c) => ({
    id: toStr(c.id ?? c.codigo ?? c.CODIGO),
    cnae: toStr(c.cnae ?? c.cnaeFormatado ?? c.CNAE_FORMATADO),
    label: toStr(c.label ?? c.rotuloCompleto ?? c.ROTULO_COMPLETO),
    nome: toStr(c.nome ?? c.NOME),
    regime: toStr(c.regime ?? c.REGIME ?? 'servicos').toLowerCase(),
    categoria: toStr(c.categoria ?? c.CATEGORIA ?? 'Serviços Gerais'),
  }));
  replaceArray(ATIVIDADES, mapped);
}

function hydrateCategorias(rawList) {
  if (!Array.isArray(rawList)) return;
  const categoriasById = {};
  const mapped = rawList
    .map((item) => {
      if (typeof item === 'string') return item;
      const nome = toStr(item.nome ?? item.NOME);
      const idNum = item.id ?? item.ID_CATEGORIA_DESPESA;
      if (idNum !== undefined && idNum !== null && nome) {
        categoriasById[String(idNum)] = nome;
      }
      return nome;
    })
    .filter(Boolean);
  registerCatalogMaps({ categoriasById });
  replaceArray(CATEGORIAS_DESPESA, mapped);
}

function hydrateOrigens(rawList) {
  if (!Array.isArray(rawList)) return;
  const origensById = {};
  const mapped = rawList.map((o) => {
    const codigo = toStr(o.codigo ?? o.CODIGO ?? o.id ?? 'nao_sei').toLowerCase();
    const idNum = o.ID_ORIGEM_CONTA ?? o.idOrigemConta ?? o.id;
    if (idNum !== undefined && idNum !== null) {
      origensById[String(idNum)] = codigo;
    }
    return {
      id: codigo,
      label: toStr(o.label ?? o.rotulo ?? o.ROTULO),
    };
  });
  registerCatalogMaps({ origensById });
  replaceArray(ORIGENS, mapped);
}

function hydrateFormasPagamento(rawList) {
  if (!Array.isArray(rawList)) return;
  const formasById = {};
  const mapped = rawList.map((f) => {
    const code = toStr(f.codigo ?? f.CODIGO ?? f.id ?? 'PIX').toUpperCase();
    const id =
      code === 'DINHEIRO' ? 'Dinheiro' : code === 'CREDITO' ? 'Crédito' : code === 'DEBITO' ? 'Débito' : 'PIX';
    const idNum = f.ID_FORMA_PAGAMENTO ?? f.idFormaPagamento ?? f.id;
    if (idNum !== undefined && idNum !== null) {
      formasById[String(idNum)] = id;
    }
    return {
      id,
      label: toStr(f.label ?? f.rotulo ?? f.ROTULO ?? id),
    };
  });
  registerCatalogMaps({ formasById });
  replaceArray(FORMAS_PAGAMENTO_RECEITA, mapped);
}

function hydrateContadores(rawList) {
  if (!Array.isArray(rawList)) return;
  const mapped = rawList.map((k) => {
    const espsRaw = k.especialidades ?? k.ESPECIALIDADES;
    const especialidades = Array.isArray(espsRaw)
      ? espsRaw.map((e) => (typeof e === 'object' ? toStr(e.nome ?? e.NOME) : toStr(e))).filter(Boolean)
      : [];
    return {
      id: toStr(k.codigo ?? k.CODIGO ?? k.id ?? k.ID_CONTADOR),
      nome: toStr(k.nome ?? k.NOME),
      crc: toStr(k.crc ?? k.CRC),
      cidade: toStr(k.cidade ?? k.CIDADE),
      online: toBool(k.online ?? k.atendimentoOnline ?? k.ATENDIMENTO_ONLINE, true),
      especialidades,
      whatsapp: toStr(k.whatsapp ?? k.WHATSAPP),
      patrocinado: toBool(k.patrocinado ?? k.PATROCINADO, false),
    };
  });
  replaceArray(CONTADORES, mapped);
}

function hydrateMissoes(rawList) {
  const missoesById = {};
  if (!Array.isArray(rawList)) return missoesById;
  const mapped = rawList.map((m) => {
    const codigo = toStr(m.codigo ?? m.CODIGO ?? m.id);
    const idNum = m.ID_MISSAO ?? m.idMissao;
    if (idNum !== undefined && idNum !== null && codigo) {
      missoesById[String(idNum)] = codigo;
    }
    return {
      id: codigo,
      ordem: toNum(m.ordem ?? m.ORDEM, 1),
      titulo: toStr(m.titulo ?? m.TITULO),
      categoria: toStr(m.categoria ?? m.CATEGORIA),
      tempo: toStr(m.tempo ?? m.tempoEstimado ?? m.TEMPO_ESTIMADO),
      resumo: toStr(m.resumo ?? m.RESUMO),
      rotaInicial: toStr(m.rotaInicial ?? m.rota_inicial ?? m.ROTA_INICIAL),
      iconName: toStr(m.iconName ?? m.icone ?? m.ICONE ?? 'Sparkles'),
      totalPassos: toNum(m.totalPassos ?? m.total_passos ?? m.TOTAL_PASSOS, 4),
    };
  });
  replaceArray(MISSIONS_CATALOG, mapped);
  return missoesById;
}

function hydratePerguntas(rawList, missoesById = {}) {
  if (!Array.isArray(rawList)) return;
  const mapped = rawList.map((p) => {
    const rawMissao = p.missaoId ?? p.missaoCodigo ?? p.ID_MISSAO ?? p.idMissao;
    const resolvedMissao =
      rawMissao !== undefined && rawMissao !== null
        ? missoesById[String(rawMissao)] ?? toStr(rawMissao)
        : null;
    return {
      id: toStr(p.codigo ?? p.CODIGO ?? p.id),
      pergunta: toStr(p.pergunta ?? p.PERGUNTA),
      palavras: toStr(p.palavras ?? p.palavrasChave ?? p.PALAVRAS_CHAVE),
      resposta: toStr(p.resposta ?? p.RESPOSTA),
      acao: {
        label: toStr(p.acao?.label ?? p.acaoRotulo ?? p.ACAO_ROTULO),
        to: toStr(p.acao?.to ?? p.acaoRota ?? p.ACAO_ROTA),
      },
      missaoId: resolvedMissao,
      provisorio: toBool(p.provisorio ?? p.PROVISORIO, false),
    };
  });
  replaceArray(PERGUNTAS, mapped);
}

function hydrateGuiaNfse(raw) {
  if (!raw) return;
  if (Array.isArray(raw)) {
    const destaques = [];
    const passoAPasso = [];
    const perguntasFrequentes = [];
    let numeroPasso = 1;

    for (const item of raw) {
      const secao = toStr(item.secao ?? item.SECAO).toUpperCase();
      const codigo = toStr(item.codigo ?? item.CODIGO);
      if (secao === 'FAIXA') {
        GUIA_NFSE_CONTENT.faixaRecibos = {
          ...GUIA_NFSE_CONTENT.faixaRecibos,
          titulo: toStr(item.titulo ?? item.TITULO),
          texto: toStr(item.conteudo ?? item.CONTEUDO),
          nota2027: toStr(item.textoComplementar ?? item.TEXTO_COMPLEMENTAR),
        };
      } else if (secao === 'DESTAQUE') {
        destaques.push({
          id: codigo,
          titulo: toStr(item.titulo ?? item.TITULO),
          texto: toStr(item.conteudo ?? item.CONTEUDO),
          provisorio: toBool(item.provisorio ?? item.PROVISORIO, false),
        });
      } else if (secao === 'PASSO') {
        passoAPasso.push({
          numero: numeroPasso++,
          icone: toStr(item.icone ?? item.ICONE ?? 'file-check'),
          titulo: toStr(item.titulo ?? item.TITULO),
          descricao: toStr(item.conteudo ?? item.CONTEUDO),
        });
      } else if (secao === 'LINK') {
        const key = codigo.includes('passo') ? 'passoAPassoMei' : 'emissorNacional';
        GUIA_NFSE_CONTENT.linksOficiais[key] = {
          label: toStr(item.titulo ?? item.TITULO),
          url: toStr(item.urlDestino ?? item.URL_DESTINO),
        };
      } else if (secao === 'FAQ') {
        perguntasFrequentes.push({
          id: codigo,
          pergunta: toStr(item.titulo ?? item.TITULO),
          resposta: toStr(item.conteudo ?? item.CONTEUDO),
        });
      }
    }

    GUIA_NFSE_CONTENT.destaques = destaques;
    GUIA_NFSE_CONTENT.passoAPasso = passoAPasso;
    GUIA_NFSE_CONTENT.perguntasFrequentes = perguntasFrequentes;
    return;
  }

  if (typeof raw === 'object') {
    Object.assign(GUIA_NFSE_CONTENT, raw);
  }
}

function hydrateChecklistItens(rawList) {
  if (!Array.isArray(rawList)) return;
  const mapped = rawList.map((i) => ({
    id: toStr(i.codigo ?? i.CODIGO ?? i.id),
    label: toStr(i.rotulo ?? i.ROTULO ?? i.label),
  }));
  replaceArray(CHECKLIST_ITENS, mapped);
}

function hydrateProfissoesPrecoCerto(rawList) {
  if (!Array.isArray(rawList)) return {};
  const profissoesById = {};
  const mapped = rawList.map((p) => {
    const codigo = toStr(p.codigo ?? p.CODIGO ?? p.id);
    const idNum = p.ID_PROFISSAO_PRECO_CERTO ?? p.idProfissaoPrecoCerto ?? p.id;
    if (idNum !== undefined && idNum !== null && codigo) {
      profissoesById[String(idNum)] = codigo;
    }
    const listaObj = p.materiaisSugeridos ?? p.materiais ?? p.MATERIAIS_SUGERIDOS_LISTA;
    const strLista = p.MATERIAIS_SUGERIDOS ?? p.materiaisSugeridosTexto;
    const materiaisSugeridos = Array.isArray(listaObj)
      ? listaObj.map((m) => (typeof m === 'object' ? toStr(m.nome ?? m.NOME) : toStr(m))).filter(Boolean)
      : typeof strLista === 'string' && strLista.trim()
      ? strLista.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    return {
      id: codigo,
      label: toStr(p.label ?? p.rotulo ?? p.ROTULO),
      dica: toStr(p.dica ?? p.DICA),
      materiaisSugeridos,
    };
  });
  registerCatalogMaps({ profissoesById });
  replaceArray(PROFISSOES_PRECO_CERTO, mapped);
  return profissoesById;
}

function hydrateExemplosPrecoCerto(rawList, profissoesById = {}) {
  for (const k of Object.keys(EXEMPLOS_PRECO_CERTO)) {
    delete EXEMPLOS_PRECO_CERTO[k];
  }
  if (!Array.isArray(rawList)) return;
  for (const item of rawList) {
    const letra = toStr(item.chaveLetra ?? item.CHAVE_LETRA ?? item.chave).toUpperCase();
    if (!letra) continue;
    const mercado = Array.isArray(item.precosMercado)
      ? item.precosMercado
      : typeof (item.precosMercado ?? item.PRECOS_MERCADO) === 'string'
      ? String(item.precosMercado ?? item.PRECOS_MERCADO).split('|')
      : ['0', '0', '0'];
    const matsRaw = item.itensMaterial ?? item.materiais ?? item.MATERIAIS;
    const profIdNum = item.idProfissaoPrecoCerto ?? item.ID_PROFISSAO_PRECO_CERTO;
    EXEMPLOS_PRECO_CERTO[letra] = {
      id: toStr(item.codigo ?? item.CODIGO ?? item.id),
      nome: toStr(item.nome ?? item.NOME),
      tipo: toStr(item.tipo ?? item.TIPO ?? 'produto').toLowerCase() === 'servico' ? 'servico' : 'produto',
      profissao: toStr(
        item.profissao ?? item.profissaoCodigo ?? item.PROFISSAO_CODIGO ?? profissoesById[String(profIdNum ?? '')] ?? 'outra',
      ),
      semMaterial: toBool(item.semMaterial ?? item.SEM_MATERIAL, false),
      itensMaterial: Array.isArray(matsRaw)
        ? matsRaw.map((m, idx) => ({
            id: toStr(m.id ?? m.ID_MATERIAL_EXEMPLO_PRECO_CERTO ?? `m${idx + 1}`),
            nome: toStr(m.nome ?? m.NOME),
            valor: toNum(m.valor ?? m.VALOR, 0),
          }))
        : [],
      rendimento: toNum(item.rendimento ?? item.RENDIMENTO, 1),
      horas: toNum(item.horas ?? item.HORAS, 0),
      minutos: toNum(item.minutos ?? item.MINUTOS, 0),
      valorHora: toNum(item.valorHora ?? item.VALOR_HORA, 0),
      ajusteEsforco: toNum(item.ajusteEsforco ?? item.AJUSTE_ESFORCO, 0),
      esforcoOpcao: toStr(item.esforcoOpcao ?? item.ESFORCO_OPCAO ?? 'normal').toLowerCase(),
      taxas: toNum(item.taxas ?? item.TAXAS, 0),
      taxaFixa: toNum(item.taxaFixa ?? item.TAXA_FIXA, 0),
      lucro: toNum(item.lucro ?? item.LUCRO, 20),
      precoCobradoHoje: '',
      precosMercado: [toStr(mercado[0] ?? ''), toStr(mercado[1] ?? ''), toStr(mercado[2] ?? '')],
    };
  }
}

function hydratePassosMissoes(rawList, missoesById = {}) {
  if (!Array.isArray(rawList)) {
    replaceArray(PASSOS_MISSOES, []);
    return;
  }
  const mapped = rawList
    .map((p) => {
      const idMissao = toNum(p.ID_MISSAO ?? p.idMissao, 0);
      const missaoId = toStr(
        p.MISSAO_CODIGO ??
          p.CODIGO_MISSAO ??
          p.missaoCodigo ??
          p.missaoId ??
          missoesById[String(idMissao)] ??
          p.CODIGO ??
          '',
      ).trim();
      const rawFallback =
        p.ELEMENTO_FALLBACK ??
        p.FALLBACK_ELEMENTO ??
        p.SELETOR_FALLBACK ??
        p.FALLBACK_SELETOR ??
        p.fallbackElement ??
        null;
      const rawAlt = p.DESCRICAO_ALTERNATIVA ?? p.descricaoAlternativa ?? null;
      return {
        id: p.ID_PASSO_MISSAO ?? p.idPassoMissao ?? p.id ?? null,
        idMissao,
        missaoId,
        ordem: toNum(p.ORDEM ?? p.ordem, 1),
        route: toStr(p.ROTA ?? p.ROTA_DESTINO ?? p.ROTA_PASSO ?? p.route ?? ''),
        element: toStr(p.ELEMENTO ?? p.SELETOR_ELEMENTO ?? p.SELETOR ?? p.SELETOR_CSS ?? p.element ?? ''),
        fallbackElement: rawFallback && toStr(rawFallback).trim() ? toStr(rawFallback).trim() : null,
        side: toStr(p.LADO ?? p.POSICAO ?? p.SIDE ?? p.side ?? 'bottom').toLowerCase(),
        align: toStr(p.ALINHAMENTO ?? p.ALIGN ?? p.align ?? 'center').toLowerCase(),
        title: toStr(p.TITULO ?? p.title ?? ''),
        descricao: toStr(p.DESCRICAO ?? p.description ?? ''),
        descricaoAlternativa: rawAlt && toStr(rawAlt).trim() ? toStr(rawAlt) : null,
        condicaoTexto: toStr(p.CONDICAO_TEXTO ?? p.condicaoTexto ?? '').trim(),
        acaoBeforeEnter: p.ACAO_BEFORE_ENTER ?? p.acaoBeforeEnter ?? null,
      };
    })
    .filter((p) => Boolean(p.missaoId))
    .sort((a, b) => a.idMissao - b.idMissao || a.ordem - b.ordem);
  replaceArray(PASSOS_MISSOES, mapped);
}

function hydrateTransicaoMe(motivosRaw, passosRaw) {
  if (Array.isArray(motivosRaw)) {
    replaceArray(
      MOTIVOS_MIGRACAO_ME,
      motivosRaw.map((m) => ({
        id: toStr(m.codigo ?? m.CODIGO ?? m.id),
        titulo: toStr(m.titulo ?? m.TITULO),
        descricao: toStr(m.descricao ?? m.DESCRICAO),
      })),
    );
  }
  if (Array.isArray(passosRaw)) {
    const passos = passosRaw.map((p) => ({
      id: toStr(p.codigo ?? p.CODIGO ?? p.id),
      fase: toStr(p.fase ?? p.FASE ?? 'preparacao').toLowerCase(),
      titulo: toStr(p.titulo ?? p.TITULO),
      descricao: toStr(p.descricao ?? p.DESCRICAO),
    }));
    replaceArray(CHECKLIST_PASSOS_ME, passos);
    const fases = [
      { id: 'preparacao', titulo: '1. Preparação' },
      { id: 'formalizacao', titulo: '2. Formalização' },
    ].map((fase) => ({
      ...fase,
      itens: passos
        .map((passo, index) => ({ ...passo, numero: index + 1 }))
        .filter((passo) => passo.fase === fase.id),
    }));
    replaceArray(CHECKLIST_FASES_ME, fases);
  }
}

export async function carregarPublicConfig() {
  const res = await publicConfigService.obter();
  const root = unwrapPayload(res);

  const fiscalRaw =
    root.parametrosFiscais ?? root.parametros_fiscais ?? root.fiscalConfig ?? root.PARAMETROS_FISCAIS;
  const cnaesRaw = root.cnaes ?? root.CNAES;

  if (!fiscalRaw || !Array.isArray(cnaesRaw) || !cnaesRaw.length) {
    throw new Error('Não foi possível carregar os catálogos iniciais do servidor.');
  }

  hydrateAvisosGlobais(root.avisosGlobais ?? root.avisos_globais ?? root.AVISOS_GLOBAIS_SISTEMA);
  hydrateFiscalConfig(fiscalRaw);
  hydrateCnaes(cnaesRaw);
  hydrateCategorias(root.categoriasDespesa ?? root.categorias_despesa ?? root.CATEGORIAS_DESPESA);
  hydrateOrigens(root.origensConta ?? root.origens_conta ?? root.ORIGENS_CONTA);
  hydrateFormasPagamento(root.formasPagamento ?? root.formas_pagamento ?? root.FORMAS_PAGAMENTO);
  hydrateContadores(root.contadores ?? root.CONTADORES);

  const missoesById = hydrateMissoes(root.missoes ?? root.MISSOES);
  hydratePassosMissoes(
    root.passosMissoes ?? root.passos_missoes ?? root.PASSOS_MISSOES,
    missoesById,
  );
  hydratePerguntas(
    root.perguntasAssistente ?? root.perguntas_assistente ?? root.PERGUNTAS_ASSISTENTE,
    missoesById,
  );

  hydrateGuiaNfse(root.guiaNfse ?? root.conteudosGuiaNfse ?? root.conteudos_guia_nfse ?? root.CONTEUDOS_GUIA_NFSE);
  hydrateChecklistItens(
    root.itensChecklistMensal ?? root.itens_checklist_mensal ?? root.ITENS_CHECKLIST_MENSAL,
  );

  const profissoesById = hydrateProfissoesPrecoCerto(
    root.profissoesPrecoCerto ?? root.profissoes_preco_certo ?? root.PROFISSOES_PRECO_CERTO,
  );
  hydrateExemplosPrecoCerto(
    root.exemplosPrecoCerto ?? root.exemplos_preco_certo ?? root.EXEMPLOS_PRECO_CERTO,
    profissoesById,
  );
  hydrateTransicaoMe(
    root.motivosTransicaoMe ?? root.motivos_transicao_me ?? root.MOTIVOS_TRANSICAO_ME,
    root.passosTransicaoMe ?? root.passos_transicao_me ?? root.PASSOS_TRANSICAO_ME,
  );

  return {
    carregadoDaApi: true,
    avisosGlobais: AVISOS_GLOBAIS,
    checklistMensalItens: CHECKLIST_ITENS,
  };
}
