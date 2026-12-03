/**
 * Hidratação dos catálogos globais a partir de `GET /public-config/index.php`.
 * Atualiza os objetos/arrays de catálogo in-place para que todas as telas
 * passem a refletir os valores vindos do MariaDB mantendo as mesmas referências.
 */

import { publicConfigService } from '@/services/api';
import { unwrapPayload, toBool, toNum, toStr } from '@/services/normalizers';
import {
  fiscalConfig,
  ATIVIDADES,
  CATEGORIAS_DESPESA,
  ORIGENS,
  FORMAS_PAGAMENTO_RECEITA,
} from '@/data/fiscalConfig';
import { CONTADORES } from '@/data/contadores';
import { PERGUNTAS } from '@/data/assistente';
import { GUIA_NFSE_CONTENT } from '@/data/guiaNfseContent';
import { MISSIONS_CATALOG } from '@/data/missions';
import { PROFISSOES_PRECO_CERTO, EXEMPLOS_PRECO_CERTO } from '@/features/precoCerto/calcPrecoCerto';
import {
  MOTIVOS_MIGRACAO_ME,
  CHECKLIST_PASSOS_ME,
  CHECKLIST_FASES_ME,
} from '@/features/transicaoME/useTransicaoME';

function replaceArray(target, nextItems) {
  if (!Array.isArray(target) || !Array.isArray(nextItems) || !nextItems.length) return;
  target.splice(0, target.length, ...nextItems);
}

function hydrateFiscalConfig(raw) {
  if (!raw || typeof raw !== 'object') return;
  const avisosRaw = raw.avisosDiasAntes ?? raw.AVISOS_DIAS_ANTES;
  const avisosDiasAntes = Array.isArray(avisosRaw)
    ? avisosRaw.map((n) => toNum(n, 0)).filter(Boolean)
    : typeof avisosRaw === 'string' && avisosRaw.trim()
    ? avisosRaw.split(',').map((s) => toNum(s.trim(), 0)).filter(Boolean)
    : fiscalConfig.avisosDiasAntes;

  fiscalConfig.anoReferencia = toNum(raw.anoReferencia ?? raw.ANO_REFERENCIA, fiscalConfig.anoReferencia);
  fiscalConfig.salarioMinimo = toNum(raw.salarioMinimo ?? raw.SALARIO_MINIMO, fiscalConfig.salarioMinimo);
  fiscalConfig.aliquotaINSS = toNum(raw.aliquotaINSS ?? raw.ALIQUOTA_INSS, fiscalConfig.aliquotaINSS);
  fiscalConfig.adicionalISS = toNum(raw.adicionalISS ?? raw.ADICIONAL_ISS, fiscalConfig.adicionalISS);
  fiscalConfig.adicionalICMS = toNum(raw.adicionalICMS ?? raw.ADICIONAL_ICMS, fiscalConfig.adicionalICMS);
  fiscalConfig.limiteAnual = toNum(raw.limiteAnual ?? raw.LIMITE_ANUAL, fiscalConfig.limiteAnual);
  fiscalConfig.limiteMensalAbertura = toNum(
    raw.limiteMensalAbertura ?? raw.LIMITE_MENSAL_ABERTURA,
    fiscalConfig.limiteMensalAbertura,
  );
  fiscalConfig.diaVencimentoDAS = toNum(raw.diaVencimentoDAS ?? raw.DIA_VENCIMENTO_DAS, fiscalConfig.diaVencimentoDAS);
  fiscalConfig.ajusteDiaNaoUtil = toStr(
    raw.ajusteDiaNaoUtil ?? raw.AJUSTE_DIA_NAO_UTIL ?? fiscalConfig.ajusteDiaNaoUtil,
  ).toLowerCase();
  fiscalConfig.avisosDiasAntes = avisosDiasAntes;
  fiscalConfig.tamanhoMaxComprovanteMB = toNum(
    raw.tamanhoMaxComprovanteMB ?? raw.TAMANHO_MAX_COMPROVANTE_MB,
    fiscalConfig.tamanhoMaxComprovanteMB,
  );

  fiscalConfig.declaracao = {
    mesPrazo: toNum(raw.declaracao?.mesPrazo ?? raw.MES_PRAZO_DECLARACAO, fiscalConfig.declaracao.mesPrazo),
    diaPrazo: toNum(raw.declaracao?.diaPrazo ?? raw.DIA_PRAZO_DECLARACAO, fiscalConfig.declaracao.diaPrazo),
    diasDestaqueInicio: toNum(
      raw.declaracao?.diasDestaqueInicio ?? raw.DIAS_DESTAQUE_DECLARACAO,
      fiscalConfig.declaracao.diasDestaqueInicio,
    ),
  };

  fiscalConfig.zonas = {
    atencao: toNum(raw.zonas?.atencao ?? raw.ZONA_ATENCAO, fiscalConfig.zonas.atencao),
    limite: toNum(raw.zonas?.limite ?? raw.ZONA_LIMITE, fiscalConfig.zonas.limite),
  };

  const obrigatoriedade = raw.textos?.obrigatoriedadeNFSe ?? raw.TEXTO_OBRIGATORIEDADE_NFSE;
  if (obrigatoriedade) {
    fiscalConfig.textos = { ...fiscalConfig.textos, obrigatoriedadeNFSe: toStr(obrigatoriedade) };
  }

  const links = raw.links || {};
  fiscalConfig.links = {
    pgmei: toStr(links.pgmei ?? raw.LINK_PGMEI ?? fiscalConfig.links.pgmei),
    emissorNacional: toStr(links.emissorNacional ?? raw.LINK_EMISSOR_NACIONAL ?? fiscalConfig.links.emissorNacional),
    passoAPassoMei: toStr(links.passoAPassoMei ?? raw.LINK_PASSO_A_PASSO_MEI ?? fiscalConfig.links.passoAPassoMei),
    dasnSimei: toStr(links.dasnSimei ?? raw.LINK_DASN_SIMEI ?? fiscalConfig.links.dasnSimei),
    parcelamento: toStr(links.parcelamento ?? raw.LINK_PARCELAMENTO ?? fiscalConfig.links.parcelamento),
    regrasMei: toStr(links.regrasMei ?? raw.LINK_REGRAS_MEI ?? fiscalConfig.links.regrasMei),
  };
}

