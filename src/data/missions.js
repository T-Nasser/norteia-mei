import { composicaoDAS } from './calc';
import { fiscalConfig } from './fiscalConfig';
import { maskCNPJ } from '@/lib/cnpj';
import { money, number } from '@/lib/format';

function dispatchTourControl(detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('norteia:tour-control', { detail }));
}

/**
 * Catálogo declarativo das 7 missões práticas do Norteia-MEI.
 * Todos os valores regulatórios (teto, dia do DAS, prazo da DASN) vêm exclusivamente de fiscalConfig.js.
 */
export const MISSIONS_CATALOG = [
  {
    id: 'guia-das',
    ordem: 1,
    titulo: 'Entender e Emitir a Guia DAS',
    categoria: 'Obrigações mensais',
    tempo: '1,5 min',
    resumo:
      'Veja o que compõe seu imposto mensal, copie o CNPJ com um toque e saiba onde emitir a guia oficial.',
    rotaInicial: '/das?aba=obrigacoes&sub=guia',
    iconName: 'CalendarCheck2',
    totalPassos: 4,
  },
  {
    id: 'preco-certo',
    ordem: 2,
    titulo: 'Calcular o Preço Certo',
    categoria: 'Formação de preço',
    tempo: '2,5 min',
    resumo:
      'Percorra os 4 passos da calculadora, fracionando pacotes e valorizando sua hora até o veredito completo e sua tabela salva.',
    rotaInicial: '/preco-certo?aba=calcular',
    iconName: 'Calculator',
    totalPassos: 7,
  },
  {
    id: 'entradas-limite',
    ordem: 3,
    titulo: 'Controlar Entradas e Limite Anual',
    categoria: 'Caixa e limite MEI',
    tempo: '1,5 min',
    resumo:
      'Entenda o termômetro anual, o que realmente sobrou no mês e onde lançar vendas ou extratos.',
    rotaInicial: '/financeiro',
    iconName: 'Wallet',
    totalPassos: 4,
  },
  {
    id: 'recibos-notas',
    ordem: 4,
    titulo: 'Emitir Recibo e Organizar Notas',
    categoria: 'Comprovantes e notas',
    tempo: '2 min',
    resumo:
      'Entenda a diferença entre recibo e NFS-e, onde gerar comprovantes e onde importar XML ou PDF.',
    rotaInicial: '/notas',
    iconName: 'FileText',
    totalPassos: 4,
  },
  {
    id: 'clientes-servicos',
    ordem: 5,
    titulo: 'Cadastrar Clientes e Serviços',
    categoria: 'Rotina comercial',
    tempo: '1,5 min',
    resumo:
      'Veja como cadastrar clientes para puxar dados em 1 toque nos recibos e organizar serviços.',
    rotaInicial: '/clientes',
    iconName: 'Users',
    totalPassos: 3,
  },
  {
    id: 'transicao-me',
    ordem: 6,
    titulo: 'Preparar a Transição para ME',
    categoria: 'Crescimento seguro',
    tempo: '2 min',
    resumo:
      'Abra o simulador da regra dos 20%, teste cenários futuros, veja o checklist passo a passo e quando chamar um contador.',
    rotaInicial: '/financeiro',
    iconName: 'TrendingUp',
    totalPassos: 5,
  },
  {
    id: 'dasn-saude',
    ordem: 7,
    titulo: 'Declaração Anual (DASN) e Saúde',
    categoria: 'Regularidade e INSS',
    tempo: '1,5 min',
    resumo:
      'Confira o resumo anual já somado até maio, o checklist de bons hábitos e seus direitos no INSS.',
    rotaInicial: '/das?aba=obrigacoes&sub=declaracao',
    iconName: 'HeartPulse',
    totalPassos: 4,
  },
];

/**
 * Monta os passos de spotlight em linguagem simples, lendo os dados reais já cadastrados
 * pelo usuário quando existirem ou usando valores fictícios identificados como exemplo.
 */
