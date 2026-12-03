/** Cálculos fiscais e financeiros — sempre a partir da configuração vinda da API e dos dados do usuário. */
import { fiscalConfig as cfg, ATIVIDADES } from './publicConfig';
import { toISO, fromISO, monthKey, monthKeyOf, yearOf, daysInMonth, todayISO, daysBetween } from '@/lib/dates';
import { round2 } from '@/lib/format';

export const STATUS_SERVICO = {
  orcamento: { label: 'Orçamento enviado', tone: 'warn' },
  aguardando: { label: 'Aguardando aprovação', tone: 'warn' },
  andamento: { label: 'Em andamento', tone: 'info' },
  nota_pendente: { label: 'Nota pendente', tone: 'warn' },
  concluido: { label: 'Concluído', tone: 'pos' },
};

/* ---------------------------------- DAS ---------------------------------- */
export function composicaoDAS(atividade = 'servicos', atividadesSecundarias = []) {
  const lista = [atividade, ...(Array.isArray(atividadesSecundarias) ? atividadesSecundarias : [])].filter(Boolean);
  const regimes = lista.map((id) => {
    const item = ATIVIDADES.find((a) => a.id === id);
    return item?.regime || (id === 'comercio' ? 'comercio_industria' : 'servicos');
  });

  const temComercio = regimes.some((r) => r === 'comercio_industria' || r === 'ambos');
  const temServicos = regimes.some((r) => r === 'servicos' || r === 'ambos');

  const regime = temComercio && temServicos ? 'ambos' : temComercio ? 'comercio_industria' : 'servicos';
  const inss = round2(cfg.salarioMinimo * cfg.aliquotaINSS);
  const iss = regime === 'servicos' || regime === 'ambos' ? cfg.adicionalISS : 0;
  const icms = regime === 'comercio_industria' || regime === 'ambos' ? cfg.adicionalICMS : 0;
  const sigla =
    iss > 0 && icms > 0 ? 'INSS + ICMS + ISS' : icms > 0 ? 'INSS + ICMS' : 'INSS + ISS';
  return { inss, iss, icms, regime, sigla, total: round2(inss + iss + icms) };
}

function ajustarDiaUtil(date) {
  if (cfg.ajusteDiaNaoUtil === 'nenhum') return date;
  const d = new Date(date);
  const step = cfg.ajusteDiaNaoUtil === 'anterior' ? -1 : 1;
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + step);
  return d;
}

/** Vencimento da competência (y, m 0-11): dia 20 do mês seguinte, ajustado se cair em fim de semana. */
export function vencimentoDAS(y, m) {
  const d = new Date(y, m + 1, cfg.diaVencimentoDAS);
  return toISO(ajustarDiaUtil(d));
}

export function statusDAS({ y, m, pago }, hoje = todayISO()) {
  if (pago) return 'paga';
  const inicio = toISO(new Date(y, m, 1));
  if (hoje < inicio) return 'futura';
  return hoje > vencimentoDAS(y, m) ? 'atrasada' : 'aberta';
}

export const DAS_STATUS = {
  futura: { label: 'Futura', tone: 'neutral' },
  aberta: { label: 'Em aberto', tone: 'warn' },
  paga: { label: 'Paga', tone: 'pos' },
  atrasada: { label: 'Atrasada', tone: 'risk' },
  sem_registro: { label: 'Sem registro', tone: 'neutral' },
};

/** Lista as 12 guias do ano. */
export function guiasDoAno(ano, pagamentos = {}, company, hoje = todayISO()) {
  const valor = composicaoDAS(company?.atividade, company?.atividadesSecundarias).total;
  const aberturaKey = company?.dataAbertura ? monthKeyOf(company.dataAbertura) : null;
  return Array.from({ length: 12 }, (_, m) => {
    const key = monthKey(ano, m);
    const pg = pagamentos[key];
    const g = { key, y: ano, m, valor, vencimento: vencimentoDAS(ano, m), pago: !!pg, dataPagamento: pg?.dataPagamento || null, comprovanteId: pg?.comprovanteId || null };
    g.status = statusDAS(g, hoje);
    // Antes de começar a usar a plataforma não sabemos se a guia foi paga: não tratamos como atraso.
    if (!g.pago && company?.inicioAcompanhamento && key < company.inicioAcompanhamento && g.status === 'atrasada') g.status = 'sem_registro';
    g.antesDaAbertura = aberturaKey ? key < aberturaKey : false;
    return g;
  }).filter((g) => !g.antesDaAbertura);
}

/** Guia que merece atenção agora: a mais antiga atrasada, senão a em aberto. */
export function guiaAtual(company, pagamentos, hoje = todayISO()) {
  const y = yearOf(hoje);
  const all = [...guiasDoAno(y - 1, pagamentos, company, hoje), ...guiasDoAno(y, pagamentos, company, hoje)];
  return all.find((g) => g.status === 'atrasada') || all.find((g) => g.status === 'aberta') || all.find((g) => g.status === 'futura') || null;
}

