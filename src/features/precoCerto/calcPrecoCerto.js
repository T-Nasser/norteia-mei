/**
 * Regras de cálculo, validações, exemplos oficiais e dicas por profissão
 * para a ferramenta "Preço Certo" (Adendo v2.0 — Seções 4, 5 e 6).
 */

/**
 * Converte números digitados com vírgula ou ponto (ex.: "12,50" ou "1.200,50") com fallback seguro.
 */
export function parseNum(val, fallback = 0) {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : fallback;
  }
  if (val === null || val === undefined) return fallback;
  const raw = String(val).trim();
  if (!raw) return fallback;
  const normalized =
    raw.includes(',') && raw.includes('.')
      ? raw.replace(/\./g, '').replace(',', '.')
      : raw.replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : fallback;
}

export const PROFISSOES_PRECO_CERTO = [
  {
    id: 'confeiteiro',
    label: 'Confeiteiro(a)',
    dica: 'Costumam ser esquecidos: potes, tampas, colherzinhas, etiquetas, gás de cozinha e perdas na produção.',
    materiaisSugeridos: ['Ingredientes da receita', 'Potes e tampas', 'Etiquetas e sacola', 'Gás / energia'],
  },
  {
    id: 'cabeleireiro',
    label: 'Cabeleireiro(a) ou barbeiro(a)',
    dica: 'Costumam ser esquecidos: shampoo, lâminas, toalhas descartáveis, produtos de finalização e tempo de higienização.',
    materiaisSugeridos: ['Shampoo e finalizador', 'Lâminas / descartáveis', 'Toalha / higienização'],
  },
  {
    id: 'manicure',
    label: 'Manicure',
    dica: 'Costumam ser esquecidos: algodão, acetona, esmaltes, lixas, esterilização de materiais e tempo entre clientes.',
    materiaisSugeridos: ['Esmaltes e base', 'Algodão e removedor', 'Lixas e descartáveis', 'Esterilização'],
  },
  {
    id: 'costureiro',
    label: 'Costureiro(a) ou artesão(ã)',
    dica: 'Costumam ser esquecidos: linhas, agulhas, botões, zíperes, embalagem de entrega e tempo de prova ou ajustes.',
    materiaisSugeridos: ['Tecido / matéria-prima', 'Linhas, botões e zíperes', 'Embalagem de entrega'],
  },
  {
    id: 'designer',
    label: 'Designer',
    dica: 'Costumam ser esquecidos: tempo de reuniões, rodadas de alteração, pesquisa de referências e fechamento de arquivos.',
    materiaisSugeridos: ['Banco de imagens / fontes', 'Licença de software', 'Impressão de prova'],
  },
  {
    id: 'fotografo',
    label: 'Fotógrafo(a)',
    dica: 'Costumam ser esquecidos: horas de seleção e edição das fotos, deslocamento até o local e backup dos arquivos.',
    materiaisSugeridos: ['Deslocamento', 'Armazenamento / nuvem', 'Impressões / entrega'],
  },
  {
    id: 'eletricista',
    label: 'Eletricista',
    dica: 'Costumam ser esquecidos: fita isolante, conectores, buchas, parafusos, deslocamento e tempo de orçamento.',
    materiaisSugeridos: ['Fios e conectores', 'Fita isolante e buchas', 'Deslocamento'],
  },
  {
    id: 'marceneiro',
    label: 'Marceneiro(a)',
    dica: 'Costumam ser esquecidos: lixas, cola, parafusos, verniz, perda de recorte de chapa, frete e tempo de montagem.',
    materiaisSugeridos: ['Chapas / madeira', 'Lixas, cola e parafusos', 'Acabamento / verniz', 'Frete de entrega'],
  },
  {
    id: 'mecanico',
    label: 'Mecânico(a)',
    dica: 'Costumam ser esquecidos: desengraxante, estopa, lubrificantes, diagnóstico inicial e testes após o reparo.',
    materiaisSugeridos: ['Peças de reposição', 'Lubrificantes e fluídos', 'Estopa e desengraxante'],
  },
  {
    id: 'diarista',
    label: 'Diarista ou limpeza',
    dica: 'Costumam ser esquecidos: passagem ou combustível de deslocamento, luvas, panos e produtos quando levados por você.',
    materiaisSugeridos: ['Deslocamento / passagem', 'Luvas e panos', 'Produtos de limpeza'],
  },
  {
    id: 'professor',
    label: 'Professor(a) ou aulas particulares',
    dica: 'Costumam ser esquecidos: tempo preparando a aula, apostilas ou exercícios, correção de dúvidas e deslocamento.',
    materiaisSugeridos: ['Apostilas / impressões', 'Deslocamento', 'Plataforma / assinatura'],
  },
  {
    id: 'desenvolvedor',
    label: 'Desenvolvedor(a) ou TI',
    dica: 'Costumam ser esquecidos: reuniões de alinhamento, testes, configuração de ambiente, suporte pós-entrega e retrabalho.',
    materiaisSugeridos: ['Hospedagem / servidor', 'Licenças e plugins', 'Deslocamento'],
  },
  {
    id: 'outra',
    label: 'Outra',
    dica: 'Costumam ser esquecidos: deslocamento, embalagens, tempo de atendimento ao cliente e pequenos materiais de apoio.',
    materiaisSugeridos: ['Embalagem', 'Deslocamento', 'Gás / energia', 'Perdas na produção'],
  },
];

