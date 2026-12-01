/**
 * Dados de exemplo coerentes entre si (o acumulado do ano bate com a soma das receitas,
 * o limite vem da configuração etc.). Usuário de exemplo: prestador de serviços.
 */
import { makeCNPJ } from '@/lib/cnpj';
import { toISO, monthKey, daysInMonth, fromISO, todayISO, addDays } from '@/lib/dates';
import { composicaoDAS, vencimentoDAS } from './calc';
import { round2 } from '@/lib/format';
import { EXEMPLOS_PRECO_CERTO, montarPrecoSalvo } from '@/features/precoCerto/calcPrecoCerto';

export function createDemoPrecosSalvos(hoje = todayISO()) {
  return [
    { ...montarPrecoSalvo(EXEMPLOS_PRECO_CERTO.A, addDays(hoje, -5)), isExemplo: true },
    { ...montarPrecoSalvo(EXEMPLOS_PRECO_CERTO.B, addDays(hoje, -3)), isExemplo: true },
    { ...montarPrecoSalvo(EXEMPLOS_PRECO_CERTO.D, addDays(hoje, -1)), isExemplo: true },
  ];
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const DEMO_COMPANY = {
  nome: 'Lucas',
  email: 'demo@norteia.app',
  cnpj: makeCNPJ('123456780001'),
  razaoSocial: 'LUCAS SILVA 12345678900',
  nomeFantasia: 'Lucas Silva Design',
  atividade: 'design_marketing',
  atividadesSecundarias: ['fotografia_video', 'marketing_promocao'],
  dataAbertura: '2023-03-10',
};

const CLIENTES = [
  { id: 'c1', nome: 'Café do Ponto', tipo: 'empresa', doc: makeCNPJ('334455660001'), email: 'contato@cafedoponto.com.br', telefone: '(11) 98888-1020', cidade: 'São Paulo' },
  { id: 'c2', nome: 'Dra. Camila Rocha', tipo: 'pessoa', doc: '', email: 'camila.rocha@email.com', telefone: '(11) 97777-2030', cidade: 'São Paulo' },
  { id: 'c3', nome: 'Studio Pilates Equilíbrio', tipo: 'empresa', doc: makeCNPJ('556677880001'), email: 'ola@studioequilibrio.com.br', telefone: '', cidade: 'Santo André' },
  { id: 'c4', nome: 'Mercadinho Bom Preço', tipo: 'empresa', doc: makeCNPJ('778899000001'), email: '', telefone: '(11) 96666-4050', cidade: 'São Paulo' },
  { id: 'c5', nome: 'Ana Paula Ferreira', tipo: 'pessoa', doc: '', email: 'anapaula@email.com', telefone: '', cidade: 'Osasco' },
  { id: 'c6', nome: 'Escola Pequeno Saber', tipo: 'empresa', doc: makeCNPJ('990011220001'), email: 'secretaria@pequenosaber.com.br', telefone: '(11) 95555-6070', cidade: 'São Paulo' },
];

const SERVICOS_POR_CLIENTE = {
  c1: ['Cardápio digital', 'Posts para redes sociais', 'Arte para promoção'],
  c2: ['Identidade visual', 'Cartão de visita', 'Arte para redes'],
  c3: ['Gestão de redes sociais', 'Calendário de posts'],
  c4: ['Material gráfico', 'Encarte de ofertas', 'Placas e banners'],
  c5: ['Convite digital', 'Logo para ateliê'],
  c6: ['Site institucional', 'Material de matrícula'],
};

const ALVO_MENSAL = [3900, 4200, 4650, 4400, 5100, 4800, 5300, 4950, 5100, 4800, 5000, 5400];

const DESPESAS_FIXAS = [
  { descricao: 'Assinatura de software de design', categoria: 'Software e assinaturas', valor: 124.0, dia: 5, origem: 'cnpj' },
  { descricao: 'Internet do escritório', categoria: 'Internet e telefone', valor: 109.9, dia: 10, origem: 'pessoal' },
  { descricao: 'Plano de celular', categoria: 'Internet e telefone', valor: 59.9, dia: 12, origem: 'cnpj' },
];

export function createDemoData(company = DEMO_COMPANY, hoje = todayISO()) {
  const rand = rng(20261029);
  const now = fromISO(hoje);
  const ano = now.getFullYear();
  const mesAtual = now.getMonth();
  const receitas = [];
  const despesas = [];
  const notas = [];
  const servicos = [];
  let numeroNota = 87;
  let k = 0;

  for (let m = 0; m <= mesAtual; m++) {
    const dim = daysInMonth(ano, m);
    const ultimoDia = m === mesAtual ? now.getDate() : dim;
    let alvo = ALVO_MENSAL[m];
    if (m === mesAtual) alvo = Math.round((alvo * ultimoDia) / dim / 50) * 50;
    const partes = 3 + Math.floor(rand() * 2);
    let restante = alvo;
    for (let p = 0; p < partes; p++) {
      const cli = CLIENTES[Math.floor(rand() * CLIENTES.length)];
      const nomes = SERVICOS_POR_CLIENTE[cli.id];
      const desc = nomes[Math.floor(rand() * nomes.length)];
      const valor = p === partes - 1 ? restante : Math.round((alvo / partes) * (0.7 + rand() * 0.5) / 50) * 50;
      restante -= valor;
      const dia = Math.min(ultimoDia, Math.max(1, Math.round(((p + 1) / (partes + 0.3)) * ultimoDia)));
      const data = toISO(new Date(ano, m, dia));
      const id = `r${++k}`;
      const aReceber = m === mesAtual && p >= partes - 2;
      const origem = rand() < 0.15 ? 'pessoal' : rand() < 0.1 ? 'nao_sei' : 'cnpj';
      let notaId = null;
      if (cli.tipo === 'empresa' && !aReceber) {
        notaId = `n${numeroNota}`;
        notas.push({ id: notaId, numero: String(numeroNota++), data, clienteId: cli.id, descricao: desc, valor, situacao: 'emitida', origemRegistro: 'importada', receitaId: id });
      }
      receitas.push({ id, data, valor, descricao: desc, clienteId: cli.id, situacao: aReceber ? 'a_receber' : 'recebida', origem, formaPagamento: ['PIX', 'Dinheiro', 'Crédito', 'Débito'][p % 4], notaId, comprovanteId: null });
      if (m === mesAtual) {
        servicos.push({ id: `s-${id}`, titulo: desc, clienteId: cli.id, valor, prazo: data, situacao: 'concluido', dataConclusao: data });
      }
    }
    // Despesas
    for (const f of DESPESAS_FIXAS) {
      if (f.dia > ultimoDia) continue;
      despesas.push({ id: `d${++k}`, data: toISO(new Date(ano, m, f.dia)), valor: f.valor, descricao: f.descricao, categoria: f.categoria, situacao: 'paga', origem: f.origem, comprovanteId: null });
    }
    // DAS pago (competência anterior) como despesa de imposto
    const venc = m === 0 ? vencimentoDAS(ano - 1, 11) : vencimentoDAS(ano, m - 1);
    if (venc <= hoje && venc.slice(0, 7) === monthKey(ano, m)) {
      despesas.push({ id: `d${++k}`, data: addDays(venc, -2), valor: composicaoDAS('servicos').total, descricao: 'DAS do MEI', categoria: 'Impostos e taxas', situacao: 'paga', origem: 'cnpj', comprovanteId: null });
    }
    if (rand() < 0.6 && 18 <= ultimoDia) {
      despesas.push({ id: `d${++k}`, data: toISO(new Date(ano, m, 18)), valor: round2(40 + rand() * 120), descricao: rand() < 0.5 ? 'Transporte para reunião com cliente' : 'Impressão de provas', categoria: rand() < 0.5 ? 'Transporte' : 'Material de trabalho', situacao: 'paga', origem: rand() < 0.4 ? 'pessoal' : 'cnpj', comprovanteId: null });
    }
  }

  // Serviços em andamento
  servicos.unshift(
    { id: 's1', titulo: 'Cardápio digital', clienteId: 'c1', valor: 450, prazo: addDays(hoje, 1), situacao: 'andamento' },
    { id: 's2', titulo: 'Identidade visual', clienteId: 'c2', valor: 1200, prazo: addDays(hoje, -1), situacao: 'nota_pendente' },
    { id: 's3', titulo: 'Gestão de redes sociais', clienteId: 'c3', valor: 800, prazo: addDays(hoje, 6), situacao: 'orcamento' },
    { id: 's4', titulo: 'Site institucional', clienteId: 'c6', valor: 2400, prazo: addDays(hoje, 20), situacao: 'aguardando' },
  );

  // Pagamentos do DAS: todo o ano anterior e o ano atual até a competência anterior à atual
  const dasPagamentos = {};
  for (let y = ano - 1; y <= ano; y++) {
    for (let m = 0; m < 12; m++) {
      const venc = vencimentoDAS(y, m);
      if (venc < hoje && (y < ano || m < mesAtual)) {
        dasPagamentos[monthKey(y, m)] = { dataPagamento: addDays(venc, -2), comprovanteId: null, isExemplo: true };
      }
    }
  }

  // Recibos de exemplo realistas (Seção 7)
  const recibos = [
    {
      id: 'rec_0001',
      numero: 1,
      situacao: 'emitido',
      motivoCancelamento: null,
      data: addDays(hoje, -4),
      cidade: 'São Paulo',
      clienteId: 'c1',
      clienteNome: 'Café do Ponto',
      nomePagador: 'Café do Ponto',
      docPagador: makeCNPJ('334455660001'),
      clienteDoc: makeCNPJ('334455660001'),
      telefonePagador: '(11) 98888-1020',
      emailPagador: 'contato@cafedoponto.com.br',
      descricao: 'Bolo de pote, 10 unidades',
      valor: 100.0,
      tipo: 'total',
      formaPagamento: 'Pix',
      pronomeRecebimento: 'recebemos',
      assinatura: { tipo: 'digitada', imagem: null },
      receitaId: null,
      historicoEnvios: [{ canal: 'whatsapp', data: addDays(hoje, -4) }],
      createdAt: addDays(hoje, -4),
      updatedAt: addDays(hoje, -4),
    },
    {
      id: 'rec_0002',
      numero: 2,
      situacao: 'emitido',
      motivoCancelamento: null,
      data: addDays(hoje, -1),
      cidade: 'São Paulo',
      clienteId: 'c5',
      clienteNome: 'Ana Paula Ferreira',
      nomePagador: 'Ana Paula Ferreira',
      docPagador: '',
      clienteDoc: '',
      telefonePagador: '',
      emailPagador: 'anapaula@email.com',
      descricao: 'Corte de cabelo',
      valor: 37.5,
      tipo: 'total',
      formaPagamento: 'Dinheiro',
      pronomeRecebimento: 'recebi',
      assinatura: { tipo: 'digitada', imagem: null },
      receitaId: null,
      historicoEnvios: [],
      createdAt: addDays(hoje, -1),
      updatedAt: addDays(hoje, -1),
    },
  ];

  return {
    company: { ...DEMO_COMPANY, ...company, inicioAcompanhamento: `${ano - 1}-01` },
    clientes: CLIENTES.map((c) => ({ ...c, isExemplo: true })),
    receitas: receitas.map((r) => ({ ...r, isExemplo: true })),
    despesas: despesas.map((d) => ({ ...d, isExemplo: true })),
    notas: notas.map((n) => ({ ...n, isExemplo: true })),
    recibos: recibos.map((rec) => ({ ...rec, isExemplo: true })),
    servicos: servicos.map((s) => ({ ...s, isExemplo: true })),
    dasPagamentos,
    declaracoes: [{ ano: ano - 1, receitaTotal: 52780, teveEmpregado: false, situacao: 'enviada', dataEnvio: `${ano}-04-14`, reciboId: null, isExemplo: true }],
    orientacoes: {},
    checklist: {},
    notificacoesLidas: [],
    proximosPassosDispensados: [],
    preferencias: { avisos: { das: true, declaracao: true, limite: true, dicas: true }, calendarioBaixadoEm: null },
    importacoes: [],
    leads: [],
    precosSalvos: createDemoPrecosSalvos(hoje),
  };
}

export function createEmptyData(company) {
  const hoje = todayISO();
  return {
    company: { ...company, inicioAcompanhamento: hoje.slice(0, 7) },
    clientes: [],
    receitas: [],
    despesas: [],
    notas: [],
    recibos: [],
    servicos: [],
    dasPagamentos: {},
    declaracoes: [],
    orientacoes: {},
    checklist: {},
    notificacoesLidas: [],
    proximosPassosDispensados: [],
    preferencias: { avisos: { das: true, declaracao: true, limite: true, dicas: true }, calendarioBaixadoEm: null },
    importacoes: [],
    leads: [],
    precosSalvos: [],
  };
}

