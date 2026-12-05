import { composicaoDAS } from '@/data/calc';
import { MISSIONS_CATALOG, PASSOS_MISSOES, fiscalConfig } from '@/data/publicConfig';
import { maskCNPJ } from '@/lib/cnpj';
import { money } from '@/lib/format';

function dispatchTourControl(detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('norteia:tour-control', { detail }));
}

function normalizeLookupKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/[_-\s]+/g, '')
    .toLowerCase();
}

function parseBeforeEnterActions(raw) {
  if (!raw) return [];
  let parsed = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  const lista = Array.isArray(parsed) ? parsed : [parsed];
  return lista.filter((item) => item && typeof item === 'object');
}

function avaliarCondicaoPasso(condicaoTexto, condicoes) {
  const raw = String(condicaoTexto || '').trim();
  if (!raw) return true;
  const invert = raw.startsWith('!');
  const norm = normalizeLookupKey(invert ? raw.slice(1) : raw);
  if (!(norm in condicoes)) return true;
  const resultado = Boolean(condicoes[norm]);
  return invert ? !resultado : resultado;
}

function interpolarTexto(template, variaveis) {
  if (!template) return '';
  return String(template).replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, chave) => {
    if (chave in variaveis) return String(variaveis[chave]);
    const norm = normalizeLookupKey(chave);
    if (norm in variaveis) return String(variaveis[norm]);
    return '';
  });
}

function extrairResumoPasso(step) {
  const titulo = String(step?.title || '').trim();
  const desc = String(step?.description || '').trim();
  if (!desc) return titulo;
  const match = desc.match(/^.{1,160}?[.!?](?:\s|$)/);
  const frase = match ? match[0].trim() : desc;
  return titulo ? `${titulo}: ${frase}` : frase;
}

/**
 * Monta os passos de spotlight a partir da tabela `PASSOS_MISSOES` hidratada via `publicConfig`,
 * selecionando descrição padrão ou alternativa por `CONDICAO_TEXTO`, interpolando `{{...}}`
 * com os dados do usuário e conectando `ACAO_BEFORE_ENTER` ao `dispatchTourControl`.
 */
