/**
 * CONFIGURAÇÃO FISCAL — arquivo único com todos os valores regulatórios.
 * Valores levantados em outubro de 2026. CONFIRMAR antes de publicar e a cada ano
 * (o DAS acompanha o salário mínimo; o limite pode mudar por lei).
 * Nenhum valor regulatório deve ser escrito direto nas telas.
 */
export const fiscalConfig = {
  anoReferencia: 2026,
  salarioMinimo: 1621,
  aliquotaINSS: 0.05, // 5% do salário mínimo
  adicionalISS: 5, // serviços
  adicionalICMS: 1, // comércio e indústria
  limiteAnual: 81000,
  limiteMensalAbertura: 6750, // ano de abertura: proporcional por mês de atividade
  diaVencimentoDAS: 20, // vence no dia 20 do mês seguinte à competência
  ajusteDiaNaoUtil: 'proximo', // 'proximo' | 'anterior' | 'nenhum' — a confirmar
  avisosDiasAntes: [5, 1],
  declaracao: { mesPrazo: 5, diaPrazo: 31, diasDestaqueInicio: 60 },
  zonas: { atencao: 0.8, limite: 1 },
  tamanhoMaxComprovanteMB: 5,
  textos: {
    obrigatoriedadeNFSe:
      'A emissão de nota fiscal em todos os serviços, inclusive para pessoa física, está prevista para 2027 (a confirmar). Hoje ela já é necessária quando o cliente é uma empresa.',
  },
  // Links oficiais (confirmar antes de publicar)
  links: {
    pgmei: 'https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao',
    emissorNacional: 'https://www.nfse.gov.br/EmissorNacional',
    dasnSimei: 'https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/dasnsimei.app/Identificacao',
    parcelamento: 'https://www.gov.br/empresas-e-negocios/pt-br/empreendedor',
    regrasMei: 'https://www.gov.br/empresas-e-negocios/pt-br/empreendedor',
  },
};

export const ATIVIDADES = [
  { id: 'servicos', label: 'Prestação de serviços (geral)', regime: 'servicos' },
  { id: 'alimentos_producao', label: 'Produção de alimentos, marmitas, confeitaria e salgados', regime: 'comercio_industria' },
  { id: 'alimentos_servico', label: 'Alimentação pronta, lanchonete, entregas de comida e buffet', regime: 'ambos' },
  { id: 'comercio', label: 'Comércio e varejo (vestuário, acessórios e mercadorias)', regime: 'comercio_industria' },
  { id: 'beleza_estetica', label: 'Beleza e estética (cabeleireiro, manicure, barbearia e maquiagem)', regime: 'servicos' },
  { id: 'design_marketing', label: 'Design, marketing digital, fotografia e audiovisual', regime: 'servicos' },
  { id: 'tecnologia_ti', label: 'Tecnologia, suporte técnico, informática e manutenção', regime: 'servicos' },
  { id: 'obras_reparos', label: 'Construção, reformas, pintura, elétrica e hidráulica', regime: 'servicos' },
  { id: 'transporte_entregas', label: 'Transporte, entregas rápidas, motoboy e fretes', regime: 'servicos' },
  { id: 'aulas_treinamentos', label: 'Aulas particulares, cursos, treinamentos e instrutoria', regime: 'servicos' },
  { id: 'artesanato_confecao', label: 'Produção artesanal, costura, confecção e marcenaria', regime: 'comercio_industria' },
  { id: 'eventos_festas', label: 'Organização de eventos, festas, música e decoração', regime: 'servicos' },
  { id: 'oficina_manutencao', label: 'Oficina mecânica, estética automotiva e reparos', regime: 'servicos' },
  { id: 'comercio_servicos', label: 'Comércio e prestação de serviços combinados', regime: 'ambos' },
];

export const CATEGORIAS_DESPESA = [
  'Software e assinaturas',
  'Internet e telefone',
  'Equipamentos',
  'Material de trabalho',
  'Transporte',
  'Marketing e divulgação',
  'Impostos e taxas',
  'Aluguel e contas',
  'Outros',
];

export const ORIGENS = [
  { id: 'cnpj', label: 'Conta do CNPJ' },
  { id: 'pessoal', label: 'Conta pessoal' },
  { id: 'nao_sei', label: 'Não sei' },
];

export const STATUS_SERVICO = {
  orcamento: { label: 'Orçamento enviado', tone: 'warn' },
  aguardando: { label: 'Aguardando aprovação', tone: 'warn' },
  andamento: { label: 'Em andamento', tone: 'info' },
  nota_pendente: { label: 'Nota pendente', tone: 'pos' },
  concluido: { label: 'Concluído', tone: 'neutral' },
};