/* -------------------------------- LIMITE --------------------------------- */
export function limiteDoAno(company, ano) {
  if (company?.dataAbertura && yearOf(company.dataAbertura) === ano) {
    const meses = 12 - fromISO(company.dataAbertura).getMonth();
    return { valor: cfg.limiteMensalAbertura * meses, proporcional: true, meses };
  }
  return { valor: cfg.limiteAnual, proporcional: false, meses: 12 };
}

export const receitasDoAno = (receitas, ano) => receitas.filter((r) => yearOf(r.data) === ano);
export const somaValores = (list) => round2(list.reduce((a, r) => a + (Number(r.valor) || 0), 0));

export function zonaDoLimite(pctUsado) {
  if (pctUsado >= cfg.zonas.limite) return 'limite';
  if (pctUsado >= cfg.zonas.atencao) return 'atencao';
  return 'segura';
}
export const ZONAS = {
  segura: { label: 'Zona segura', tone: 'pos' },
  atencao: { label: 'Atenção', tone: 'warn' },
  limite: { label: 'Limite', tone: 'risk' },
};

/** Receita por mês (0-11) do ano informado. */
export function receitaMensal(receitas, ano) {
  const arr = Array(12).fill(0);
  for (const r of receitasDoAno(receitas, ano)) arr[fromISO(r.data).getMonth()] += Number(r.valor) || 0;
  return arr.map(round2);
}

/**
 * Projeção do ano: meses completos + mês atual (o maior entre o realizado e a média) + média nos meses restantes.
 * `planejado` (opcional): valores mensais informados no simulador para os meses futuros.
 */
export function projecaoDoAno(receitas, company, hoje = todayISO(), planejado = null) {
  const ano = yearOf(hoje);
  const mesAtual = fromISO(hoje).getMonth();
  const porMes = receitaMensal(receitas, ano);
  const inicio = company?.dataAbertura && yearOf(company.dataAbertura) === ano ? fromISO(company.dataAbertura).getMonth() : 0;
  const completos = porMes.slice(inicio, mesAtual);
  const somaCompletos = completos.reduce((a, b) => a + b, 0);
  const media = completos.length ? somaCompletos / completos.length : porMes[mesAtual];
  const serie = porMes.map((v, i) => {
    if (i < inicio) return 0;
    if (i < mesAtual) return v;
    if (planejado && planejado[i] != null && i > mesAtual) return planejado[i];
    if (i === mesAtual) return planejado && planejado[i] != null ? Math.max(v, planejado[i]) : Math.max(v, media);
    return media;
  });
  const total = round2(serie.reduce((a, b) => a + b, 0));
  const limite = limiteDoAno(company, ano).valor;
  let acumulado = 0;
  let mesEstouro = null;
  serie.forEach((v, i) => {
    acumulado += v;
    if (mesEstouro === null && acumulado > limite) mesEstouro = i;
  });
  return { media: round2(media), total, serie: serie.map(round2), mesEstouro, limite };
}

/* ------------------------------ FINANCEIRO ------------------------------- */
export const doMes = (list, key) => list.filter((x) => monthKeyOf(x.data) === key);

export function resultadoMes(receitas, despesas, key) {
  const entradas = somaValores(doMes(receitas, key));
  const saidas = somaValores(doMes(despesas, key));
  return { entradas, saidas, resultado: round2(entradas - saidas) };
}

export function ultimosMeses(n, hoje = todayISO()) {
  const d = fromISO(hoje);
  return Array.from({ length: n }, (_, i) => {
    const dt = new Date(d.getFullYear(), d.getMonth() - (n - 1 - i), 1);
    return { key: monthKey(dt.getFullYear(), dt.getMonth()), y: dt.getFullYear(), m: dt.getMonth() };
  });
}

export function projecaoMes(valorAteHoje, hoje = todayISO()) {
  const d = fromISO(hoje);
  const total = daysInMonth(d.getFullYear(), d.getMonth());
  return round2((valorAteHoje / Math.max(d.getDate(), 1)) * total);
}

/* ------------------------------ DECLARAÇÃO ------------------------------- */
/** Qual declaração está em foco: entre jan e o prazo, a do ano anterior; depois, a do ano corrente (preparação). */
export function declaracaoEmFoco(hoje = todayISO()) {
  const y = yearOf(hoje);
  const prazoEsteAno = toISO(new Date(y, cfg.declaracao.mesPrazo - 1, cfg.declaracao.diaPrazo));
  if (hoje <= prazoEsteAno) return { ano: y - 1, prazo: prazoEsteAno, periodoAberto: true };
  return { ano: y, prazo: toISO(new Date(y + 1, cfg.declaracao.mesPrazo - 1, cfg.declaracao.diaPrazo)), periodoAberto: false };
}

export const diasAte = (iso, hoje = todayISO()) => daysBetween(hoje, iso);