export const OPCOES_ESFORCO = [
  { id: 'normal', label: 'Normal (0%)', valor: 0 },
  { id: 'exigente', label: 'Exigente (+15%)', valor: 15 },
  { id: 'muito_exigente', label: 'Muito exigente (+30%)', valor: 30 },
  { id: 'outro', label: 'Outro', valor: null },
];

export const PRESETS_TEMPO = [
  { id: '30m', label: '30 min', horas: 0, minutos: 30 },
  { id: '45m', label: '45 min', horas: 0, minutos: 45 },
  { id: '1h', label: '1h', horas: 1, minutos: 0 },
  { id: '1h30', label: '1h 30m', horas: 1, minutos: 30 },
  { id: '2h', label: '2h', horas: 2, minutos: 0 },
  { id: '4h', label: '4h', horas: 4, minutos: 0 },
];

export const PRESETS_TAXAS = [
  { id: 'pix', label: 'Pix / Dinheiro', taxa: 0 },
  { id: 'debito', label: 'Débito', taxa: 2 },
  { id: 'credito', label: 'Crédito', taxa: 4.5 },
  { id: 'app', label: 'App / Marketplace', taxa: 15 },
];

export const UNIDADES_MATERIAL = {
  un: { id: 'un', label: 'un', nome: 'unidade(s)', grupo: 'un', fator: 1 },
  g: { id: 'g', label: 'g', nome: 'gramas', grupo: 'massa', fator: 1 },
  kg: { id: 'kg', label: 'kg', nome: 'quilo(s)', grupo: 'massa', fator: 1000 },
  ml: { id: 'ml', label: 'ml', nome: 'ml', grupo: 'volume', fator: 1 },
  L: { id: 'L', label: 'L', nome: 'litro(s)', grupo: 'volume', fator: 1000 },
  cm: { id: 'cm', label: 'cm', nome: 'cm', grupo: 'comprimento', fator: 1 },
  m: { id: 'm', label: 'm', nome: 'metro(s)', grupo: 'comprimento', fator: 100 },
};

export const UNIDADES_MATERIAL_LISTA = Object.values(UNIDADES_MATERIAL);

/** Sugere a unidade de uso mais prática quando o usuário escolhe a unidade de compra. */
export function unidadeUsoPadrao(unidadeCompra) {
  if (unidadeCompra === 'kg') return 'g';
  if (unidadeCompra === 'L') return 'ml';
  if (unidadeCompra === 'm') return 'cm';
  return UNIDADES_MATERIAL[unidadeCompra] ? unidadeCompra : 'un';
}

/**
 * Calcula o custo efetivo de um item de material nesta produção:
 * - modo 'direto' (padrão): usa diretamente `item.valor`.
 * - modo 'pacote': calcula proporcionalmente com base no preço pago, tamanho da embalagem/kg e quantidade usada,
 *   convertendo automaticamente unidades compatíveis (kg<->g, L<->ml, m<->cm).
 */
