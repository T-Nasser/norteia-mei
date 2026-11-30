/**
 * Conteúdo do assistente guiado (lista editável, sem inteligência artificial).
 * Textos marcados com `provisorio: true` devem ser validados com um contador antes de publicar.
 */
import { fiscalConfig as cfg } from './fiscalConfig';
import { money } from '@/lib/format';

export const PERGUNTAS = [
  {
    id: 'gerar-das',
    pergunta: 'Quero gerar meu DAS',
    palavras: 'das guia boleto pagar gerar pgmei imposto mensal',
    resposta: 'O DAS é gerado no site oficial (PGMEI). Aqui você copia seu CNPJ com um toque, abre o site e segue um passo a passo de 5 etapas. Depois de pagar, volte e marque como paga.',
    acao: { label: 'Ir para o DAS', to: '/das' },
    missaoId: 'guia-das',
  },
  {
    id: 'limite',
    pergunta: 'Quanto falta para o limite?',
    palavras: 'limite teto faturamento anual 81 mil quanto falta estourar',
    resposta: `O limite do MEI é de ${money(cfg.limiteAnual)} por ano (proporcional no ano de abertura). O termômetro mostra quanto você já usou e o simulador projeta o fim do ano.`,
    acao: { label: 'Abrir simulador de limite', to: '/simulador' },
    missaoId: 'entradas-limite',
  },
  {
    id: 'emitir-nota',
    pergunta: 'Como emito uma nota?',
    palavras: 'nota fiscal nfse emitir emissor nacional servico',
    resposta: 'A nota é emitida no emissor nacional gratuito. Aqui você prepara os dados numa ficha pronta para copiar e, depois, importa o arquivo XML da nota: a receita é lançada e o limite atualizado.',
    acao: { label: 'Ir para Notas fiscais', to: '/notas' },
    missaoId: 'recibos-notas',
  },
  {
    id: 'declaracao',
    pergunta: 'O que é a declaração anual?',
    palavras: 'declaracao anual dasn simei maio entregar renda',
    resposta: `É a DASN-SIMEI: informa quanto você faturou no ano anterior e se teve empregado. O prazo é até ${cfg.declaracao.diaPrazo} de maio, e ela é obrigatória mesmo sem faturamento.`,
    acao: { label: 'Ir para Declaração anual', to: '/declaracao' },
    missaoId: 'dasn-saude',
  },
  {
    id: 'das-atrasado',
    pergunta: 'Paguei o DAS atrasado, e agora?',
    palavras: 'atrasado atraso multa juros paguei depois vencido',
    resposta: 'Gere a guia atualizada no site oficial (ela já vem com os acréscimos) e pague o quanto antes. Depois, marque como paga aqui. Se houver várias guias atrasadas, existe parcelamento no portal oficial.',
    acao: { label: 'Ver minhas guias', to: '/das' },
    missaoId: 'guia-das',
    provisorio: true,
  },
  {
    id: 'funcionario',
    pergunta: 'Posso ter funcionário?',
    palavras: 'funcionario empregado contratar ajudante',
    resposta: 'O MEI pode ter um empregado, com regras próprias de salário e encargos. Antes de contratar, converse com um contador para fazer do jeito certo.',
    acao: { label: 'Falar com um contador', to: '/contadores' },
    missaoId: 'transicao-me',
    provisorio: true,
  },
  {
    id: 'separar-contas',
    pergunta: 'Preciso separar conta pessoal e do CNPJ?',
    palavras: 'conta pessoal cnpj separar banco pj',
    resposta: 'Não é obrigatório, mas ajuda muito: fica mais fácil comprovar despesas e acompanhar o limite. Ao registrar uma movimentação, você pode informar de qual conta ela saiu ou entrou.',
    acao: { label: 'Ver Saúde do MEI', to: '/saude' },
    missaoId: 'dasn-saude',
  },
  {
    id: 'sem-faturar',
    pergunta: 'Não faturei este mês. Preciso pagar o DAS?',
    palavras: 'sem faturar nao faturei mes parado zero',
    resposta: 'Sim. O DAS é devido todo mês, mesmo sem faturamento. Ele garante sua contribuição ao INSS.',
    acao: { label: 'Ir para o DAS', to: '/das' },
    missaoId: 'guia-das',
  },
];