function hydrateCnaes(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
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
  if (!Array.isArray(rawList) || !rawList.length) return;
  const mapped = rawList
    .map((item) => (typeof item === 'string' ? item : toStr(item.nome ?? item.NOME)))
    .filter(Boolean);
  replaceArray(CATEGORIAS_DESPESA, mapped);
}

function hydrateOrigens(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
  const mapped = rawList.map((o) => ({
    id: toStr(o.id ?? o.codigo ?? o.CODIGO).toLowerCase(),
    label: toStr(o.label ?? o.rotulo ?? o.ROTULO),
  }));
  replaceArray(ORIGENS, mapped);
}

function hydrateFormasPagamento(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
  const mapped = rawList.map((f) => {
    const code = toStr(f.codigo ?? f.CODIGO ?? f.id ?? 'PIX').toUpperCase();
    const id =
      code === 'DINHEIRO' ? 'Dinheiro' : code === 'CREDITO' ? 'Crédito' : code === 'DEBITO' ? 'Débito' : 'PIX';
    return {
      id,
      label: toStr(f.label ?? f.rotulo ?? f.ROTULO ?? id),
    };
  });
  replaceArray(FORMAS_PAGAMENTO_RECEITA, mapped);
}

function hydrateContadores(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
  const mapped = rawList.map((k) => ({
    id: toStr(k.codigo ?? k.CODIGO ?? k.id ?? k.ID_CONTADOR),
    nome: toStr(k.nome ?? k.NOME),
    crc: toStr(k.crc ?? k.CRC),
    cidade: toStr(k.cidade ?? k.CIDADE),
    online: toBool(k.online ?? k.atendimentoOnline ?? k.ATENDIMENTO_ONLINE, true),
    especialidades: Array.isArray(k.especialidades) ? k.especialidades : [],
    whatsapp: toStr(k.whatsapp ?? k.WHATSAPP),
    patrocinado: toBool(k.patrocinado ?? k.PATROCINADO, false),
  }));
  replaceArray(CONTADORES, mapped);
}