export function buildMissionSteps(missionId, { data, derived } = {}) {
  const passosDaMissao = PASSOS_MISSOES.filter((p) => p.missaoId === missionId);
  if (!passosDaMissao.length) return [];

  const company = data?.company || {};
  const receitas = Array.isArray(data?.receitas) ? data.receitas : [];
  const precosSalvos = Array.isArray(data?.precosSalvos) ? data.precosSalvos : [];
  const clientes = Array.isArray(data?.clientes) ? data.clientes : [];
  const recibos = Array.isArray(data?.recibos) ? data.recibos : [];
  const notas = Array.isArray(data?.notas) ? data.notas : [];
  const servicos = Array.isArray(data?.servicos) ? data.servicos : [];

  const limiteValor = derived?.limite?.valor || fiscalConfig.limiteAnual;
  const acumulado = Number(derived?.acumulado || 0);
  const compDas = composicaoDAS(company.atividade, company.atividadesSecundarias);
  const valorDas = derived?.guia?.valor || compDas.total;
  const cnpjFormatado = company.cnpj ? maskCNPJ(company.cnpj) : '';
  const diaDas = fiscalConfig.diaVencimentoDAS;
  const diaDasn = String(fiscalConfig.declaracao?.diaPrazo ?? 31).padStart(2, '0');
  const mesDasn = String(fiscalConfig.declaracao?.mesPrazo ?? 5).padStart(2, '0');
  const prazoDasnLabel = `${diaDasn}/${mesDasn}`;
  const pctUsado = limiteValor > 0 ? Math.round((acumulado / limiteValor) * 100) : 0;
  const falta = Math.max(0, limiteValor - acumulado);
  const limiar70 = Math.round(limiteValor * 0.7);
  const limite20 = Math.round(limiteValor * 1.2);
  const exemploFaturamento = Math.round(limiteValor * 0.22);
  const exemploComercio = Math.round(limiteValor * 0.15);
  const exemploServicos = Math.round(limiteValor * 0.25);
  const dasExemploPadrao = fiscalConfig.salarioMinimo * fiscalConfig.aliquotaINSS + fiscalConfig.adicionalISS;

  const temCnpj = Boolean(cnpjFormatado);
  const temPrecoSalvo = precosSalvos.length > 0;
  const temReceita = receitas.length > 0 || acumulado > 0;
  const temRecibo = recibos.length > 0;
  const temNota = notas.length > 0;
  const temCliente = clientes.length > 0;
  const temServico = servicos.length > 0;
  const abaixo70 = acumulado < limiar70;

  const condicoes = {
    temcnpj: temCnpj,
    temprecosalvo: temPrecoSalvo,
    temreceita: temReceita,
    temrecibo: temRecibo,
    temnota: temNota,
    temcliente: temCliente,
    temservico: temServico,
    abaixo70,
  };

  const dasExemploTexto = compDas?.total
    ? `${money(valorDas)} (valor da sua atividade atual)`
    : `${money(dasExemploPadrao)} (exemplo de Serviços)`;

  const brutoVariaveis = {
    diaDas,
    diaVencimentoDas: diaDas,
    valorDas: money(valorDas),
    valorDasBruto: valorDas,
    dasExemploTexto,
    cnpjFormatado,
    cnpj: cnpjFormatado,
    qtdPrecosSalvos: precosSalvos.length,
    precosSalvosCount: precosSalvos.length,
    labelPrecosSalvos: precosSalvos.length === 1 ? 'preço salvo' : 'preços salvos',
    primeiroSalvoNome: precosSalvos[0]?.nome || '',
    primeiroPrecoNome: precosSalvos[0]?.nome || '',
    acumulado: money(acumulado),
    faturamentoAcumulado: money(acumulado),
    pctUsado,
    percentualUsado: pctUsado,
    limiteValor: money(limiteValor),
    limiteAnual: money(limiteValor),
    falta: money(falta),
    restante: money(falta),
    exemploFaturamento: money(exemploFaturamento),
    qtdRecibos: recibos.length,
    recibosCount: recibos.length,
    labelRecibos: recibos.length === 1 ? 'recibo registrado' : 'recibos registrados',
    qtdNotas: notas.length,
    notasCount: notas.length,
    labelNotas: notas.length === 1 ? 'nota importada' : 'notas importadas',
    qtdClientes: clientes.length,
    clientesCount: clientes.length,
    labelClientes: clientes.length === 1 ? 'cliente cadastrado' : 'clientes cadastrados',
    primeiroCliNome: clientes[0]?.nome || '',
    primeiroClienteNome: clientes[0]?.nome || '',
    qtdServicos: servicos.length,
    servicosCount: servicos.length,
    limiar70: money(limiar70),
    limite20: money(limite20),
    limiteRegra20: money(limite20),
    prazoDasnLabel,
    prazoDasn: prazoDasnLabel,
    diaDasn,
    mesDasn,
    exemploServicos: money(exemploServicos),
    exemploComercio: money(exemploComercio),
  };

  const variaveis = {};
  for (const [k, v] of Object.entries(brutoVariaveis)) {
    variaveis[k] = v;
    variaveis[normalizeLookupKey(k)] = v;
  }

  return passosDaMissao.map((passo) => {
    const usarPadrao = avaliarCondicaoPasso(passo.condicaoTexto, condicoes);
    const textoBruto =
      !usarPadrao && passo.descricaoAlternativa ? passo.descricaoAlternativa : passo.descricao;

    const acoes = parseBeforeEnterActions(passo.acaoBeforeEnter);
    const step = {
      route: passo.route,
      element: passo.element,
      ...(passo.fallbackElement ? { fallbackElement: passo.fallbackElement } : {}),
      side: passo.side || 'bottom',
      align: passo.align || 'center',
      title: interpolarTexto(passo.title, variaveis),
      description: interpolarTexto(textoBruto, variaveis),
    };

    if (acoes.length > 0) {
      step.beforeEnter = () => {
        acoes.forEach((acao) => dispatchTourControl(acao));
      };
    }

    return step;
  });
}

export function getMissionById(id) {
  return MISSIONS_CATALOG.find((m) => m.id === id) || null;
}

export function getSampleMissionsForLanding() {
  const preferidas = ['guia-das', 'preco-certo', 'recibos-notas']
    .map((id) => getMissionById(id))
    .filter(Boolean);
  const selecionadas = preferidas.length ? preferidas : MISSIONS_CATALOG.slice(0, 3);

  return selecionadas.map((m) => {
    const passos = buildMissionSteps(m.id).slice(0, 3).map(extrairResumoPasso).filter(Boolean);
    return {
      id: m.id,
      label: m.ordem ? `${m.ordem}. ${m.titulo}` : m.titulo,
      titulo: m.titulo,
      tempo: m.tempo,
      categoria: m.categoria,
      passos,
    };
  });
}