export function buildMissionSteps(missionId, { data, derived } = {}) {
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
  const diaDasn = String(fiscalConfig.declaracao.diaPrazo).padStart(2, '0');
  const mesDasn = String(fiscalConfig.declaracao.mesPrazo).padStart(2, '0');
  const prazoDasnLabel = `${diaDasn}/${mesDasn}`;

  switch (missionId) {
    case 'guia-das': {
      const temCnpj = Boolean(cnpjFormatado);
      const dasExemploTexto = compDas?.total
        ? `${money(valorDas)} (valor da sua atividade atual)`
        : `${money(fiscalConfig.salarioMinimo * fiscalConfig.aliquotaINSS + fiscalConfig.adicionalISS)} (exemplo de Serviços)`;

      return [
        {
          route: '/das?aba=obrigacoes&sub=guia',
          element: '[data-tour="das-resumo-valor"]',
          side: 'right',
          align: 'start',
          title: 'O imposto mensal único do MEI',
          description: `Todo mês, até o dia ${diaDas}, o MEI paga uma única guia chamada DAS: hoje ela fica em ${dasExemploTexto}. Esse valor reúne sua contribuição para o INSS (aposentadoria e auxílios) e o imposto fixo da sua atividade.`,
        },
        {
          route: '/das?aba=obrigacoes&sub=guia',
          element: '[data-tour="das-copiar-cnpj"]',
          side: 'left',
          align: 'start',
          title: 'Copie seu CNPJ sem digitar número errado',
          description: temCnpj
            ? `Aqui você copia o seu CNPJ (${cnpjFormatado}) em apenas 1 toque. No site oficial do governo, basta colar no campo pedido — sem risco de errar um dígito.`
            : 'Assim que seu CNPJ estiver cadastrado no perfil, este botão copia os números em 1 toque para você apenas colar no site oficial do governo.',
        },
        {
          route: '/das?aba=obrigacoes&sub=guia',
          element: '[data-tour="das-acao-pgmei"]',
          side: 'left',
          align: 'center',
          title: 'Emita de graça no PGMEI oficial',
          description:
            'Este link abre o portal oficial e gratuito da Receita Federal (PGMEI). Depois de pagar o boleto ou PIX no aplicativo do banco, volte aqui e clique em "Já paguei" para deixar tudo organizado.',
        },
        {
          route: '/das?aba=obrigacoes&sub=guia',
          element: '[data-tour="das-historico-meses"]',
          side: 'top',
          align: 'center',
          title: 'Histórico de meses e comprovantes',
          description:
            'Aqui embaixo você acompanha quais meses do ano já foram pagos e quais ainda vencem — sem susto e sem depender de papéis perdidos.',
        },
      ];
    }

    case 'preco-certo': {
      const primeiroSalvo = precosSalvos[0];
      const textoSalvos = primeiroSalvo
        ? `Você já tem ${precosSalvos.length} ${precosSalvos.length === 1 ? 'preço salvo' : 'preços salvos'} aqui (como "${primeiroSalvo.nome}"). Todos ficam prontos para editar, duplicar ou puxar direto em orçamentos e recibos.`
        : 'Quando você salva um cálculo (como "Bolo de pote — R$ 10,00"), ele fica guardado nesta tabela "Meus preços" para consultar ou gerar orçamento em 1 toque.';

      return [
        {
          route: '/preco-certo?aba=calcular',
          element: '[data-tour="preco-exemplos"]',
          side: 'bottom',
          align: 'end',
          title: 'Teste com exemplos prontos sem medo',
          description:
            'Quer entender a lógica antes de preencher os seus números? Clique em "Testar um exemplo" para simular casos reais de confeitaria, salão ou manutenção sem alterar seus dados.',
          beforeEnter: () =>
            dispatchTourControl({
              target: 'preco-certo',
              action: 'set-step',
              aba: 'calcular',
              passo: 1,
            }),
        },
        {
          route: '/preco-certo?aba=calcular',
          element: '[data-tour="preco-passo-1"]',
          side: 'right',
          align: 'start',
          title: 'O que você vende',
          description:
            'Escolha se é Produto ou Serviço, dê um nome claro e, se quiser, selecione sua área: o Norteia mostra lembretes dos custos que mais costumam passar batido.',
          beforeEnter: () =>
            dispatchTourControl({
              target: 'preco-certo',
              action: 'set-step',
              aba: 'calcular',
              passo: 1,
            }),
        },
        {
          route: '/preco-certo?aba=calcular',
          element: '[data-tour="preco-passo-2"]',
          side: 'right',
          align: 'start',
          title: 'Material e Fracionar pacote',
          description:
            'Some ingredientes ou peças e informe quanto rende a receita ou lote. Comprou pacote fechado (ex.: 1 kg ou 1 litro)? Use "Fracionar pacote" para cobrar só a porção usada em cada venda.',
          beforeEnter: () =>
            dispatchTourControl({
              target: 'preco-certo',
              action: 'set-step',
              aba: 'calcular',
              passo: 2,
            }),
        },
        {
          route: '/preco-certo?aba=calcular',
          element: '[data-tour="preco-passo-3"]',
          side: 'right',
          align: 'start',
          title: 'Sua mão de obra vale salário',
          description:
            'Informe o tempo total do trabalho (preparo, atendimento e limpeza) e use "Calcular quanto vale minha hora" para definir seu ganho mensal justo somado aos custos fixos.',
          beforeEnter: () =>
            dispatchTourControl({
              target: 'preco-certo',
              action: 'set-step',
              aba: 'calcular',
              passo: 3,
            }),
        },
        {
          route: '/preco-certo?aba=calcular',
          element: '[data-tour="preco-passo-4"]',
          side: 'right',
          align: 'start',
          title: 'Taxas e margem de lucro',
          description:
            'Escolha atalhos de maquininha, aplicativo de entrega ou Pix para não perder margem nos descontos e ajuste a porcentagem de lucro que fica para o crescimento do seu negócio.',
          beforeEnter: () =>
            dispatchTourControl({
              target: 'preco-certo',
              action: 'set-step',
              aba: 'calcular',
              passo: 4,
            }),
        },
        {
          route: '/preco-certo?aba=calcular',
          element: '[data-tour="preco-passo-5-resultado"]',
          fallbackElement: '[data-tour="preco-resultado-card"]',
          side: 'top',
          align: 'center',
          title: 'Veredito completo e ações',
          description:
            'Aqui você enxerga o Preço para cobrar (já arredondado para vitrine), o Preço mínimo para nunca trabalhar no prejuízo e quanto sobra limpo para você — podendo salvar na sua tabela ou levar direto para um orçamento.',
          beforeEnter: () =>
            dispatchTourControl({
              target: 'preco-certo',
              action: 'set-step',
              aba: 'calcular',
              passo: 5,
              previewExample: true,
            }),
        },
        {
          route: '/preco-certo?aba=salvos',
          element: '[data-tour="preco-aba-salvos"]',
          side: 'bottom',
          align: 'center',
          title: 'Sua tabela organizada em "Meus preços"',
          description: textoSalvos,
          beforeEnter: () =>
            dispatchTourControl({
              target: 'preco-certo',
              action: 'set-step',
              aba: 'salvos',
            }),
        },
      ];
    }

    case 'entradas-limite': {
      const temReceita = receitas.length > 0 || acumulado > 0;
      const pctUsado = limiteValor > 0 ? Math.round((acumulado / limiteValor) * 100) : 0;
      const falta = Math.max(0, limiteValor - acumulado);
      const exemploFaturamento = Math.round(limiteValor * 0.22);

      const textoTermometro = temReceita
        ? `Hoje seu faturamento acumulado no ano é ${money(acumulado)} (${pctUsado}% do limite de ${money(limiteValor)}). Ainda restam ${money(falta)} dentro da zona tranquila do MEI.`
        : `Exemplo ilustrativo: se você vender ${money(exemploFaturamento)} no ano, o termômetro mostra quanto falta para o teto de ${money(limiteValor)} e avisa com calma antes de encostar na faixa de atenção.`;

      return [
        {
          route: '/financeiro',
          element: '[data-tour="fin-termometro-anual"]',
          side: 'right',
          align: 'start',
          title: 'Termômetro do teto anual do MEI',
          description: textoTermometro,
        },
        {
          route: '/financeiro',
          element: '[data-tour="fin-resumo-caixa"]',
          side: 'bottom',
          align: 'center',
          title: 'O que entrou, saiu e sobrou no mês',
          description:
            'Aqui você enxerga o caixa sem jargão contábil: total de entradas (vendas), total de saídas (despesas) e quanto realmente sobrou no período.',
        },
        {
          route: '/financeiro',
          element: '[data-tour="fin-btn-nova-entrada"]',
          side: 'left',
          align: 'start',
          title: 'Anote vendas sem complicação',
          description: temReceita
            ? 'Sempre que receber um PIX, dinheiro ou cartão, use este botão para manter seu saldo e o termômetro atualizados. (Neste tutorial não criamos nenhum lançamento fictício.)'
            : 'Quando quiser registrar sua primeira venda de verdade (por exemplo, um PIX de R$ 180,00), basta clicar aqui. Fique tranquilo: esta missão é só visual e não grava nada falso no seu caixa.',
        },
        {
          route: '/financeiro',
          element: '[data-tour="fin-importar-extrato"]',
          side: 'bottom',
          align: 'center',
          title: 'Importe extratos direto no navegador',
          description:
            'Tem muitas vendas no banco ou maquininha? Por aqui você importa arquivos .OFX ou .CSV direto no aparelho, sem enviar seus dados bancários para fora.',
        },
      ];
    }

    case 'recibos-notas': {
      const temRecibo = recibos.length > 0;
      const temNota = notas.length > 0;

      const textoRecibo = temRecibo
        ? `Você já tem ${recibos.length} ${recibos.length === 1 ? 'recibo registrado' : 'recibos registrados'}. Clicando em "Novo recibo", você gera um PDF limpo para enviar no WhatsApp ou e-mail — sem alterar nada agora.`
        : 'Exemplo ilustrativo: ao atender uma pessoa física (ex.: serviço de R$ 180,00), clique em "Novo recibo" para gerar o comprovante em PDF pronto para o WhatsApp.';

      return [
        {
          route: '/notas',
          element: '[data-tour="notas-diferenca-banner"]',
          fallbackElement: '[data-tour="notas-form-recibo"]',
          side: 'bottom',
          align: 'center',
          title: 'Recibo não é a mesma coisa que Nota Fiscal',
          description:
            'O Recibo comprova que o cliente pagou você no dia a dia. Já a NFS-e (Nota Fiscal de Serviço) é o documento oficial exigido principalmente quando quem contrata é outra empresa.',
        },
        {
          route: '/notas',
          element: '[data-tour="notas-form-recibo"]',
          side: 'left',
          align: 'start',
          title: 'Gerar recibos prontos para o WhatsApp',
          description: textoRecibo,
        },
        {
          route: '/notas',
          element: '[data-tour="notas-aba-guia-nfse"]',
          side: 'bottom',
          align: 'center',
          title: 'Guia gratuito de Nota Fiscal (NFS-e)',
          description:
            'Precisa emitir nota fiscal oficial? Esta aba traz o passo a passo gratuito no Emissor Nacional do governo, sem precisar pagar certificado caro.',
        },
        {
          route: '/notas',
          element: '[data-tour="notas-importar-xml"]',
          side: 'bottom',
          align: 'end',
          title: 'Importe suas notas em XML ou PDF',
          description: temNota
            ? `Você já organizou ${notas.length} ${notas.length === 1 ? 'nota importada' : 'notas importadas'}. Sempre que emitir uma nova NFS-e fora daqui, importe o XML ou PDF para atualizar o teto automaticamente.`
            : 'Depois de emitir uma nota no portal oficial, importe aqui o arquivo XML ou PDF: o Norteia lê os dados no seu aparelho e soma automaticamente ao seu limite anual.',
        },
      ];
    }

    case 'clientes-servicos': {
      const temCliente = clientes.length > 0;
      const primeiroCli = clientes[0];
      const temServico = servicos.length > 0;

      return [
        {
          route: '/clientes',
          element: '[data-tour="cli-btn-novo"]',
          side: 'left',
          align: 'start',
          title: 'Cadastre clientes uma única vez',
          description:
            'Ao salvar nome, CPF/CNPJ e WhatsApp por aqui, você não precisa digitar tudo de novo toda vez que for emitir um recibo ou orçamento.',
        },
        {
          route: '/clientes',
          element: '[data-tour="cli-lista-cards"]',
          fallbackElement: '[data-tour="cli-btn-novo"]',
          side: 'right',
          align: 'start',
          title: 'Histórico completo por cliente',
          description: temCliente
            ? `Você já tem ${clientes.length} ${clientes.length === 1 ? 'cliente cadastrado' : 'clientes cadastrados'} (como "${primeiroCli.nome}"). Ao tocar em um nome, aparecem o total já faturado, valores a receber e recibos ligados a ele.`
            : 'Exemplo ilustrativo: quando você cadastrar clientes (como "Padaria Central" ou "Maria Oliveira"), cada ficha mostra quanto já faturou com aquela pessoa e os recibos emitidos.',
        },
        {
          route: '/clientes?aba=servicos',
          element: '[data-tour="cli-aba-servicos"]',
          side: 'bottom',
          align: 'center',
          title: 'Quadro de Serviços e Orçamentos',
          description: temServico
            ? `Aqui na aba Serviços e orçamentos você acompanha seus ${servicos.length} trabalhos combinados por etapa (Orçamento, Em andamento, Nota pendente e Concluído).`
            : 'Nesta aba você acompanha os serviços combinados da fase de Orçamento até a entrega concluída, evitando esquecer cobranças ou notas pendentes.',
        },
      ];
    }

    case 'transicao-me': {
      const limiar70 = Math.round(limiteValor * 0.7);
      const limite20 = Math.round(limiteValor * 1.2);
      const abaixo70 = acumulado < limiar70;

      return [
        {
          route: '/financeiro',
          element: '[data-tour="transicao-card-root"]',
          side: 'left',
          align: 'start',
          title: 'Quando pensar em sair do MEI',
          description: abaixo70
            ? `Como você ainda está abaixo de 70% do teto (${money(limiar70)}), este painel fica recolhido para não gerar ansiedade. Ele destrava sozinho se você crescer — ou quando marcar que pretende contratar um 2º funcionário ou ter sócio.`
            : `Seu negócio cresceu além de 70% do limite (${money(limiar70)}). Este painel acompanha o momento certo de migrar para Microempresa (ME) sem pegar você de surpresa.`,
          beforeEnter: () =>
            dispatchTourControl({
              target: 'transicao-me',
              action: 'close-modal',
            }),
        },
        {
          route: '/financeiro',
          element: '[data-tour="transicao-modal-input"]',
          side: 'bottom',
          align: 'center',
          title: 'Simule qualquer faturamento futuro',
          description:
            'Abrimos a janela de orientação para você conhecer! Aqui você digita quanto imagina faturar no ano inteiro — é 100% simulação livre e não altera nenhum lançamento real do seu caixa.',
          beforeEnter: () => {
            dispatchTourControl({
              target: 'transicao-me',
              action: 'open-modal',
              aba: 'simular',
            });
            dispatchTourControl({
              target: 'transicao-me',
              action: 'set-tab',
              aba: 'simular',
            });
          },
        },
        {
          route: '/financeiro',
          element: '[data-tour="transicao-modal-diagnostico"]',
          side: 'top',
          align: 'center',
          title: 'As 3 faixas e a regra dos 20%',
          description: `Na hora o diagnóstico explica o impacto: até ${money(limiteValor)} segue no MEI; até ${money(limite20)} (regra dos 20%) paga um DAS complementar e vira ME em janeiro; acima disso a mudança retroage para janeiro. Use os botões logo abaixo para testar cada faixa em 1 toque!`,
          beforeEnter: () => {
            dispatchTourControl({
              target: 'transicao-me',
              action: 'open-modal',
              aba: 'simular',
            });
            dispatchTourControl({
              target: 'transicao-me',
              action: 'set-tab',
              aba: 'simular',
            });
          },
        },
        {
          route: '/financeiro',
          element: '[data-tour="transicao-modal-checklist"]',
          side: 'top',
          align: 'center',
          title: 'Checklist prático em 2 fases',
          description:
            'Na aba "Passo a Passo", você encontra a ordem certa do que fazer (antes de pedir o desenquadramento e depois com o CNPJ já em ME). Tudo o que você marcar fica salvo para continuar no seu ritmo.',
          beforeEnter: () => {
            dispatchTourControl({
              target: 'transicao-me',
              action: 'open-modal',
              aba: 'passos',
            });
            dispatchTourControl({
              target: 'transicao-me',
              action: 'set-tab',
              aba: 'passos',
            });
          },
        },
        {
          route: '/financeiro',
          element: '[data-tour="transicao-modal-contador"]',
          side: 'top',
          align: 'center',
          title: 'Apoio obrigatório de um contador',
          description:
            'Por lei, toda Microempresa (ME) precisa de acompanhamento contábil. Quando chegar a sua hora, este atalho leva direto à busca de contadores — e logo abaixo você também confere os 4 motivos que pedem a mudança.',
          beforeEnter: () => {
            dispatchTourControl({
              target: 'transicao-me',
              action: 'open-modal',
              aba: 'passos',
            });
            dispatchTourControl({
              target: 'transicao-me',
              action: 'set-tab',
              aba: 'passos',
            });
          },
        },
      ];
    }

    case 'dasn-saude': {
      const temReceita = acumulado > 0;
      const exemploComercio = Math.round(limiteValor * 0.15);
      const exemploServicos = Math.round(limiteValor * 0.25);

      return [
        {
          route: '/das?aba=obrigacoes&sub=declaracao',
          element: '[data-tour="dasn-prazo-oficial"]',
          side: 'bottom',
          align: 'center',
          title: 'Declaração Anual gratuita (DASN-SIMEI)',
          description: `Uma vez por ano (até ${prazoDasnLabel}), todo MEI entrega um resumo do ano anterior à Receita Federal — mesmo se não tiver vendido nada no período.`,
        },
        {
          route: '/das?aba=obrigacoes&sub=declaracao',
          element: '[data-tour="dasn-resumo-somado"]',
          side: 'top',
          align: 'start',
          title: 'Valores já somados para você conferir',
          description: temReceita
            ? `Aqui o Norteia já soma automaticamente o seu acumulado registrado (${money(acumulado)}) e separa o que é serviço ou comércio para você apenas copiar no site oficial.`
            : `Exemplo ilustrativo: se você vendesse ${money(exemploServicos)} em serviços e ${money(exemploComercio)} em comércio, esta caixa já somaria tudo separado para digitar no portal oficial.`,
        },
        {
          route: '/das?aba=saude',
          element: '[data-tour="saude-checklist-mei"]',
          side: 'right',
          align: 'start',
          title: 'Hábitos mensais na Saúde do MEI',
          description:
            'Neste checklist você acompanha 5 hábitos simples do mês (DAS pago, vendas anotadas, comprovantes guardados) — sempre como sugestão amiga, sem bloquear o uso.',
        },
        {
          route: '/das?aba=saude',
          element: '[data-tour="saude-aba-auxilio"]',
          side: 'left',
          align: 'center',
          title: 'Seus direitos no INSS e dúvidas rápidas',
          description:
            'Por aqui você consulta seus direitos previdenciários (aposentadoria por idade, auxílio-doença e salário-maternidade) e abre respostas diretas sempre que precisar.',
        },
      ];
    }

    default:
      return [];
  }
}