function hydratePerguntas(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
  const mapped = rawList.map((p) => ({
    id: toStr(p.codigo ?? p.CODIGO ?? p.id),
    pergunta: toStr(p.pergunta ?? p.PERGUNTA),
    palavras: toStr(p.palavras ?? p.palavrasChave ?? p.PALAVRAS_CHAVE),
    resposta: toStr(p.resposta ?? p.RESPOSTA),
    acao: {
      label: toStr(p.acao?.label ?? p.acaoRotulo ?? p.ACAO_ROTULO),
      to: toStr(p.acao?.to ?? p.acaoRota ?? p.ACAO_ROTA),
    },
    missaoId: p.missaoId ?? p.missaoCodigo ?? null,
    provisorio: toBool(p.provisorio ?? p.PROVISORIO, false),
  }));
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

    if (destaques.length) GUIA_NFSE_CONTENT.destaques = destaques;
    if (passoAPasso.length) GUIA_NFSE_CONTENT.passoAPasso = passoAPasso;
    if (perguntasFrequentes.length) GUIA_NFSE_CONTENT.perguntasFrequentes = perguntasFrequentes;
    return;
  }

  if (typeof raw === 'object') {
    Object.assign(GUIA_NFSE_CONTENT, raw);
  }
}

function hydrateMissoes(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
  const mapped = rawList.map((m) => ({
    id: toStr(m.codigo ?? m.CODIGO ?? m.id),
    ordem: toNum(m.ordem ?? m.ORDEM, 1),
    titulo: toStr(m.titulo ?? m.TITULO),
    categoria: toStr(m.categoria ?? m.CATEGORIA),
    tempo: toStr(m.tempo ?? m.tempoEstimado ?? m.TEMPO_ESTIMADO),
    resumo: toStr(m.resumo ?? m.RESUMO),
    rotaInicial: toStr(m.rotaInicial ?? m.rota_inicial ?? m.ROTA_INICIAL),
    iconName: toStr(m.iconName ?? m.icone ?? m.ICONE ?? 'Sparkles'),
    totalPassos: toNum(m.totalPassos ?? m.total_passos ?? m.TOTAL_PASSOS, 4),
  }));
  replaceArray(MISSIONS_CATALOG, mapped);
}

function hydrateProfissoesPrecoCerto(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
  const mapped = rawList.map((p) => ({
    id: toStr(p.codigo ?? p.CODIGO ?? p.id),
    label: toStr(p.label ?? p.rotulo ?? p.ROTULO),
    dica: toStr(p.dica ?? p.DICA),
    materiaisSugeridos: Array.isArray(p.materiaisSugeridos ?? p.materiais)
      ? p.materiaisSugeridos ?? p.materiais
      : [],
  }));
  replaceArray(PROFISSOES_PRECO_CERTO, mapped);
}

