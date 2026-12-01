/**
 * Seletores derivados: tudo que as telas mostram é calculado a partir dos dados + configuração.
 */
import { fiscalConfig as cfg } from './fiscalConfig';
import {
  guiaAtual, guiasDoAno, limiteDoAno, receitasDoAno, somaValores, zonaDoLimite, projecaoDoAno,
  resultadoMes, doMes, projecaoMes, declaracaoEmFoco, diasAte,
} from './calc';
import { todayISO, yearOf, monthKeyOf, MESES, fmtDayMonth, fromISO } from '@/lib/dates';
import { money, pct } from '@/lib/format';

export function derive(data, hoje = todayISO()) {
  const { company, receitas, despesas, clientes, servicos, notas, dasPagamentos, declaracoes, preferencias } = data;
  const ano = yearOf(hoje);
  const mk = monthKeyOf(hoje);
  const clienteById = Object.fromEntries(clientes.map((c) => [c.id, c]));

  // Limite
  const limite = limiteDoAno(company, ano);
  const acumulado = somaValores(receitasDoAno(receitas, ano));
  const usado = limite.valor ? acumulado / limite.valor : 0;
  const zona = zonaDoLimite(usado);
  const projecao = projecaoDoAno(receitas, company, hoje);

  // Mês
  const mes = resultadoMes(receitas, despesas, mk);
  const receitasMes = doMes(receitas, mk);
  const aReceber = receitas.filter((r) => r.situacao === 'a_receber');
  const servicosConcluidosMes = servicos.filter((s) => s.situacao === 'concluido' && s.dataConclusao && monthKeyOf(s.dataConclusao) === mk);
  const servicosAtivos = servicos.filter((s) => s.situacao !== 'concluido');

  // DAS
  const guiasAno = guiasDoAno(ano, dasPagamentos, company, hoje);
  const guiasAnoAnterior = guiasDoAno(ano - 1, dasPagamentos, company, hoje);
  const guiasAbertas = [...guiasAnoAnterior, ...guiasAno].filter(
    (g) => g.status === 'aberta' || g.status === 'atrasada',
  );
  const guiasAtrasadas = guiasAbertas.filter((g) => g.status === 'atrasada');
  const guia = guiaAtual(company, dasPagamentos, hoje);
  const diasParaVencer = guia ? diasAte(guia.vencimento, hoje) : null;

  // Declaração
  const dec = declaracaoEmFoco(hoje);
  const decEnviada = declaracoes.find((d) => d.ano === dec.ano && d.situacao === 'enviada');
  const diasDeclaracao = diasAte(dec.prazo, hoje);
  const declaracaoDestaque = dec.periodoAberto && !decEnviada && diasDeclaracao <= cfg.declaracao.diasDestaqueInicio + 90;

  const colecoesExemplo = [
    clientes,
    receitas,
    despesas,
    notas,
    data.recibos || [],
    servicos,
    declaracoes,
    data.precosSalvos || [],
  ];
  const totalItensExemplo =
    colecoesExemplo.reduce(
      (acc, lista) => acc + (Array.isArray(lista) ? lista.filter((item) => item?.isExemplo === true).length : 0),
      0,
    ) + Object.values(dasPagamentos || {}).filter((item) => item?.isExemplo === true).length;

  const base = {
    hoje, ano, mk, limite, acumulado, usado, zona, projecao, mes, receitasMes, aReceber,
    servicosConcluidosMes, servicosAtivos, guia, guiasAbertas, guiasAtrasadas, diasParaVencer,
    dec, decEnviada, diasDeclaracao, declaracaoDestaque, clienteById,
    totalItensExemplo, temDadosExemplo: totalItensExemplo > 0,
  };

  const orientacoes = orientacoesAtivas(data, base);
  return {
    ...base,
    orientacoes,
    proximosPassos: proximosPassos(data, base),
    notificacoes: notificacoes(data, base, orientacoes),
    checklist: checklistMes(data, base),
    preferencias,
  };
}