export function getMissionById(id) {
  return MISSIONS_CATALOG.find((m) => m.id === id) || null;
}

export function getSampleMissionsForLanding() {
  return [
    {
      id: 'guia-das',
      label: '1. Guia DAS',
      titulo: 'Entender e Emitir a Guia DAS',
      tempo: '1,5 min',
      categoria: 'Obrigações mensais',
      passos: [
        `Entenda por que o boleto vence todo dia ${fiscalConfig.diaVencimentoDAS} e protege seu INSS.`,
        'Copie seu CNPJ com 1 toque sem risco de digitar número errado.',
        'Acesse o PGMEI oficial gratuito e marque a guia como paga aqui.',
      ],
    },
    {
      id: 'preco-certo',
      label: '2. Preço Certo',
      titulo: 'Calcular o Preço Certo',
      tempo: '2,5 min',
      categoria: 'Formação de preço',
      passos: [
        'Carregue um exemplo pronto para testar sem medo de errar.',
        'Junte custos de material, sua hora de trabalho e taxas da venda.',
        'Compare o preço mínimo (piso) com o preço sugerido antes de cobrar.',
      ],
    },
    {
      id: 'recibos-notas',
      label: '4. Recibos e Notas',
      titulo: 'Emitir Recibo e Organizar Notas',
      tempo: '2 min',
      categoria: 'Comprovantes e notas',
      passos: [
        'Entenda quando basta Recibo (WhatsApp) e quando emitir NFS-e.',
        'Siga o passo a passo gratuito do Emissor Nacional para empresas.',
        `Importe o XML ou PDF da nota e atualize o teto de ${money(fiscalConfig.limiteAnual)}.`,
      ],
    },
  ];
}