export function calcularValorItemMaterial(item) {
  if (!item) return 0;
  if (item.modo !== 'pacote') {
    return Math.max(0, parseNum(item.valor, 0));
  }
  const precoPacote = Math.max(0, parseNum(item.precoPacote, 0));
  const qtdPacote = Math.max(0, parseNum(item.qtdPacote, 0));
  const qtdUsada = Math.max(0, parseNum(item.qtdUsada, 0));
  if (precoPacote <= 0 || qtdPacote <= 0 || qtdUsada <= 0) return 0;

  const uPac = UNIDADES_MATERIAL[item.unidadePacote] || UNIDADES_MATERIAL.un;
  const uUso = UNIDADES_MATERIAL[item.unidadeUso] || uPac;
  if (uPac.grupo === uUso.grupo) {
    const basePacote = qtdPacote * uPac.fator;
    const baseUso = qtdUsada * uUso.fator;
    return basePacote > 0 ? (precoPacote * baseUso) / basePacote : 0;
  }
  return (precoPacote * qtdUsada) / qtdPacote;
}

/** Arredonda para cima ao centavo (duas casas decimais), evitando erro de ponto flutuante IEEE 754. */
export function ceilCent(val) {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.ceil((val - 1e-9) * 100) / 100;
}

/**
 * Regra da Seção 5.1 item 2:
 * A partir do preço sugerido (já arredondado ao centavo), arredondar para cima:
 * - até R$ 100,00: para o próximo múltiplo de R$ 0,50
 * - acima de R$ 100,00: para o próximo múltiplo de R$ 1,00
 * Nunca abaixo do sugerido.
 */
export function calcularPrecoVitrine(precoSugerido) {
  if (!Number.isFinite(precoSugerido) || precoSugerido <= 0) return 0;
  if (precoSugerido <= 100) {
    return Math.ceil((precoSugerido - 1e-9) * 2) / 2;
  }
  return Math.ceil(precoSugerido - 1e-9);
}

/**
 * Função principal de cálculo do Preço Certo (Seção 5 e 5.1 + suporte a taxa fixa por venda e cenários).
 * Mantém precisão completa nos cálculos intermediários e arredonda para cima ao centavo no mínimo e sugerido.
 */