function hydrateExemplosPrecoCerto(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return;
  for (const item of rawList) {
    const letra = toStr(item.chaveLetra ?? item.CHAVE_LETRA ?? item.chave).toUpperCase();
    if (!letra) continue;
    const mercado = Array.isArray(item.precosMercado)
      ? item.precosMercado
      : typeof (item.precosMercado ?? item.PRECOS_MERCADO) === 'string'
      ? String(item.precosMercado ?? item.PRECOS_MERCADO).split('|')
      : ['0', '0', '0'];
    EXEMPLOS_PRECO_CERTO[letra] = {
      id: toStr(item.codigo ?? item.CODIGO ?? item.id),
      nome: toStr(item.nome ?? item.NOME),
      tipo: toStr(item.tipo ?? item.TIPO ?? 'produto').toLowerCase() === 'servico' ? 'servico' : 'produto',
      profissao: toStr(item.profissao ?? item.profissaoCodigo ?? 'outra'),
      semMaterial: toBool(item.semMaterial ?? item.SEM_MATERIAL, false),
      itensMaterial: Array.isArray(item.itensMaterial ?? item.materiais)
        ? (item.itensMaterial ?? item.materiais).map((m, idx) => ({
            id: toStr(m.id ?? `m${idx + 1}`),
            nome: toStr(m.nome ?? m.NOME),
            valor: toNum(m.valor ?? m.VALOR, 0),
          }))
        : [],
      rendimento: toNum(item.rendimento ?? item.RENDIMENTO, 1),
      horas: toNum(item.horas ?? item.HORAS, 0),
      minutos: toNum(item.minutos ?? item.MINUTOS, 0),
      valorHora: toNum(item.valorHora ?? item.VALOR_HORA, 0),
      ajusteEsforco: toNum(item.ajusteEsforco ?? item.AJUSTE_ESFORCO, 0),
      esforcoOpcao: toStr(item.esforcoOpcao ?? item.ESFORCO_OPCAO ?? 'normal'),
      taxas: toNum(item.taxas ?? item.TAXAS, 0),
      taxaFixa: toNum(item.taxaFixa ?? item.TAXA_FIXA, 0),
      lucro: toNum(item.lucro ?? item.LUCRO, 20),
      precoCobradoHoje: '',
      precosMercado: [toStr(mercado[0] ?? ''), toStr(mercado[1] ?? ''), toStr(mercado[2] ?? '')],
    };
  }
}

function hydrateTransicaoMe(motivosRaw, passosRaw) {
  if (Array.isArray(motivosRaw) && motivosRaw.length) {
    replaceArray(
      MOTIVOS_MIGRACAO_ME,
      motivosRaw.map((m) => ({
        id: toStr(m.codigo ?? m.CODIGO ?? m.id),
        titulo: toStr(m.titulo ?? m.TITULO),
        descricao: toStr(m.descricao ?? m.DESCRICAO),
      })),
    );
  }
  if (Array.isArray(passosRaw) && passosRaw.length) {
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

  hydrateFiscalConfig(root.parametrosFiscais ?? root.fiscalConfig ?? root.PARAMETROS_FISCAIS);
  hydrateCnaes(root.cnaes ?? root.CNAES);
  hydrateCategorias(root.categoriasDespesa ?? root.CATEGORIAS_DESPESA);
  hydrateOrigens(root.origensConta ?? root.ORIGENS_CONTA);
  hydrateFormasPagamento(root.formasPagamento ?? root.FORMAS_PAGAMENTO);
  hydrateContadores(root.contadores ?? root.CONTADORES);
  hydratePerguntas(root.perguntasAssistente ?? root.PERGUNTAS_ASSISTENTE);
  hydrateGuiaNfse(root.guiaNfse ?? root.conteudosGuiaNfse ?? root.CONTEUDOS_GUIA_NFSE);
  hydrateMissoes(root.missoes ?? root.MISSOES);
  hydrateProfissoesPrecoCerto(root.profissoesPrecoCerto ?? root.PROFISSOES_PRECO_CERTO);
  hydrateExemplosPrecoCerto(root.exemplosPrecoCerto ?? root.EXEMPLOS_PRECO_CERTO);
  hydrateTransicaoMe(
    root.motivosTransicaoMe ?? root.MOTIVOS_TRANSICAO_ME,
    root.passosTransicaoMe ?? root.PASSOS_TRANSICAO_ME,
  );

  return {
    carregadoDaApi: true,
    avisosGlobais: root.avisosGlobais ?? root.AVISOS_GLOBAIS_SISTEMA ?? [],
    checklistMensalItens: root.itensChecklistMensal ?? root.ITENS_CHECKLIST_MENSAL ?? [],
  };
}
