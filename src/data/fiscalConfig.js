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
    passoAPassoMei: 'https://www.gov.br/nfse/pt-br/mei/links-com-passo-a-passo',
    dasnSimei: 'https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/dasnsimei.app/Identificacao',
    parcelamento: 'https://www.gov.br/empresas-e-negocios/pt-br/empreendedor',
    regrasMei: 'https://www.gov.br/empresas-e-negocios/pt-br/empreendedor',
  },
};

export const ATIVIDADES = [
  // --- Alimentação e Gastronomia ---
  { id: 'alimentos_producao', cnae: '1091-1/02', label: '1091-1/02 · Fabricação de alimentos, confeitaria, marmitas e salgados', nome: 'Fabricação de alimentos, confeitaria e salgados', regime: 'comercio_industria', categoria: 'Alimentação' },
  { id: 'alimentos_servico', cnae: '5611-2/03', label: '5611-2/03 · Lanchonetes, casas de sucos, café e alimentação rápida', nome: 'Lanchonetes, casas de suco e similares', regime: 'ambos', categoria: 'Alimentação' },
  { id: 'alimentos_marmitex', cnae: '5620-1/04', label: '5620-1/04 · Fornecimento de alimentos preparados para consumo domiciliar (Marmitex / Buffet)', nome: 'Fornecimento de marmitex e buffet domiciliar', regime: 'ambos', categoria: 'Alimentação' },
  { id: 'comercio_alimentos', cnae: '4721-1/04', label: '4721-1/04 · Comércio varejista de doces, balas, guloseimas e embalados', nome: 'Comércio de doces, balas e guloseimas', regime: 'comercio_industria', categoria: 'Alimentação' },
  { id: 'fabricacao_massas', cnae: '1094-5/00', label: '1094-5/00 · Fabricação de massas alimentícias e pizzas prontas', nome: 'Fabricação de massas e pizzas', regime: 'comercio_industria', categoria: 'Alimentação' },

  // --- Beleza, Estética e Cuidados Pessoais ---
  { id: 'beleza_cabeleireiro', cnae: '9602-5/01', label: '9602-5/01 · Cabeleireiros, manicure, pedicure e barbearia', nome: 'Cabeleireiros, manicure e barbearia', regime: 'servicos', categoria: 'Beleza e Estética' },
  { id: 'beleza_estetica', cnae: '9602-5/02', label: '9602-5/02 · Atividades de estética, maquiagem e cuidados com a beleza', nome: 'Estética, maquiagem e beleza', regime: 'servicos', categoria: 'Beleza e Estética' },
  { id: 'pet_banho_tosa', cnae: '9609-2/08', label: '9609-2/08 · Cuidados de animais domésticos, banho e tosa (Pet shop)', nome: 'Banho, tosa e cuidados de animais (Pet shop)', regime: 'servicos', categoria: 'Beleza e Estética' },

  // --- Comércio e Varejo ---
  { id: 'comercio_vestuario', cnae: '4781-0/00', label: '4781-0/00 · Comércio varejista de artigos do vestuário e acessórios', nome: 'Comércio de roupas e vestuário', regime: 'comercio_industria', categoria: 'Comércio e Varejo' },
  { id: 'comercio_calcados', cnae: '4782-8/01', label: '4782-8/01 · Comércio varejista de calçados e artigos de viagem', nome: 'Comércio de calçados e bolsas', regime: 'comercio_industria', categoria: 'Comércio e Varejo' },
  { id: 'comercio_cosmeticos', cnae: '4772-5/00', label: '4772-5/00 · Comércio varejista de cosméticos, perfumaria e higiene', nome: 'Comércio de cosméticos e perfumaria', regime: 'comercio_industria', categoria: 'Comércio e Varejo' },
  { id: 'comercio_eletronicos', cnae: '4752-1/00', label: '4752-1/00 · Comércio de celulares, informática e eletrônicos', nome: 'Comércio de celulares e eletrônicos', regime: 'comercio_industria', categoria: 'Comércio e Varejo' },
  { id: 'comercio_artesanato', cnae: '4789-0/01', label: '4789-0/01 · Comércio varejista de suvenires, bijuterias e artesanatos', nome: 'Comércio de bijuterias e artesanato', regime: 'comercio_industria', categoria: 'Comércio e Varejo' },
  { id: 'comercio', cnae: '4789-0/99', label: '4789-0/99 · Comércio varejista de mercadorias em geral', nome: 'Comércio e varejo em geral', regime: 'comercio_industria', categoria: 'Comércio e Varejo' },

  // --- Construção, Reformas e Manutenção ---
  { id: 'obras_alvenaria', cnae: '4399-1/03', label: '4399-1/03 · Obras de alvenaria, reformas e pedreiro', nome: 'Obras de alvenaria e pedreiro', regime: 'servicos', categoria: 'Construção e Reparos' },
  { id: 'obras_pintura', cnae: '4330-4/04', label: '4330-4/04 · Serviços de pintura de edifícios e residências', nome: 'Pintura residencial e predial', regime: 'servicos', categoria: 'Construção e Reparos' },
  { id: 'obras_eletrica', cnae: '4321-5/00', label: '4321-5/00 · Instalação e manutenção elétrica', nome: 'Instalação elétrica (Eletricista)', regime: 'servicos', categoria: 'Construção e Reparos' },
  { id: 'obras_hidraulica', cnae: '4322-3/01', label: '4322-3/01 · Instalações hidráulicas, sanitárias e gás (Encanador)', nome: 'Instalação hidráulica (Encanador)', regime: 'servicos', categoria: 'Construção e Reparos' },
  { id: 'obras_gesso', cnae: '4330-4/03', label: '4330-4/03 · Aplicação de gesso, drywall e acabamentos', nome: 'Gesso e drywall', regime: 'servicos', categoria: 'Construção e Reparos' },
  { id: 'obras_reparos', cnae: '4399-1/99', label: '4399-1/99 · Pequenos reparos residenciais (Marido de aluguel)', nome: 'Pequenos reparos e reformas', regime: 'servicos', categoria: 'Construção e Reparos' },

  // --- Transporte e Logística ---
  { id: 'transporte_entregas', cnae: '5320-2/02', label: '5320-2/02 · Serviços de entrega rápida e motoboy', nome: 'Entrega rápida e motoboy', regime: 'servicos', categoria: 'Transporte e Fretes' },
  { id: 'transporte_frete', cnae: '4930-2/01', label: '4930-2/01 · Transporte de carga municipal e fretes', nome: 'Fretes e pequenas cargas', regime: 'servicos', categoria: 'Transporte e Fretes' },
  { id: 'transporte_passageiros', cnae: '4929-9/01', label: '4929-9/01 · Transporte coletivo de passageiros e excursões municipal', nome: 'Transporte de passageiros e excursões', regime: 'servicos', categoria: 'Transporte e Fretes' },

  // --- Design, Tecnologia e Marketing ---
  { id: 'design_marketing', cnae: '7410-2/99', label: '7410-2/99 · Design gráfico, criação visual, web design e branding', nome: 'Design gráfico e criação visual', regime: 'servicos', categoria: 'Design e Tecnologia' },
  { id: 'marketing_promocao', cnae: '7319-0/02', label: '7319-0/02 · Promoção de vendas, marketing direto e publicidade', nome: 'Promoção de vendas e marketing direto', regime: 'servicos', categoria: 'Design e Tecnologia' },
  { id: 'fotografia_video', cnae: '7420-0/01', label: '7420-0/01 · Fotografia e filmagem de eventos sociais e comerciais', nome: 'Fotografia e filmagem profissional', regime: 'servicos', categoria: 'Design e Tecnologia' },
  { id: 'tecnologia_ti', cnae: '9511-8/00', label: '9511-8/00 · Manutenção de computadores, notebooks e celulares', nome: 'Manutenção de computadores e periféricos', regime: 'servicos', categoria: 'Design e Tecnologia' },
  { id: 'suporte_ti', cnae: '6209-1/00', label: '6209-1/00 · Suporte técnico de informática e redes locais', nome: 'Suporte técnico em TI e redes', regime: 'servicos', categoria: 'Design e Tecnologia' },

  // --- Educação, Treinamentos e Eventos ---
  { id: 'aulas_treinamentos', cnae: '8599-6/04', label: '8599-6/04 · Cursos livres, treinamentos e instrutoria profissional', nome: 'Cursos livres e treinamentos', regime: 'servicos', categoria: 'Educação e Eventos' },
  { id: 'ensino_reforco', cnae: '8599-6/99', label: '8599-6/99 · Aulas particulares e reforço escolar', nome: 'Aulas particulares e reforço escolar', regime: 'servicos', categoria: 'Educação e Eventos' },
  { id: 'ensino_idiomas', cnae: '8593-7/00', label: '8593-7/00 · Ensino de idiomas estrangeiros', nome: 'Ensino de idiomas', regime: 'servicos', categoria: 'Educação e Eventos' },
  { id: 'eventos_festas', cnae: '8230-0/01', label: '8230-0/01 · Organização, produção e decoração de festas e eventos', nome: 'Organização e produção de eventos', regime: 'servicos', categoria: 'Educação e Eventos' },
  { id: 'som_iluminacao', cnae: '9001-9/06', label: '9001-9/06 · Sonorização, iluminação e DJ para festas', nome: 'Sonorização e iluminação para festas', regime: 'servicos', categoria: 'Educação e Eventos' },

  // --- Produção Artesanal e Confecção ---
  { id: 'costura_confeccao', cnae: '1412-6/01', label: '1412-6/01 · Confecção de roupas sob medida e serviços de costura', nome: 'Costura sob medida e confecção', regime: 'comercio_industria', categoria: 'Confecção e Artesanato' },
  { id: 'artesanato_confecao', cnae: '3299-0/99', label: '3299-0/99 · Fabricação de produtos artesanais, lembrancinhas e decoração', nome: 'Artesanato e objetos decorativos', regime: 'comercio_industria', categoria: 'Confecção e Artesanato' },
  { id: 'estofador', cnae: '9524-0/00', label: '9524-0/00 · Reforma e estofamento de móveis e poltronas', nome: 'Reforma e estofamento de móveis', regime: 'servicos', categoria: 'Confecção e Artesanato' },

  // --- Automotivo e Serviços Gerais ---
  { id: 'oficina_manutencao', cnae: '4520-0/01', label: '4520-0/01 · Oficina mecânica, autoelétrica e reparos automotivos', nome: 'Mecânica automotiva e autoelétrica', regime: 'servicos', categoria: 'Serviços Gerais' },
  { id: 'lavagem_carros', cnae: '4520-0/05', label: '4520-0/05 · Lavagem, polimento e estética automotiva (Lava-rápido)', nome: 'Lavagem e estética automotiva', regime: 'servicos', categoria: 'Serviços Gerais' },
  { id: 'servicos_limpeza', cnae: '8121-4/00', label: '8121-4/00 · Limpeza predial, residencial e diarista comercial', nome: 'Limpeza em residências e prédios', regime: 'servicos', categoria: 'Serviços Gerais' },
  { id: 'jardinagem', cnae: '8130-3/00', label: '8130-3/00 · Atividades paisagísticas e serviços de jardinagem', nome: 'Jardinagem e paisagismo', regime: 'servicos', categoria: 'Serviços Gerais' },
  { id: 'chaveiro', cnae: '9529-1/02', label: '9529-1/02 · Serviços de chaveiro, cópia de chaves e carimbos', nome: 'Chaveiro e abertura de fechaduras', regime: 'servicos', categoria: 'Serviços Gerais' },
  { id: 'servicos', cnae: '9999-9/01', label: 'Prestação de serviços em geral (Outros serviços)', nome: 'Prestação de serviços geral', regime: 'servicos', categoria: 'Serviços Gerais' },
  { id: 'comercio_servicos', cnae: '9999-9/02', label: 'Comércio e prestação de serviços combinados', nome: 'Comércio e serviços combinados', regime: 'ambos', categoria: 'Serviços Gerais' },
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

export const FORMAS_PAGAMENTO_RECEITA = [
  { id: 'PIX', label: 'PIX' },
  { id: 'Dinheiro', label: 'Dinheiro' },
  { id: 'Crédito', label: 'Crédito' },
  { id: 'Débito', label: 'Débito' },
];

export const STATUS_SERVICO = {
  orcamento: { label: 'Orçamento enviado', tone: 'warn' },
  aguardando: { label: 'Aguardando aprovação', tone: 'warn' },
  andamento: { label: 'Em andamento', tone: 'info' },
  nota_pendente: { label: 'Nota pendente', tone: 'pos' },
  concluido: { label: 'Concluído', tone: 'neutral' },
};