export function calcularPrecoCerto(input = {}) {
  const tipo = input.tipo === 'servico' ? 'servico' : 'produto';
  const semMaterial = Boolean(input.semMaterial);
  const itensMaterial = Array.isArray(input.itensMaterial) ? input.itensMaterial : [];

  const rendBruto = parseNum(input.rendimento, 1);
  const rendimento = Number.isFinite(rendBruto) && rendBruto >= 1 ? rendBruto : 1;

  const horas = Math.max(0, parseNum(input.horas, 0));
  const minutos = Math.max(0, parseNum(input.minutos, 0));
  const valorHora = Math.max(0, parseNum(input.valorHora, 0));
  const ajusteEsforco = Math.max(0, Math.min(100, parseNum(input.ajusteEsforco, 0)));

  const taxas = Math.max(0, parseNum(input.taxas, 0));
  const taxaFixa = Math.max(0, parseNum(input.taxaFixa, 0));
  const lucro =
    input.lucro === undefined || input.lucro === null
      ? 20
      : Math.max(0, parseNum(input.lucro, 0));

  // Validações (Seção 5)
  const erros = {};
  if (
    input.rendimento !== '' &&
    input.rendimento !== undefined &&
    input.rendimento !== null &&
    parseNum(input.rendimento, 1) < 1
  ) {
    erros.rendimento = 'A quantidade precisa ser de pelo menos 1.';
  }
  if (taxas + lucro >= 100) {
    erros.taxasLucro = 'Taxas e lucro somam 100% ou mais. Reduza algum deles.';
  }
  if (valorHora <= 0) {
    erros.valorHora = 'Sem valor da hora, o seu trabalho não está sendo pago.';
  }
  const tempoProducaoHoras = horas + minutos / 60;
  if (tempoProducaoHoras <= 0) {
    erros.tempo = 'Informe o tempo gasto na produção ou no serviço.';
  }

  // 1. Material por unidade = soma dos itens da produção inteira ÷ rendimento (zero se marcado "não uso material")
  const totalMaterial = semMaterial
    ? 0
    : itensMaterial.reduce((acc, item) => acc + calcularValorItemMaterial(item), 0);
  const materialPorUnidade = semMaterial ? 0 : totalMaterial / rendimento;

  // 2. Tempo da produção em horas = horas + minutos ÷ 60
  const tempoPorUnidadeMinutos = (tempoProducaoHoras * 60) / rendimento;

  // 3. Mão de obra por unidade = tempo da produção em horas × valor da hora × (1 + ajuste de esforço ÷ 100) ÷ rendimento
  const maoDeObraTotal = tempoProducaoHoras * valorHora * (1 + ajusteEsforco / 100);
  const maoDeObraPorUnidade = maoDeObraTotal / rendimento;

  // 4. Custo por unidade = material por unidade + mão de obra por unidade
  const custoPorUnidade = materialPorUnidade + maoDeObraPorUnidade;

  // Se taxas + lucro >= 100%, não calcular os preços finais
  if (taxas + lucro >= 100 || taxas >= 100) {
    return {
      valido: false,
      erros,
      tipo,
      semMaterial,
      rendimento,
      taxaFixa,
      totalMaterial,
      materialPorUnidade,
      tempoProducaoHoras,
      tempoPorUnidadeMinutos,
      maoDeObraTotal,
      maoDeObraPorUnidade,
      custoPorUnidade,
      precoMinimo: 0,
      precoSugerido: 0,
      precoVitrine: 0,
      taxasReaisSugerido: 0,
      taxasReaisVitrine: 0,
      lucroPorUnidade: 0,
      lucroVitrine: 0,
      margemRealVitrine: 0,
      ganhoPorHoraSugerido: 0,
      ganhoPorHoraVitrine: 0,
      lote: {
        faturamentoVitrine: 0,
        faturamentoSugerido: 0,
        taxasVitrine: 0,
        lucroVitrine: 0,
        lucroSugerido: 0,
      },
      cenariosPagamento: [],
      composicao: { materialPct: 0, maoDeObraPct: 0, taxasPct: 0, lucroPct: 0 },
      alertasCoerencia: [],
    };
  }

  // 5. Preço mínimo = (custo + taxa fixa) ÷ (1 − taxas ÷ 100), arredondado para cima ao centavo
  const basePreco = custoPorUnidade + taxaFixa;
  const precoMinimoExato = basePreco / (1 - taxas / 100);
  const precoMinimo = ceilCent(precoMinimoExato);

  // 6. Preço sugerido = (custo + taxa fixa) ÷ (1 − (taxas + lucro) ÷ 100), arredondado para cima ao centavo
  const precoSugeridoExato = basePreco / (1 - (taxas + lucro) / 100);
  const precoSugerido = ceilCent(precoSugeridoExato);

  // Preço de vitrine (Seção 5.1 item 2)
  const precoVitrine = calcularPrecoVitrine(precoSugerido);

  // 7. Taxas em R$ para o preço sugerido = (P × taxas ÷ 100) + taxa fixa
  const taxasPercentualSugerido = (precoSugerido * taxas) / 100;
  const taxasReaisSugerido = taxasPercentualSugerido + taxaFixa;

  // 8. Lucro líquido reconciliado no preço sugerido (soma exata ao centavo: custo + taxas + lucro === precoSugerido)
  const lucroPorUnidade =
    precoSugerido > 0
      ? Math.max(0, precoSugerido - taxasReaisSugerido - custoPorUnidade)
      : 0;

  // 9. Ganho por hora no preço sugerido
  const ganhoPorHoraSugerido =
    tempoProducaoHoras > 0
      ? ((precoSugerido - materialPorUnidade - taxasReaisSugerido) * rendimento) / tempoProducaoHoras
      : 0;

  // Métricas reais no Preço de Vitrine (valor efetivamente cobrado do cliente)
  const taxasReaisVitrine = precoVitrine > 0 ? (precoVitrine * taxas) / 100 + taxaFixa : 0;
  const lucroVitrine =
    precoVitrine > 0
      ? Math.max(0, precoVitrine - taxasReaisVitrine - custoPorUnidade)
      : 0;
  const margemRealVitrine = precoVitrine > 0 ? (lucroVitrine / precoVitrine) * 100 : 0;
  const ganhoPorHoraVitrine =
    tempoProducaoHoras > 0 && precoVitrine > 0
      ? ((precoVitrine - materialPorUnidade - taxasReaisVitrine) * rendimento) / tempoProducaoHoras
      : 0;

  // Totais do lote completo
  const lote = {
    faturamentoVitrine: precoVitrine * rendimento,
    faturamentoSugerido: precoSugerido * rendimento,
    taxasVitrine: taxasReaisVitrine * rendimento,
    lucroVitrine: lucroVitrine * rendimento,
    lucroSugerido: lucroPorUnidade * rendimento,
  };

  // Cenários rápidos por forma de pagamento (mantendo o mesmo ganho líquido para o negócio)
  const cenariosPagamento = [];
  if (custoPorUnidade > 0 && lucro < 95) {
    const precoPixSug = ceilCent(custoPorUnidade / (1 - lucro / 100));
    cenariosPagamento.push({
      id: 'pix',
      label: 'Pix / Dinheiro',
      taxa: 0,
      taxaFixa: 0,
      precoSugerido: precoPixSug,
      precoVitrine: calcularPrecoVitrine(precoPixSug),
    });

    const taxaCred = 4.5;
    if (taxaCred + lucro < 100) {
      const precoCredSug = ceilCent(custoPorUnidade / (1 - (taxaCred + lucro) / 100));
      cenariosPagamento.push({
        id: 'credito',
        label: 'Cartão (4,5%)',
        taxa: taxaCred,
        taxaFixa: 0,
        precoSugerido: precoCredSug,
        precoVitrine: calcularPrecoVitrine(precoCredSug),
      });
    }

    cenariosPagamento.push({
      id: 'atual',
      label: taxaFixa > 0 ? 'Sua taxa atual' : `Taxa atual (${taxas}%)`,
      taxa: taxas,
      taxaFixa,
      precoSugerido,
      precoVitrine,
    });
  }

  // Composição percentual para a barra "De onde vem o preço"
  let composicao = { materialPct: 0, maoDeObraPct: 0, taxasPct: 0, lucroPct: 0 };
  if (precoSugerido > 0) {
    const matPct = (materialPorUnidade / precoSugerido) * 100;
    const mdoPct = (maoDeObraPorUnidade / precoSugerido) * 100;
    const taxPct = (taxasReaisSugerido / precoSugerido) * 100;
    const lucPct = Math.max(0, 100 - matPct - mdoPct - taxPct);
    composicao = {
      materialPct: matPct,
      maoDeObraPct: mdoPct,
      taxasPct: taxPct,
      lucroPct: lucPct,
    };
  }

  // Alertas de coerência (Seção 5.1 item 4 — sempre suaves, nunca bloqueiam o cálculo)
  const alertasCoerencia = [];
  if (rendimento > 1 && tempoProducaoHoras > 0 && tempoPorUnidadeMinutos < 1) {
    alertasCoerencia.push({
      id: 'tempo_baixo',
      texto: 'O tempo por unidade ficou muito baixo. Confira se informou o tempo da produção inteira.',
    });
  }
  if (tipo === 'produto' && precoSugerido > 0 && maoDeObraPorUnidade / precoSugerido > 0.7) {
    alertasCoerencia.push({
      id: 'mao_de_obra_alta',
      texto: 'A mão de obra é a maior parte do preço. Confira o tempo e a quantidade de unidades.',
    });
  }
  if (lucro > 50) {
    alertasCoerencia.push({
      id: 'lucro_alto',
      texto: 'Lucro muito alto pode afastar clientes. Compare com o mercado.',
    });
  }
  if (lucro === 0 && precoSugerido > 0) {
    alertasCoerencia.push({
      id: 'lucro_zero',
      texto: 'Com lucro de 0%, sua hora é paga, mas não sobra reserva para o negócio crescer.',
    });
  }

  return {
    valido: Object.keys(erros).length === 0,
    erros,
    tipo,
    semMaterial,
    rendimento,
    taxaFixa,
    totalMaterial,
    materialPorUnidade,
    tempoProducaoHoras,
    tempoPorUnidadeMinutos,
    maoDeObraTotal,
    maoDeObraPorUnidade,
    custoPorUnidade,
    precoMinimo,
    precoSugerido,
    precoVitrine,
    taxasReaisSugerido,
    taxasReaisVitrine,
    lucroPorUnidade,
    lucroVitrine,
    margemRealVitrine,
    ganhoPorHoraSugerido,
    ganhoPorHoraVitrine,
    lote,
    cenariosPagamento,
    composicao,
    alertasCoerencia,
  };
}