/* ------------------------- Catálogo de orientações ------------------------ */
export function orientacoesAtivas(data, d) {
  const { despesas, receitas, clientes, notas, importacoes, preferencias, orientacoes: estado } = data;
  const avisos = preferencias?.avisos || {};
  const out = [];
  const despMes = doMes(despesas, d.mk);
  const recMes = doMes(receitas, d.mk);

  if (avisos.das !== false && d.guia && d.guia.status !== 'paga' && d.diasParaVencer !== null && d.diasParaVencer <= 5) {
    const atrasada = d.guia.status === 'atrasada';
    out.push({
      id: `das-${d.guia.key}`, tipo: 'das', gravidade: atrasada ? 'risco' : 'atencao',
      titulo: atrasada ? 'Seu DAS está atrasado' : `Seu DAS vence ${d.diasParaVencer === 0 ? 'hoje' : d.diasParaVencer === 1 ? 'amanhã' : `em ${d.diasParaVencer} dias`}`,
      texto: atrasada ? 'Gere a guia atualizada no site oficial e pague o quanto antes. O passo a passo ajuda.' : `A guia de ${MESES[d.guia.m]} vence em ${fmtDayMonth(d.guia.vencimento)}. Leva poucos minutos para gerar e pagar.`,
      acao: { label: 'Abrir passo a passo', to: '/das?aba=guia' },
    });
  }
  if (avisos.dicas !== false && despMes.some((x) => x.origem === 'pessoal')) {
    out.push({ id: `desp-pessoal-${d.mk}`, tipo: 'despesa_pessoal', gravidade: 'info', titulo: 'Despesa paga pela conta pessoal', texto: 'Pagar pelo CNPJ ajuda a separar o que é da empresa e a comprovar suas despesas.', acao: { label: 'Saiba mais', to: '/assistente/separar-contas' } });
  }
  if (avisos.dicas !== false && recMes.some((x) => x.origem === 'pessoal')) {
    out.push({ id: `rec-pessoal-${d.mk}`, tipo: 'receita_pessoal', gravidade: 'info', titulo: 'Receita recebida na conta pessoal', texto: 'Receber pela conta do CNPJ deixa o controle do seu limite mais claro.', acao: { label: 'Saiba mais', to: '/assistente/separar-contas' } });
  }
  const extratoPessoal = (importacoes || []).find((i) => i.tipo === 'extrato' && i.conta === 'pessoal' && i.entradas > 0 && monthKeyOf(i.data) === d.mk);
  if (avisos.dicas !== false && extratoPessoal) {
    out.push({ id: `extrato-pessoal-${d.mk}`, tipo: 'extrato_pessoal', gravidade: 'info', titulo: 'Entradas do negócio na conta pessoal', texto: 'Você importou um extrato com entradas na conta pessoal. Usar a conta do CNPJ para o negócio facilita separar o que é seu e o que é da empresa.', acao: { label: 'Ver lançamentos', to: '/financeiro' } });
  }
  const semComprovante = [...despMes, ...recMes].filter((x) => !x.comprovanteId).length;
  if (avisos.dicas !== false && semComprovante > 0) {
    out.push({ id: `comprovante-${d.mk}`, tipo: 'sem_comprovante', gravidade: 'info', titulo: `${semComprovante} ${semComprovante === 1 ? 'lançamento' : 'lançamentos'} sem comprovante`, texto: 'Guarde o comprovante: ele ajuda se você precisar comprovar algo depois.', acao: { label: 'Ver lançamentos', to: '/financeiro' } });
  }
  const diaDoMes = fromISO(d.hoje).getDate();
  if (avisos.dicas !== false && recMes.length === 0 && despMes.length === 0 && diaDoMes >= 10) {
    out.push({ id: `sem-lanc-${d.mk}`, tipo: 'mes_sem_lancamento', gravidade: 'info', titulo: 'Nenhum lançamento este mês', texto: 'Mesmo sem faturar, o DAS do mês continua devido. Registre se houve movimento.', acao: { label: 'Registrar movimentação', to: '/financeiro?registrar=1' } });
  }
  if (avisos.dicas !== false && clientes.some((c) => c.tipo === 'empresa')) {
    out.push({ id: 'cliente-empresa', tipo: 'cliente_empresa', gravidade: 'info', titulo: 'Clientes empresa pedem nota fiscal', texto: 'Para clientes empresa, a nota fiscal é necessária. Veja o passo a passo oficial.', acao: { label: 'Ver guia da NFS-e', to: '/notas?aba=guia' } });
  }
  const notaImportadaMes = (notas || []).some((n) => monthKeyOf(n.data) === d.mk);
  if (avisos.dicas !== false && !notaImportadaMes && diaDoMes >= 5) {
    out.push({ id: `sem-nota-${d.mk}`, tipo: 'sem_nota_mes', gravidade: 'info', titulo: 'Nenhuma nota importada este mês', texto: 'Importe o XML ou PDF das notas que você emitiu: a receita é lançada e o limite fica certo, sem digitar.', acao: { label: 'Importar nota', to: '/notas?aba=notas&importar=1' } });
  }
  if (avisos.das !== false && !preferencias?.calendarioBaixadoEm) {
    out.push({ id: 'calendario', tipo: 'calendario', gravidade: 'info', titulo: 'Seus lembretes ainda não estão no seu calendário', texto: 'Baixe um arquivo com os vencimentos do DAS e o prazo da declaração e adicione ao calendário que você já usa.', acao: { label: 'Adicionar ao meu calendário', acaoId: 'baixar-calendario' } });
  }
  const pctAtencao = Math.round(cfg.zonas.atencao * 100);
  const pctLimite = Math.round(cfg.zonas.limite * 100);
  const pctCritico = 95;
  if (avisos.limite !== false && d.usado >= cfg.zonas.atencao) {
    const faixa = d.usado >= cfg.zonas.limite ? pctLimite : d.usado >= 0.95 ? pctCritico : pctAtencao;
    const textos = {
      [pctAtencao]: `Você já usou ${pct(d.usado)} do limite do ano. Acompanhe de perto e planeje os próximos meses.`,
      [pctCritico]: 'Você está muito perto do limite anual. Converse com um contador antes de aceitar novos serviços grandes.',
      [pctLimite]: 'Você passou do limite anual do MEI. Há regras específicas para cada situação; fale com um contador para saber o que fazer.',
    };
    out.push({ id: `limite-${faixa}-${d.ano}`, tipo: 'limite', gravidade: faixa === pctAtencao ? 'atencao' : 'risco', titulo: `Limite anual: faixa de ${faixa}%`, texto: textos[faixa], acao: { label: 'Falar com um contador', acaoId: 'lead-contador' }, provisorio: true, limite: true });
  }
  if (avisos.declaracao !== false && d.declaracaoDestaque) {
    out.push({ id: `dasn-${d.dec.ano}`, tipo: 'declaracao', gravidade: d.diasDeclaracao <= 15 ? 'atencao' : 'info', titulo: `Declaração anual de ${d.dec.ano}`, texto: `O prazo vai até ${fmtDayMonth(d.dec.prazo)}. Que tal começar a preparação agora?`, acao: { label: 'Preparar declaração', to: '/declaracao' } });
  }

  return out.filter((o) => estado?.[o.id] !== 'entendi' && estado?.[`tipo:${o.tipo}`] !== 'nunca');
}

