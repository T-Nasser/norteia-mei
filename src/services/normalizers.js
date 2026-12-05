/**
 * Normalizadores de resposta da API PHP/MariaDB para o formato interno do front-end React.
 * Aceita chaves em camelCase, snake_case ou CAPSLOCK do MariaDB.
 */

export function toBool(val, fallback = false) {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const norm = val.trim().toLowerCase();
    if (['1', 'true', 'sim', 'exemplo', 's', 'yes'].includes(norm)) return true;
    if (['0', 'false', 'nao', 'não', 'real', 'n', 'no', ''].includes(norm)) return false;
  }
  return Boolean(val);
}

export function toNum(val, fallback = 0) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function toStr(val, fallback = '') {
  if (val === undefined || val === null) return fallback;
  return String(val);
}

export function toDateStr(...candidates) {
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (trimmed !== '') return trimmed.slice(0, 10);
    }
  }
  return '';
}

export function unwrapPayload(payload) {
  if (!payload || typeof payload !== 'object') return {};
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    const { data, ...rest } = payload;
    return { ...rest, ...data };
  }
  return payload;
}

export function extractList(payload, keys = ['items', 'registros', 'lista', 'data', 'rows']) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
    if (payload.data && typeof payload.data === 'object' && Array.isArray(payload.data[key])) {
      return payload.data[key];
    }
  }
  return [];
}

const catalogMaps = {
  categoriasById: {},
  origensById: {},
  formasById: {},
  profissoesById: {},
};

export function registerCatalogMaps(partial = {}) {
  if (!partial || typeof partial !== 'object') return;
  for (const key of ['categoriasById', 'origensById', 'formasById', 'profissoesById']) {
    if (partial[key] && typeof partial[key] === 'object') {
      catalogMaps[key] = { ...catalogMaps[key], ...partial[key] };
    }
  }
}

function normOrigem(raw) {
  const mapped = raw !== undefined && raw !== null ? catalogMaps.origensById[String(raw)] : null;
  const s = String(mapped ?? raw ?? 'nao_sei').trim().toLowerCase();
  if (s === 'cnpj' || s === '1') return 'cnpj';
  if (s === 'pessoal' || s === '2') return 'pessoal';
  return 'nao_sei';
}

function normFormaPagamentoReceita(raw) {
  const rawStr = raw !== undefined && raw !== null ? String(raw).trim() : '';
  const mapped = rawStr ? catalogMaps.formasById[rawStr] : null;
  if (mapped && ['PIX', 'Dinheiro', 'Crédito', 'Débito'].includes(mapped)) return mapped;
  const s = String(mapped ?? raw ?? 'PIX').trim().toUpperCase();
  if (s === 'DINHEIRO' || s === '2') return 'Dinheiro';
  if (s === 'CREDITO' || s === 'CRÉDITO' || s === '3') return 'Crédito';
  if (s === 'DEBITO' || s === 'DÉBITO' || s === '4') return 'Débito';
  return 'PIX';
}

export function formaPagamentoParaApi(raw) {
  const s = String(raw || 'PIX')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  if (['PIX', 'DINHEIRO', 'CREDITO', 'DEBITO'].includes(s)) return s;
  return 'PIX';
}

function normSituacaoReceita(raw) {
  const s = String(raw || 'recebida').trim().toLowerCase();
  if (s === 'a_receber' || s === 'pendente') return 'a_receber';
  return 'recebida';
}

function normSituacaoDespesa(raw) {
  const s = String(raw || 'paga').trim().toLowerCase();
  if (s === 'a_pagar' || s === 'pendente') return 'a_pagar';
  return 'paga';
}

function normSituacaoServico(raw) {
  const s = String(raw || 'andamento').trim().toLowerCase();
  if (['orcamento', 'aguardando', 'andamento', 'nota_pendente', 'concluido'].includes(s)) return s;
  return 'andamento';
}

export function normalizarEmpresaApi(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const secRaw =
    raw.atividadesSecundarias ??
    raw.atividades_secundarias ??
    raw.ATIVIDADES_SECUNDARIAS ??
    raw.cnaesSecundarios ??
    raw.cnaes_secundarios;
  const atividadesSecundarias = Array.isArray(secRaw)
    ? secRaw.map((item) => (typeof item === 'object' ? item.codigo ?? item.CODIGO ?? item.id : String(item))).filter(Boolean)
    : [];

  const empresa = {
    id: raw.id ?? raw.ID_EMPRESA ?? null,
    cnpj: raw.cnpj ?? raw.CNPJ ?? '',
    razaoSocial: raw.razaoSocial ?? raw.razao_social ?? raw.RAZAO_SOCIAL ?? '',
    nomeFantasia: raw.nomeFantasia ?? raw.nome_fantasia ?? raw.NOME_FANTASIA ?? '',
    atividade:
      raw.atividade ??
      raw.ATIVIDADE ??
      raw.atividadeCodigo ??
      raw.ATIVIDADE_CODIGO ??
      raw.cnaePrincipal ??
      raw.cnae_codigo ??
      raw.CNAE_CODIGO ??
      raw.CODIGO ??
      'servicos',
    atividadesSecundarias,
    dataAbertura: toStr(raw.dataAbertura ?? raw.data_abertura ?? raw.DATA_ABERTURA ?? '').slice(0, 10),
    inicioAcompanhamento: toStr(
      raw.inicioAcompanhamento ?? raw.inicio_acompanhamento ?? raw.INICIO_ACOMPANHAMENTO ?? '',
    ).slice(0, 7),
    nome:
      raw.nome ??
      raw.nomeExibicao ??
      raw.NOME_EXIBICAO ??
      raw.nomeContato ??
      raw.nome_contato ??
      raw.NOME_CONTATO ??
      '',
    email: raw.email ?? raw.emailContato ?? raw.email_contato ?? raw.EMAIL_CONTATO ?? '',
    cidade: raw.cidade ?? raw.CIDADE ?? '',
    receitaForaNorteia: toNum(
      raw.receitaForaNorteia ?? raw.receita_fora_norteia ?? raw.RECEITA_FORA_NORTEIA,
      0,
    ),
  };

  if (!empresa.inicioAcompanhamento && empresa.dataAbertura) {
    empresa.inicioAcompanhamento = empresa.dataAbertura.slice(0, 7);
  }

  const temAlgumCampo =
    empresa.cnpj || empresa.razaoSocial || empresa.nomeFantasia || empresa.dataAbertura || empresa.nome;
  return temAlgumCampo ? empresa : null;
}