/**
 * 10. Teste do prejuízo com o preço P informado (Seção 4.6 e 5 item 10).
 */
export function avaliarPrecoCobradoHoje(precoP, resultadoCalculo, input = {}) {
  const P = parseNum(precoP, 0);
  if (
    !Number.isFinite(P) ||
    P <= 0 ||
    !resultadoCalculo ||
    !resultadoCalculo.valido ||
    resultadoCalculo.precoMinimo <= 0
  ) {
    return null;
  }

  const taxas = Math.max(0, parseNum(input.taxas, 0));
  const taxaFixa = Math.max(0, parseNum(input.taxaFixa, 0));
  const lucroDesejado =
    input.lucro === undefined || input.lucro === null
      ? 20
      : Math.max(0, parseNum(input.lucro, 0));

  const {
    materialPorUnidade,
    custoPorUnidade,
    precoMinimo,
    precoSugerido,
    rendimento,
    tempoProducaoHoras,
  } = resultadoCalculo;

  const taxasReaisP = (P * taxas) / 100 + taxaFixa;
  const lucroOuPrejuizo = P - taxasReaisP - custoPorUnidade;
  const margemRealPct = P > 0 ? (lucroOuPrejuizo / P) * 100 : 0;
  const diferencaParaSugerido = precoSugerido - P;
  const ganhoPorHora =
    tempoProducaoHoras > 0
      ? ((P - materialPorUnidade - taxasReaisP) * rendimento) / tempoProducaoHoras
      : 0;

  if (P < precoMinimo) {
    return {
      situacao: 'prejuizo',
      tone: 'risk',
      chip: 'Você paga para trabalhar',
      frase: 'Esse valor não cobre nem o seu custo e as taxas da venda.',
      lucroOuPrejuizo,
      margemRealPct,
      diferencaParaSugerido,
      ganhoPorHora,
    };
  }
  if (P < precoSugerido) {
    return {
      situacao: 'pouco_lucro',
      tone: 'warn',
      chip: 'Cobre os custos, mas com pouco lucro',
      frase: 'Você não tem prejuízo, mas sobra menos para o seu negócio do que o desejado.',
      lucroOuPrejuizo,
      margemRealPct,
      diferencaParaSugerido,
      ganhoPorHora,
    };
  }
  if (lucroDesejado === 0) {
    return {
      situacao: 'saudavel',
      tone: 'pos',
      chip: 'Cobre todos os custos',
      frase: 'Esse valor paga seus custos, taxas e sua hora de trabalho (com reserva extra de lucro zero configurada).',
      lucroOuPrejuizo,
      margemRealPct,
      diferencaParaSugerido,
      ganhoPorHora,
    };
  }
  return {
    situacao: 'saudavel',
    tone: 'pos',
    chip: 'Preço saudável',
    frase: 'Esse valor paga seus custos, sua mão de obra e garante o lucro esperado.',
    lucroOuPrejuizo,
    margemRealPct,
    diferencaParaSugerido,
    ganhoPorHora,
  };
}