/* ----------------------------- Próximos passos ---------------------------- */
function proximosPassos(data, d) {
  const passos = [];
  const { servicos, despesas, importacoes, preferencias, notas, clientes } = data;
  if (d.guia && (d.guia.status === 'aberta' || d.guia.status === 'atrasada')) {
    passos.push({ id: `das-${d.guia.key}`, icone: 'das', texto: `Pagar o DAS de ${MESES[d.guia.m]}`, apoio: d.guia.status === 'atrasada' ? 'Guia atrasada' : `Vence em ${fmtDayMonth(d.guia.vencimento)}`, acao: { label: 'Pagar', to: '/das?aba=guia' }, tone: d.guia.status === 'atrasada' ? 'risk' : 'warn' });
  }
  for (const s of servicos.filter((x) => x.situacao === 'nota_pendente').slice(0, 1)) {
    const cli = d.clienteById[s.clienteId];
    passos.push({ id: `nota-${s.id}`, icone: 'nota', texto: `Emitir recibo para ${cli?.nome || 'um cliente'}`, apoio: `${s.titulo} · ${money(s.valor)}`, acao: { label: 'Novo recibo', to: `/notas?novo=1&servico=${s.id}` } });
  }
  if (d.declaracaoDestaque) passos.push({ id: `dasn-${d.dec.ano}`, icone: 'declaracao', texto: `Preparar a declaração de ${d.dec.ano}`, apoio: `Prazo: ${fmtDayMonth(d.dec.prazo)}`, acao: { label: 'Começar', to: '/declaracao' } });
  const notaMes = (notas || []).some((n) => monthKeyOf(n.data) === d.mk);
  if (!notaMes && clientes.some((c) => c.tipo === 'empresa')) passos.push({ id: `importar-nota-${d.mk}`, icone: 'nota', texto: 'Importar a nota do cliente', apoio: 'Arquivo XML ou PDF lido no navegador', acao: { label: 'Importar', to: '/notas?aba=notas&importar=1' } });
  const extratoMes = (importacoes || []).some((i) => i.tipo === 'extrato' && monthKeyOf(i.data) === d.mk);
  if (!extratoMes) passos.push({ id: `extrato-${d.mk}`, icone: 'extrato', texto: 'Importar extrato do mês', apoio: 'Arquivo OFX ou CSV do seu banco', acao: { label: 'Importar', to: '/financeiro?importar=1' } });
  if (!preferencias?.calendarioBaixadoEm) passos.push({ id: 'calendario', icone: 'calendario', texto: 'Adicionar lembretes ao calendário', apoio: 'DAS e declaração no seu calendário', acao: { label: 'Baixar', acaoId: 'baixar-calendario' } });
  if (doMes(despesas, d.mk).length === 0) passos.push({ id: `despesas-${d.mk}`, icone: 'despesa', texto: 'Registrar as despesas do mês', apoio: 'Em poucos toques', acao: { label: 'Registrar', to: '/financeiro?registrar=despesa' } });
  const dispensados = new Set(data.proximosPassosDispensados || []);
  return passos.filter((p) => !dispensados.has(p.id)).slice(0, 3);
}