export function normalizarSessaoApi(payload, fallback = {}) {
  const root = unwrapPayload(payload);
  const userObj = root.sessao || root.usuario || root.user || root;
  const empresaRaw =
    root.empresa || root.EMPRESA || userObj?.empresa || userObj?.EMPRESA || fallback.empresa || null;
  const empresa = normalizarEmpresaApi(empresaRaw);

  const email = String(
    userObj?.email ?? userObj?.EMAIL ?? root.email ?? root.EMAIL ?? fallback.email ?? '',
  ).trim();
  const nome = String(
    userObj?.nome ?? userObj?.NOME ?? root.nome ?? root.NOME ?? empresa?.nome ?? fallback.nome ?? '',
  ).trim();
  const id = userObj?.id ?? userObj?.ID_USUARIO ?? root.id ?? root.ID_USUARIO ?? fallback.id ?? null;

  const explicitlyLoggedOut = root.authenticated === false || root.logado === false || userObj?.logado === false;
  const logado = explicitlyLoggedOut
    ? false
    : Boolean(email || id !== null || root.authenticated === true || root.logado === true || fallback.logado);

  const rawOnboarding =
    userObj?.onboardingConcluido ??
    userObj?.onboarding_concluido ??
    userObj?.ONBOARDING_CONCLUIDO ??
    root.onboardingConcluido ??
    root.onboarding_concluido ??
    root.ONBOARDING_CONCLUIDO ??
    fallback.onboardingConcluido;

  const escolhaStr = String(
    userObj?.escolhaInicial ??
      userObj?.escolha_inicial ??
      userObj?.ESCOLHA_INICIAL ??
      root.escolhaInicial ??
      root.escolha_inicial ??
      '',
  )
    .trim()
    .toLowerCase();

  const temDadosExemplo =
    escolhaStr === 'exemplo' ||
    toBool(
      userObj?.temDadosExemplo ??
        userObj?.usarDadosExemplo ??
        userObj?.ESCOLHA_INICIAL_EXEMPLO ??
        root.temDadosExemplo ??
        root.usarDadosExemplo ??
        root.ESCOLHA_INICIAL_EXEMPLO ??
        fallback.temDadosExemplo,
      false,
    );

  const kdfSalt =
    userObj?.kdfSalt ?? userObj?.kdf_salt ?? userObj?.KDF_SALT ?? root.kdfSalt ?? root.KDF_SALT ?? null;
  const chaveDadosCifrada =
    userObj?.chaveDadosCifrada ??
    userObj?.chave_dados_cifrada ??
    userObj?.CHAVE_DADOS_CIFRADA ??
    root.chaveDadosCifrada ??
    root.CHAVE_DADOS_CIFRADA ??
    null;

  return {
    logado,
    id,
    email,
    nome,
    onboardingConcluido: toBool(rawOnboarding, Boolean(empresa)),
    modo: 'real',
    temDadosExemplo,
    empresa,
    kdfSalt,
    chaveDadosCifrada,
  };
}