/**
 * Avaliação "Confira com o mercado" (Seção 4.6.1 e 5.1 item 3).
 */
export function avaliarComparacaoMercado(precosMercado = [], resultadoCalculo, input = {}) {
  const validos = (Array.isArray(precosMercado) ? precosMercado : [])
    .map((v) => parseNum(v, 0))
    .filter((v) => Number.isFinite(v) && v > 0);

  if (validos.length === 0 || !resultadoCalculo || resultadoCalculo.precoSugerido <= 0) {
    return null;
  }

  const menor = Math.min(...validos);
  const maior = Math.max(...validos);
  const media = validos.reduce((a, b) => a + b, 0) / validos.length;
  const { precoMinimo, precoSugerido, rendimento, tipo } = resultadoCalculo;

  const lucroAtual =
    input.lucro === undefined || input.lucro === null
      ? 20
      : Math.max(0, parseNum(input.lucro, 0));

  // Calcula quanto seria o preço com lucro de 10% para o botão de sugestão
  const calcLucro10 = calcularPrecoCerto({ ...input, lucro: 10 });
  const precoComLucro10 = calcLucro10.precoSugerido;
  const mostrarBotaoLucro10 =
    lucroAtual > 10 && calcLucro10.valido && precoComLucro10 < precoSugerido;
  const minimoAcimaMercado = precoMinimo > maior;
  const simulacaoTeto = avaliarPrecoCobradoHoje(maior, resultadoCalculo, input);
  const msgMinimoAcima =
    'O mercado cobra menos do que o seu custo. Reveja custos e tempo, ou ofereça algo que justifique o preço (tamanho, qualidade, entrega).';

  // Regra 3: Mais de 30% acima do maior preço (cobre o Exemplo E de alerta de realidade)
  if (precoSugerido > maior * 1.3) {
    return {
      codigo: 'muito_acima_mercado',
      tone: minimoAcimaMercado ? 'risk' : 'warn',
      menor,
      maior,
      media,
      mensagem: 'Seu preço está bem acima do que o mercado cobra. Confira os números antes de usar.',
      avisoCustoAcimaMercado: minimoAcimaMercado ? msgMinimoAcima : null,
      dicaUnidadesPrimeiro: rendimento === 1 && tipo === 'produto',
      perguntasRevisao: [
        'Quantas unidades saem da produção?',
        'O tempo é da produção inteira?',
        'O valor da hora e o lucro estão como você quer?',
      ],
      mostrarAcoesAcima: true,
      mostrarBotaoLucro10,
      precoComLucro10,
      simulacaoTeto,
    };
  }

  // Regra 5: Preço mínimo acima do maior preço do mercado (quando até 30% acima)
  if (minimoAcimaMercado) {
    return {
      codigo: 'minimo_acima_mercado',
      tone: 'risk',
      menor,
      maior,
      media,
      mensagem: msgMinimoAcima,
      avisoCustoAcimaMercado: null,
      dicaUnidadesPrimeiro: rendimento === 1 && tipo === 'produto',
      perguntasRevisao: [
        'Quantas unidades saem da produção?',
        'O tempo é da produção inteira?',
        'O valor da hora e o lucro estão como você quer?',
      ],
      mostrarAcoesAcima: true,
      mostrarBotaoLucro10,
      precoComLucro10,
      simulacaoTeto,
    };
  }

  // Regra 2: Até 30% acima do maior preço
  if (precoSugerido > maior) {
    return {
      codigo: 'pouco_acima_mercado',
      tone: 'warn',
      menor,
      maior,
      media,
      mensagem: 'Seu preço está um pouco acima do mercado.',
      dicaUnidadesPrimeiro: false,
      perguntasRevisao: [],
      mostrarAcoesAcima: true,
      mostrarBotaoLucro10,
      precoComLucro10,
      simulacaoTeto,
    };
  }

  // Regra 4: Abaixo do menor preço
  if (precoSugerido < menor) {
    return {
      codigo: 'abaixo_mercado',
      tone: 'info',
      menor,
      maior,
      media,
      mensagem: 'Seu preço está abaixo do mercado. Talvez haja espaço para cobrar um pouco mais.',
      dicaUnidadesPrimeiro: false,
      perguntasRevisao: [],
      mostrarAcoesAcima: false,
      mostrarBotaoLucro10: false,
      precoComLucro10,
      simulacaoTeto,
    };
  }

  // Regra 1: Dentro da faixa
  return {
    codigo: 'dentro_mercado',
    tone: 'pos',
    menor,
    maior,
    media,
    mensagem: 'Seu preço está dentro do que o mercado cobra.',
    dicaUnidadesPrimeiro: false,
    perguntasRevisao: [],
    mostrarAcoesAcima: false,
    mostrarBotaoLucro10: false,
    precoComLucro10,
    simulacaoTeto,
  };
}