/* ------------------------------ Notificações ------------------------------ */
function notificacoes(data, d, orientacoes) {
  const lidas = new Set(data.notificacoesLidas || []);
  const list = orientacoes
    .filter((o) => ['das', 'limite', 'declaracao', 'despesa_pessoal', 'receita_pessoal', 'extrato_pessoal'].includes(o.tipo))
    .map((o) => ({ id: o.id, titulo: o.titulo, texto: o.texto, gravidade: o.gravidade, to: o.acao?.to || '/saude' }));
  return list.map((n) => ({ ...n, lida: lidas.has(n.id) }));
}

/* ---------------------------- Checklist do mês ---------------------------- */
export const CHECKLIST_ITENS = [
  { id: 'das', label: 'DAS pago' },
  { id: 'receitas', label: 'Receitas registradas' },
  { id: 'despesas', label: 'Despesas registradas' },
  { id: 'comprovantes', label: 'Comprovantes guardados' },
  { id: 'notas', label: 'Notas em dia' },
];

function checklistMes(data, d) {
  const recMes = doMes(data.receitas, d.mk);
  const despMes = doMes(data.despesas, d.mk);
  const guiaVenceNesteMes = guiasDoAno(d.ano, data.dasPagamentos, data.company, d.hoje).concat(guiasDoAno(d.ano - 1, data.dasPagamentos, data.company, d.hoje)).find((g) => g.vencimento.slice(0, 7) === d.mk);
  const empresaIds = new Set(data.clientes.filter((c) => c.tipo === 'empresa').map((c) => c.id));
  const auto = {
    das: guiaVenceNesteMes ? guiaVenceNesteMes.pago : false,
    receitas: recMes.length > 0,
    despesas: despMes.length > 0,
    comprovantes: recMes.length + despMes.length > 0 && [...recMes, ...despMes].every((x) => x.comprovanteId),
    notas: recMes.filter((r) => empresaIds.has(r.clienteId) && r.situacao === 'recebida').every((r) => r.notaId),
  };
  const manual = data.checklist?.[d.mk] || {};
  return CHECKLIST_ITENS.map((i) => ({ ...i, auto: auto[i.id], feito: manual[i.id] ?? auto[i.id] }));
}

export { money };