export function normalizarClienteApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const tipoRaw = String(raw.tipo ?? raw.TIPO ?? 'pessoa').trim().toLowerCase();
  return {
    id: toStr(raw.id ?? raw.ID_CLIENTE ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    codigoExterno: toStr(raw.codigoExterno ?? raw.CODIGO_EXTERNO ?? ''),
    nome: toStr(raw.nome ?? raw.NOME ?? ''),
    tipo: tipoRaw === 'empresa' ? 'empresa' : 'pessoa',
    doc: toStr(raw.doc ?? raw.DOC ?? ''),
    email: toStr(raw.email ?? raw.EMAIL ?? ''),
    telefone: toStr(raw.telefone ?? raw.TELEFONE ?? ''),
    cidade: toStr(raw.cidade ?? raw.CIDADE ?? ''),
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarServicoApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: toStr(raw.id ?? raw.ID_SERVICO ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    codigoExterno: toStr(raw.codigoExterno ?? raw.CODIGO_EXTERNO ?? ''),
    titulo: toStr(raw.titulo ?? raw.TITULO ?? ''),
    clienteId: raw.clienteId ?? raw.idCliente ?? raw.ID_CLIENTE ? toStr(raw.clienteId ?? raw.idCliente ?? raw.ID_CLIENTE) : null,
    valor: toNum(raw.valor ?? raw.VALOR, 0),
    prazo: toStr(raw.prazo ?? raw.PRAZO ?? '').slice(0, 10),
    situacao: normSituacaoServico(raw.situacao ?? raw.SITUACAO),
    dataConclusao: raw.dataConclusao ?? raw.data_conclusao ?? raw.DATA_CONCLUSAO
      ? toStr(raw.dataConclusao ?? raw.data_conclusao ?? raw.DATA_CONCLUSAO).slice(0, 10)
      : null,
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarReceitaApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cli = raw.clienteId ?? raw.idCliente ?? raw.ID_CLIENTE;
  const nota =
    raw.notaId ?? raw.idNotaFiscal ?? raw.ID_NOTA_FISCAL ?? raw.NOTAS_FISCAIS_IDS?.[0] ?? raw.notasFiscaisIds?.[0];
  const rec = raw.reciboId ?? raw.idRecibo ?? raw.ID_RECIBO ?? raw.RECIBOS_IDS?.[0] ?? raw.recibosIds?.[0];
  return {
    id: toStr(raw.id ?? raw.ID_RECEITA ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    codigoExterno: toStr(raw.codigoExterno ?? raw.CODIGO_EXTERNO ?? ''),
    data: toDateStr(raw.data, raw.dataLancamento, raw.data_lancamento, raw.DATA_LANCAMENTO),
    valor: toNum(raw.valor ?? raw.VALOR, 0),
    descricao: toStr(raw.descricao ?? raw.DESCRICAO ?? ''),
    clienteId: cli !== undefined && cli !== null && cli !== '' ? toStr(cli) : null,
    situacao: normSituacaoReceita(raw.situacao ?? raw.SITUACAO),
    origem: normOrigem(raw.origem ?? raw.origemCodigo ?? raw.ORIGEM_CODIGO ?? raw.ID_ORIGEM_CONTA),
    formaPagamento: normFormaPagamentoReceita(
      raw.formaPagamento ??
        raw.forma_pagamento ??
        raw.FORMA_PAGAMENTO ??
        raw.FORMA_PAGAMENTO_CODIGO ??
        raw.idFormaPagamento ??
        raw.ID_FORMA_PAGAMENTO,
    ),
    notaId: nota !== undefined && nota !== null && nota !== '' ? toStr(nota) : null,
    reciboId: rec !== undefined && rec !== null && rec !== '' ? toStr(rec) : null,
    comprovanteId: raw.comprovanteId ?? raw.comprovante_nome ?? raw.COMPROVANTE_NOME ?? null,
    comprovanteNome: toStr(raw.comprovanteNome ?? raw.comprovante_nome ?? raw.COMPROVANTE_NOME ?? ''),
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarDespesaApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const catPorId = catalogMaps.categoriasById[String(raw.idCategoriaDespesa ?? raw.ID_CATEGORIA_DESPESA ?? '')];
  return {
    id: toStr(raw.id ?? raw.ID_DESPESA ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    codigoExterno: toStr(raw.codigoExterno ?? raw.CODIGO_EXTERNO ?? ''),
    data: toDateStr(raw.data, raw.dataLancamento, raw.data_lancamento, raw.DATA_LANCAMENTO),
    valor: toNum(raw.valor ?? raw.VALOR, 0),
    descricao: toStr(raw.descricao ?? raw.DESCRICAO ?? ''),
    categoria: toStr(raw.categoria ?? raw.CATEGORIA ?? raw.categoriaNome ?? raw.CATEGORIA_NOME ?? catPorId ?? 'Outros'),
    situacao: normSituacaoDespesa(raw.situacao ?? raw.SITUACAO),
    origem: normOrigem(raw.origem ?? raw.origemCodigo ?? raw.ORIGEM_CODIGO ?? raw.ID_ORIGEM_CONTA),
    comprovanteId: raw.comprovanteId ?? raw.comprovante_nome ?? raw.COMPROVANTE_NOME ?? null,
    comprovanteNome: toStr(raw.comprovanteNome ?? raw.comprovante_nome ?? raw.COMPROVANTE_NOME ?? ''),
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarReciboApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const assTipoRaw = String(
    raw.assinaturaTipo ?? raw.assinatura_tipo ?? raw.ASSINATURA_TIPO ?? raw.assinatura?.tipo ?? 'nome',
  )
    .trim()
    .toLowerCase();
  const vetor = toStr(
    raw.assinaturaCanvas ?? raw.assinaturaVetor ?? raw.assinatura_vetor ?? raw.ASSINATURA_VETOR ?? raw.assinatura?.vetor ?? '',
  );
  const usaDesenhada = assTipoRaw === 'desenhada' && Boolean(vetor);
  const enviosRaw = raw.historicoEnvios ?? raw.historico_envios ?? raw.envios ?? raw.ENVIOS ?? [];
  const historicoEnvios = Array.isArray(enviosRaw)
    ? enviosRaw.map((e) => ({
        canal: toStr(e.canal ?? e.CANAL ?? 'whatsapp').toLowerCase(),
        data: toStr(e.data ?? e.ENVIADO_EM ?? '').slice(0, 10),
        dataHora: toStr(e.dataHora ?? e.data_hora ?? e.ENVIADO_EM ?? ''),
      }))
    : [];

  const cli = raw.clienteId ?? raw.idCliente ?? raw.ID_CLIENTE;
  const rec = raw.receitaId ?? raw.idReceita ?? raw.ID_RECEITA ?? raw.RECEITAS_IDS?.[0] ?? raw.receitasIds?.[0];

  return {
    id: toStr(raw.id ?? raw.ID_RECIBO ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    codigoExterno: toStr(raw.codigoExterno ?? raw.CODIGO_EXTERNO ?? ''),
    numero: toNum(raw.numero ?? raw.NUMERO, 1),
    situacao: String(raw.situacao ?? raw.SITUACAO ?? 'emitido').trim().toLowerCase() === 'cancelado' ? 'cancelado' : 'emitido',
    motivoCancelamento: raw.motivoCancelamento ?? raw.motivo_cancelamento ?? raw.MOTIVO_CANCELAMENTO ?? null,
    canceladoEm: raw.canceladoEm ?? raw.cancelado_em ?? raw.CANCELADO_EM ?? null,
    data: toDateStr(raw.data, raw.dataEmissao, raw.data_emissao, raw.DATA_EMISSAO),
    cidade: toStr(raw.cidade ?? raw.CIDADE ?? ''),
    clienteId: cli !== undefined && cli !== null && cli !== '' ? toStr(cli) : null,
    clienteNome: toStr(raw.clienteNome ?? raw.cliente_nome ?? raw.CLIENTE_NOME ?? raw.nomePagador ?? raw.NOME_PAGADOR ?? ''),
    nomePagador: toStr(raw.nomePagador ?? raw.nome_pagador ?? raw.NOME_PAGADOR ?? raw.clienteNome ?? raw.CLIENTE_NOME ?? ''),
    docPagador: toStr(raw.docPagador ?? raw.doc_pagador ?? raw.DOC_PAGADOR ?? raw.clienteDoc ?? ''),
    clienteDoc: toStr(raw.clienteDoc ?? raw.docPagador ?? raw.doc_pagador ?? raw.DOC_PAGADOR ?? ''),
    telefonePagador: toStr(raw.telefonePagador ?? raw.telefone_pagador ?? raw.TELEFONE_PAGADOR ?? raw.clienteTelefone ?? ''),
    clienteTelefone: toStr(raw.clienteTelefone ?? raw.telefonePagador ?? raw.telefone_pagador ?? raw.TELEFONE_PAGADOR ?? ''),
    emailPagador: toStr(raw.emailPagador ?? raw.email_pagador ?? raw.EMAIL_PAGADOR ?? raw.clienteEmail ?? ''),
    clienteEmail: toStr(raw.clienteEmail ?? raw.emailPagador ?? raw.email_pagador ?? raw.EMAIL_PAGADOR ?? ''),
    descricao: toStr(raw.descricao ?? raw.DESCRICAO ?? ''),
    valor: toNum(raw.valor ?? raw.VALOR, 0),
    tipo: String(raw.tipo ?? raw.TIPO ?? 'total').trim().toLowerCase() === 'parcial' ? 'parcial' : 'total',
    saldoRestante: toNum(raw.saldoRestante ?? raw.saldo_restante ?? raw.SALDO_RESTANTE, 0),
    formaPagamento: toStr(raw.formaPagamento ?? raw.forma_pagamento ?? raw.FORMA_PAGAMENTO ?? 'Pix'),
    pronomeRecebimento:
      String(raw.pronomeRecebimento ?? raw.pronome_recebimento ?? raw.PRONOME_RECEBIMENTO ?? 'recebi')
        .trim()
        .toLowerCase() === 'recebemos'
        ? 'recebemos'
        : 'recebi',
    assinaturaTipo: usaDesenhada ? 'desenhada' : 'nome',
    assinaturaCanvas: usaDesenhada ? vetor : '',
    assinatura: {
      tipo: usaDesenhada ? 'desenhada' : 'digitada',
      vetor: usaDesenhada ? vetor : null,
      imagem: null,
    },
    receitaId: rec !== undefined && rec !== null && rec !== '' ? toStr(rec) : null,
    historicoEnvios,
    createdAt: toStr(raw.createdAt ?? raw.criadoEm ?? raw.CRIADO_EM ?? '').slice(0, 10),
    updatedAt: toStr(raw.updatedAt ?? raw.atualizadoEm ?? raw.ATUALIZADO_EM ?? '').slice(0, 10),
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarNotaApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cli = raw.clienteId ?? raw.idCliente ?? raw.ID_CLIENTE;
  const rec = raw.receitaId ?? raw.idReceita ?? raw.ID_RECEITA ?? raw.RECEITAS_IDS?.[0] ?? raw.receitasIds?.[0];
  const origemReg = String(raw.origemRegistro ?? raw.origem_registro ?? raw.ORIGEM_REGISTRO ?? 'importada')
    .trim()
    .toLowerCase();
  return {
    id: toStr(raw.id ?? raw.ID_NOTA_FISCAL ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    codigoExterno: toStr(raw.codigoExterno ?? raw.CODIGO_EXTERNO ?? ''),
    numero: toStr(raw.numero ?? raw.NUMERO ?? ''),
    data: toDateStr(raw.data, raw.dataEmissao, raw.data_emissao, raw.DATA_EMISSAO),
    clienteId: cli !== undefined && cli !== null && cli !== '' ? toStr(cli) : null,
    clienteNome: toStr(raw.clienteNome ?? raw.clienteNomeTomador ?? raw.CLIENTE_NOME_TOMADOR ?? ''),
    clienteDoc: toStr(raw.clienteDoc ?? raw.docTomador ?? raw.DOC_TOMADOR ?? ''),
    descricao: toStr(raw.descricao ?? raw.DESCRICAO ?? ''),
    valor: toNum(raw.valor ?? raw.VALOR, 0),
    situacao: String(raw.situacao ?? raw.SITUACAO ?? 'emitida').trim().toLowerCase() === 'cancelada' ? 'cancelada' : 'emitida',
    origemRegistro: ['xml', 'pdf', 'importada', 'manual'].includes(origemReg) ? origemReg : 'importada',
    receitaId: rec !== undefined && rec !== null && rec !== '' ? toStr(rec) : null,
    comprovanteId: raw.comprovanteId ?? raw.COMPROVANTE_NOME ?? null,
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarImportacaoApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const ids = Array.isArray(raw.ids)
    ? raw.ids.map((v) => String(v))
    : [...(raw.RECEITAS_IDS ?? raw.receitasIds ?? []), ...(raw.DESPESAS_IDS ?? raw.despesasIds ?? [])].map((v) =>
        String(v),
      );
  return {
    id: toStr(raw.id ?? raw.ID_IMPORTACAO_ARQUIVO ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    tipo: String(raw.tipo ?? raw.TIPO ?? 'extrato').trim().toLowerCase(),
    data: toDateStr(raw.data, raw.dataImportacao, raw.DATA_IMPORTACAO),
    banco: toStr(raw.banco ?? raw.BANCO ?? ''),
    conta: normOrigem(raw.conta ?? raw.origem ?? raw.ID_ORIGEM_CONTA),
    entradas: toNum(raw.entradas ?? raw.totalEntradas ?? raw.TOTAL_ENTRADAS ?? raw.qtdEntradas ?? raw.QTD_ENTRADAS, 0),
    saidas: toNum(raw.saidas ?? raw.totalSaidas ?? raw.TOTAL_SAIDAS ?? raw.qtdSaidas ?? raw.QTD_SAIDAS, 0),
    ids,
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarDasPagamentosApi(payload) {
  if (!payload) return {};
  if (payload.dasPagamentos && typeof payload.dasPagamentos === 'object' && !Array.isArray(payload.dasPagamentos)) {
    return payload.dasPagamentos;
  }
  const lista = extractList(payload, ['pagamentos', 'guias', 'items', 'registros', 'data', 'rows']);
  const out = {};
  for (const row of lista) {
    const comp = toStr(row.competencia ?? row.COMPETENCIA ?? row.key ?? '').slice(0, 7);
    if (!comp) continue;
    out[comp] = {
      id: row.id ?? row.ID_PAGAMENTO_DAS ?? null,
      dataPagamento: toStr(row.dataPagamento ?? row.data_pagamento ?? row.DATA_PAGAMENTO ?? '').slice(0, 10),
      valorPago: row.valorPago ?? row.valor_pago ?? row.VALOR_PAGO ?? null,
      comprovanteId: row.comprovanteId ?? row.comprovanteNome ?? row.COMPROVANTE_NOME ?? null,
      isExemplo: toBool(row.isExemplo ?? row.is_exemplo ?? row.IS_EXEMPLO, false),
    };
  }
  return out;
}

export function normalizarDeclaracaoApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: raw.id ?? raw.ID_DECLARACAO_DASN ?? null,
    ano: toNum(raw.ano ?? raw.ANO, new Date().getFullYear() - 1),
    receitaTotal: toNum(raw.receitaTotal ?? raw.receita_total ?? raw.RECEITA_TOTAL, 0),
    comercioValor: raw.comercioValor ?? raw.comercio_valor ?? undefined,
    teveEmpregado: toBool(raw.teveEmpregado ?? raw.teve_empregado ?? raw.TEVE_EMPREGADO, false),
    situacao: String(raw.situacao ?? raw.SITUACAO ?? 'enviada').trim().toLowerCase() === 'rascunho' ? 'rascunho' : 'enviada',
    dataEnvio: raw.dataEnvio ?? raw.data_envio ?? raw.DATA_ENVIO
      ? toStr(raw.dataEnvio ?? raw.data_envio ?? raw.DATA_ENVIO).slice(0, 10)
      : null,
    reciboId: raw.reciboId ?? null,
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarPrecoApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const matRaw = raw.itensMaterial ?? raw.materiais ?? raw.MATERIAIS ?? [];
  const itensMaterial = Array.isArray(matRaw)
    ? matRaw.map((m, idx) => ({
        id: toStr(m.id ?? m.ID_MATERIAL_PRECO ?? `m${idx + 1}`),
        nome: toStr(m.nome ?? m.NOME ?? ''),
        modo: String(m.modo ?? m.MODO ?? 'direto').trim().toLowerCase() === 'pacote' ? 'pacote' : 'direto',
        valor: toNum(m.valor ?? m.VALOR, 0),
        precoPacote: m.precoPacote ?? m.preco_pacote ?? m.PRECO_PACOTE ?? '',
        qtdPacote: m.qtdPacote ?? m.qtd_pacote ?? m.QTD_PACOTE ?? '',
        unidadePacote: toStr(m.unidadePacote ?? m.unidade_pacote ?? m.UNIDADE_PACOTE ?? 'un'),
        qtdUsada: m.qtdUsada ?? m.qtd_usada ?? m.QTD_USADA ?? '',
        unidadeUso: toStr(m.unidadeUso ?? m.unidade_uso ?? m.UNIDADE_USO ?? 'un'),
      }))
    : [];

  const mercadoRaw = raw.precosMercado ?? raw.precos_mercado ?? raw.PRECOS_MERCADO;
  let precosMercado = ['', '', ''];
  if (Array.isArray(mercadoRaw)) {
    precosMercado = [toStr(mercadoRaw[0] ?? ''), toStr(mercadoRaw[1] ?? ''), toStr(mercadoRaw[2] ?? '')];
  } else if (typeof mercadoRaw === 'string' && mercadoRaw.trim()) {
    const parts = mercadoRaw.split('|');
    precosMercado = [toStr(parts[0] ?? ''), toStr(parts[1] ?? ''), toStr(parts[2] ?? '')];
  }

  const resultados = raw.resultados || {
    custo: toNum(raw.custoCalculado ?? raw.custo_calculado ?? raw.CUSTO_CALCULADO, 0),
    precoMinimo: toNum(raw.precoMinimo ?? raw.preco_minimo ?? raw.PRECO_MINIMO, 0),
    precoSugerido: toNum(raw.precoSugerido ?? raw.preco_sugerido ?? raw.PRECO_SUGERIDO, 0),
    precoVitrine: toNum(raw.precoVitrine ?? raw.preco_vitrine ?? raw.PRECO_VITRINE, 0),
    lucroPorUnidade: toNum(raw.lucroPorUnidade ?? raw.lucro_por_unidade ?? raw.LUCRO_POR_UNIDADE, 0),
    ganhoPorHora: toNum(raw.ganhoPorHora ?? raw.ganho_por_hora ?? raw.GANHO_POR_HORA, 0),
  };

  const profPorId = catalogMaps.profissoesById[String(raw.idProfissaoPrecoCerto ?? raw.ID_PROFISSAO_PRECO_CERTO ?? '')];

  return {
    id: toStr(raw.id ?? raw.ID_PRECO ?? raw.codigoExterno ?? raw.CODIGO_EXTERNO),
    codigoExterno: toStr(raw.codigoExterno ?? raw.CODIGO_EXTERNO ?? ''),
    nome: toStr(raw.nome ?? raw.NOME ?? ''),
    tipo: String(raw.tipo ?? raw.TIPO ?? 'produto').trim().toLowerCase() === 'servico' ? 'servico' : 'produto',
    profissao: toStr(
      raw.profissao ?? raw.profissaoCodigo ?? raw.PROFISSAO_CODIGO ?? profPorId ?? raw.ID_PROFISSAO_PRECO_CERTO ?? 'outra',
    ),
    semMaterial: toBool(raw.semMaterial ?? raw.sem_material ?? raw.SEM_MATERIAL, false),
    itensMaterial,
    rendimento: toNum(raw.rendimento ?? raw.RENDIMENTO, 1),
    horas: toNum(raw.horas ?? raw.HORAS, 0),
    minutos: toNum(raw.minutos ?? raw.MINUTOS, 0),
    valorHora: toNum(raw.valorHora ?? raw.valor_hora ?? raw.VALOR_HORA, 0),
    ajusteEsforco: toNum(raw.ajusteEsforco ?? raw.ajuste_esforco ?? raw.AJUSTE_ESFORCO, 0),
    esforcoOpcao: toStr(raw.esforcoOpcao ?? raw.esforco_opcao ?? raw.ESFORCO_OPCAO ?? 'normal').toLowerCase(),
    taxas: toNum(raw.taxas ?? raw.TAXAS, 0),
    taxaFixa: toNum(raw.taxaFixa ?? raw.taxa_fixa ?? raw.TAXA_FIXA, 0),
    lucro: toNum(raw.lucro ?? raw.LUCRO, 20),
    precoCobradoHoje: toStr(raw.precoCobradoHoje ?? raw.preco_cobrado_hoje ?? raw.PRECO_COBRADO_HOJE ?? ''),
    precosMercado,
    resultados,
    criadoEm: toStr(raw.criadoEm ?? raw.criado_em ?? raw.CRIADO_EM ?? '').slice(0, 10),
    atualizadoEm: toStr(raw.atualizadoEm ?? raw.atualizado_em ?? raw.ATUALIZADO_EM ?? '').slice(0, 10),
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarLeadApi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: toStr(raw.id ?? raw.ID_LEAD_CONTADOR ?? ''),
    contadorId: raw.contadorId ?? raw.idContador ?? raw.ID_CONTADOR ?? null,
    nome: toStr(raw.nomeSolicitante ?? raw.nome ?? raw.NOME_SOLICITANTE ?? ''),
    email: toStr(raw.emailSolicitante ?? raw.email ?? raw.EMAIL_SOLICITANTE ?? ''),
    contato: toStr(raw.telefoneSolicitante ?? raw.contato ?? raw.TELEFONE_SOLICITANTE ?? ''),
    motivo: toStr(raw.mensagem ?? raw.motivo ?? raw.MENSAGEM ?? ''),
    status: toStr(raw.status ?? raw.STATUS ?? 'novo').toLowerCase(),
    data: toDateStr(raw.data, raw.dataRegistro, raw.DATA_REGISTRO),
    isExemplo: toBool(raw.isExemplo ?? raw.is_exemplo ?? raw.IS_EXEMPLO, false),
  };
}

export function normalizarPreferenciasApi(payload, missoesProgressPayload = null) {
  const root = unwrapPayload(payload);
  const missRoot = missoesProgressPayload ? unwrapPayload(missoesProgressPayload) : root;
  const prefsRaw = root.preferencias ?? root.PREFERENCIAS ?? root;
  const avisosRaw = prefsRaw.avisos ?? {};

  let mapasCsv = root.mapasCsv && typeof root.mapasCsv === 'object' ? root.mapasCsv : {};
  const mapasTextoRaw = prefsRaw.mapasCsvTexto ?? prefsRaw.MAPAS_CSV_TEXTO;
  if (!Object.keys(mapasCsv).length && typeof mapasTextoRaw === 'string' && mapasTextoRaw.trim()) {
    try {
      const parsed = JSON.parse(mapasTextoRaw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        mapasCsv = parsed;
      }
    } catch {
      // Ignora JSON invalido
    }
  }

  let orientacoes = root.orientacoes && typeof root.orientacoes === 'object' ? { ...root.orientacoes } : {};
  let notificacoesLidas = Array.isArray(root.notificacoesLidas ?? root.notificacoes_lidas)
    ? [...(root.notificacoesLidas ?? root.notificacoes_lidas)]
    : [];
  let proximosPassosDispensados = Array.isArray(root.proximosPassosDispensados ?? root.proximos_passos_dispensados)
    ? [...(root.proximosPassosDispensados ?? root.proximos_passos_dispensados)]
    : [];

  const interacoesRaw = missRoot.interacoes_orientacao ?? missRoot.interacoesOrientacao;
  if (Array.isArray(interacoesRaw) && interacoesRaw.length) {
    const vistos = new Set();
    const lidasSet = new Set(notificacoesLidas);
    const dispensadosSet = new Set(proximosPassosDispensados);
    for (const row of interacoesRaw) {
      const tipo = toStr(row.tipoRegistro ?? row.TIPO_REGISTRO ?? 'ORIENTACAO').toUpperCase();
      const chave = toStr(row.chaveItem ?? row.CHAVE_ITEM);
      const val = toStr(row.valor ?? row.VALOR ?? '1');
      if (!chave) continue;
      const dedupKey = `${tipo}::${chave}`;
      if (vistos.has(dedupKey)) continue;
      vistos.add(dedupKey);

      if (tipo === 'ORIENTACAO') {
        orientacoes[chave] = val;
      } else if (tipo === 'NOTIFICACAO_LIDA') {
        if (toBool(val, true)) lidasSet.add(chave);
      } else if (tipo === 'PASSO_DISPENSADO') {
        if (toBool(val, true)) dispensadosSet.add(chave);
        else dispensadosSet.delete(chave);
      }
    }
    notificacoesLidas = Array.from(lidasSet);
    proximosPassosDispensados = Array.from(dispensadosSet);
  }

  let checklist = root.checklist && typeof root.checklist === 'object' ? { ...root.checklist } : {};
  const checklistMensalRaw = missRoot.checklist_mensal ?? missRoot.checklistMensal;
  const compMensal = toStr(missRoot.competencia ?? '');
  if (Array.isArray(checklistMensalRaw) && checklistMensalRaw.length && compMensal) {
    const bucket = { ...(checklist[compMensal] || {}) };
    for (const item of checklistMensalRaw) {
      const cod = toStr(item.codigo ?? item.CODIGO ?? item.id);
      if (cod) {
        bucket[cod] = toBool(item.concluido ?? item.CONCLUIDO, false);
      }
    }
    checklist[compMensal] = bucket;
  }

  let transicaoChecklist = Array.isArray(root.transicaoMe?.checklist) ? root.transicaoMe.checklist : null;
  const passosMeRaw = missRoot.passos_transicao_me ?? missRoot.passosTransicaoMe;
  if (!transicaoChecklist && Array.isArray(passosMeRaw) && passosMeRaw.length) {
    transicaoChecklist = passosMeRaw.map((p) => ({
      id: toStr(p.codigo ?? p.CODIGO ?? p.id),
      completed: toBool(p.concluido ?? p.CONCLUIDO, false),
      updatedAt: p.atualizadoEm ?? p.ATUALIZADO_EM ?? null,
    }));
  }

  return {
    preferencias: {
      avisos: {
        das: toBool(avisosRaw.das ?? prefsRaw.avisoDas ?? prefsRaw.AVISO_DAS, true),
        declaracao: toBool(avisosRaw.declaracao ?? prefsRaw.avisoDeclaracao ?? prefsRaw.AVISO_DECLARACAO, true),
        limite: toBool(avisosRaw.limite ?? prefsRaw.avisoLimite ?? prefsRaw.AVISO_LIMITE, true),
        dicas: toBool(avisosRaw.dicas ?? prefsRaw.avisoDicas ?? prefsRaw.AVISO_DICAS, true),
      },
      calendarioBaixadoEm: prefsRaw.calendarioBaixadoEm ?? prefsRaw.CALENDARIO_BAIXADO_EM ?? null,
      jaSalvouPrecoCerto: toBool(prefsRaw.jaSalvouPrecoCerto ?? prefsRaw.JA_SALVOU_PRECO_CERTO, false),
    },
    orientacoes,
    checklist,
    notificacoesLidas,
    proximosPassosDispensados,
    mapasCsv,
    transicaoMe: {
      manualUnlock: toBool(
        root.transicaoMe?.manualUnlock ??
          prefsRaw.transicaoMeDesbloqueioManual ??
          prefsRaw.TRANSICAO_ME_DESBLOQUEIO_MANUAL,
        false,
      ),
      checklist: transicaoChecklist,
    },
  };
}

export function normalizarMissoesApi(payload) {
  const root = unwrapPayload(payload);
  const prefs =
    root.preferences && typeof root.preferences === 'object'
      ? root.preferences
      : root.preferencias_missoes ?? root.preferenciasMissoes ?? root.PREFERENCIAS_MISSOES ?? {};
  const missionsRaw = root.missions ?? root.missoes ?? root.progresso ?? root.MISSOES ?? {};
  const missions = {};

  if (Array.isArray(missionsRaw)) {
    for (const item of missionsRaw) {
      const id = toStr(item.codigo ?? item.CODIGO ?? item.id ?? item.missaoId);
      if (!id) continue;
      missions[id] = {
        status: String(item.status ?? item.STATUS ?? 'not_started').trim().toLowerCase(),
        lastStep: toNum(item.lastStep ?? item.ultimoPasso ?? item.ULTIMO_PASSO, 0),
        totalSteps: toNum(item.totalSteps ?? item.totalPassos ?? item.TOTAL_PASSOS, 4),
        completedCount: toNum(item.completedCount ?? item.totalConcluidas ?? item.TOTAL_CONCLUIDAS, 0),
        completedAt: item.completedAt ?? item.concluidaEm ?? item.CONCLUIDA_EM ?? null,
        updatedAt: item.updatedAt ?? item.atualizadoEm ?? item.ATUALIZADO_EM ?? null,
      };
    }
  } else if (missionsRaw && typeof missionsRaw === 'object') {
    for (const [id, item] of Object.entries(missionsRaw)) {
      missions[id] = {
        status: String(item?.status ?? item?.STATUS ?? 'not_started').trim().toLowerCase(),
        lastStep: toNum(item?.lastStep ?? item?.ULTIMO_PASSO, 0),
        totalSteps: toNum(item?.totalSteps ?? item?.TOTAL_PASSOS, 4),
        completedCount: toNum(item?.completedCount ?? item?.TOTAL_CONCLUIDAS, 0),
        completedAt: item?.completedAt ?? item?.CONCLUIDA_EM ?? null,
        updatedAt: item?.updatedAt ?? item?.ATUALIZADO_EM ?? null,
      };
    }
  }

  return {
    version: 1,
    preferences: {
      welcomeSeen: toBool(
        prefs.welcomeSeen ??
          prefs.missoesBoasVindasVistas ??
          prefs.MISSOES_BOAS_VINDAS_VISTAS ??
          root.welcomeSeen ??
          root.MISSOES_WELCOME_SEEN,
        false,
      ),
      welcomeChoice: toStr(
        prefs.welcomeChoice ??
          prefs.missoesEscolha ??
          prefs.MISSOES_ESCOLHA ??
          root.welcomeChoice ??
          root.MISSOES_WELCOME_CHOICE ??
          'pending',
      ).toLowerCase(),
      welcomeRespondedAt:
        prefs.welcomeRespondedAt ??
        prefs.missoesRespondidaEm ??
        prefs.MISSOES_RESPONDIDA_EM ??
        root.welcomeRespondedAt ??
        root.MISSOES_RESPONDIDO_EM ??
        null,
      discoveryCalloutSeen: toBool(
        prefs.discoveryCalloutSeen ??
          prefs.missoesDescobertaVista ??
          prefs.MISSOES_DESCOBERTA_VISTA ??
          root.discoveryCalloutSeen ??
          root.MISSOES_DISCOVERY_SEEN,
        false,
      ),
      celebratedTotal: toNum(
        prefs.celebratedTotal ??
          prefs.missoesCelebradoTotal ??
          prefs.MISSOES_CELEBRADO_TOTAL ??
          root.celebratedTotal ??
          root.MISSOES_CELEBRATED_TOTAL,
        0,
      ),
    },
    missions,
  };
}