/**
 * Exemplos oficiais da Seção 5 e 7 (usados no modo de exemplo, no botão "Ver um exemplo" e no slide do login).
 */
export const EXEMPLOS_PRECO_CERTO = {
  A: {
    id: 'pc-exemplo-a',
    nome: 'Bolo de pote',
    tipo: 'produto',
    profissao: 'confeiteiro',
    semMaterial: false,
    itensMaterial: [
      { id: 'm1', nome: 'Ingredientes da receita', valor: 23.0 },
      { id: 'm2', nome: 'Potes, tampas e etiquetas (10 un.)', valor: 12.0 },
    ],
    rendimento: 10,
    horas: 2,
    minutos: 0,
    valorHora: 20,
    ajusteEsforco: 0,
    esforcoOpcao: 'normal',
    taxas: 5,
    taxaFixa: 0,
    lucro: 20,
    precoCobradoHoje: '',
    precosMercado: ['9', '10', '12'],
  },
  B: {
    id: 'pc-exemplo-b',
    nome: 'Corte de cabelo',
    tipo: 'servico',
    profissao: 'cabeleireiro',
    semMaterial: true,
    itensMaterial: [],
    rendimento: 1,
    horas: 0,
    minutos: 45,
    valorHora: 40,
    ajusteEsforco: 0,
    esforcoOpcao: 'normal',
    taxas: 0,
    taxaFixa: 0,
    lucro: 20,
    precoCobradoHoje: '',
    precosMercado: ['35', '40', '45'],
  },
  C: {
    id: 'pc-exemplo-c',
    nome: 'Instalação de chuveiro',
    tipo: 'servico',
    profissao: 'eletricista',
    semMaterial: true,
    itensMaterial: [],
    rendimento: 1,
    horas: 1,
    minutos: 0,
    valorHora: 30,
    ajusteEsforco: 30,
    esforcoOpcao: 'muito_exigente',
    taxas: 0,
    taxaFixa: 0,
    lucro: 20,
    precoCobradoHoje: '',
    precosMercado: ['45', '50', '60'],
  },
  D: {
    id: 'pc-exemplo-d',
    nome: 'Bolo caseiro de 1 kg',
    tipo: 'produto',
    profissao: 'confeiteiro',
    semMaterial: false,
    itensMaterial: [
      { id: 'm1', nome: 'Ingredientes e cobertura', valor: 18.5 },
      { id: 'm2', nome: 'Embalagem para presente', valor: 3.5 },
    ],
    rendimento: 1,
    horas: 1,
    minutos: 30,
    valorHora: 20,
    ajusteEsforco: 0,
    esforcoOpcao: 'normal',
    taxas: 5,
    taxaFixa: 0,
    lucro: 20,
    precoCobradoHoje: '',
    precosMercado: ['65', '70', '75'],
  },
};

/** Monta um registro completo de Preço Salvo com os resultados calculados (Seção 7). */
export function montarPrecoSalvo(dados, dataISO) {
  const res = calcularPrecoCerto(dados);
  const lucroLimpo =
    dados.lucro === undefined || dados.lucro === null
      ? 20
      : Math.max(0, parseNum(dados.lucro, 0));

  return {
    id: dados.id,
    nome: dados.nome,
    tipo: dados.tipo || 'produto',
    profissao: dados.profissao || '',
    semMaterial: Boolean(dados.semMaterial),
    itensMaterial: dados.itensMaterial || [],
    rendimento: Math.max(1, parseNum(dados.rendimento, 1)),
    horas: Math.max(0, parseNum(dados.horas, 0)),
    minutos: Math.max(0, parseNum(dados.minutos, 0)),
    valorHora: Math.max(0, parseNum(dados.valorHora, 0)),
    ajusteEsforco: Math.max(0, parseNum(dados.ajusteEsforco, 0)),
    esforcoOpcao: dados.esforcoOpcao || 'normal',
    taxas: Math.max(0, parseNum(dados.taxas, 0)),
    taxaFixa: Math.max(0, parseNum(dados.taxaFixa, 0)),
    lucro: lucroLimpo,
    precoCobradoHoje: dados.precoCobradoHoje || '',
    precosMercado: dados.precosMercado || ['', '', ''],
    resultados: {
      custo: res.custoPorUnidade,
      precoMinimo: res.precoMinimo,
      precoSugerido: res.precoSugerido,
      precoVitrine: res.precoVitrine,
      lucroPorUnidade: res.lucroPorUnidade,
      ganhoPorHora: res.ganhoPorHoraSugerido,
    },
    criadoEm: dados.criadoEm || dataISO,
    atualizadoEm: dataISO,
  };
}
