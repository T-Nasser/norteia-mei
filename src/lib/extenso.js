/**
 * Utilitários de texto para Recibos:
 * - Valor monetário por extenso em português (pt-BR)
 * - Data por extenso ("2 de novembro de 2026")
 * - Número sequencial formatado ("0001")
 * - Nome de arquivo PDF sem acentos nem espaços ("recibo-0001-nome-do-cliente.pdf")
 */

const UNIDADES = [
  '',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];

const DEZENAS = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
];

const CENTENAS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
];

/** Converte um número inteiro de 1 a 999 em palavras. */
function centenaPorExtenso(n) {
  const num = Math.floor(n);
  if (num <= 0 || num > 999) return '';
  if (num === 100) return 'cem';

  const c = Math.floor(num / 100);
  const resto = num % 100;
  const partes = [];

  if (c > 0) partes.push(CENTENAS[c]);

  if (resto > 0) {
    if (resto < 20) {
      partes.push(UNIDADES[resto]);
    } else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      partes.push(DEZENAS[d]);
      if (u > 0) partes.push(UNIDADES[u]);
    }
  }

  return partes.join(' e ');
}

/** Converte um inteiro não negativo (até 999.999.999) em palavras. */
function inteiroPorExtenso(n) {
  const num = Math.floor(n);
  if (num <= 0) return '';
  if (num < 1000) return centenaPorExtenso(num);

  const milhoes = Math.floor(num / 1000000);
  const restoMilhoes = num % 1000000;
  const milhares = Math.floor(restoMilhoes / 1000);
  const centenas = restoMilhoes % 1000;

  const blocos = [];

  if (milhoes > 0) {
    const txtM = centenaPorExtenso(milhoes);
    blocos.push({
      texto: `${txtM} ${milhoes === 1 ? 'milhão' : 'milhões'}`,
      valor: milhoes,
    });
  }

  if (milhares > 0) {
    const txtK = milhares === 1 ? 'mil' : `${centenaPorExtenso(milhares)} mil`;
    blocos.push({
      texto: txtK,
      valor: milhares,
    });
  }

  if (centenas > 0) {
    blocos.push({
      texto: centenaPorExtenso(centenas),
      valor: centenas,
      ehCentenaFinal: true,
    });
  }

  if (blocos.length === 1) return blocos[0].texto;

  // Regra gramatical do "e" entre milhares e centenas:
  // Usa-se "e" se a centena final for < 100 ou múltiplo exato de 100 (ex: "mil e duzentos", "mil e cinquenta").
  // Caso contrário, separa-se por espaço (ex: "mil duzentos e cinquenta").
  let resultado = blocos[0].texto;
  for (let i = 1; i < blocos.length; i++) {
    const b = blocos[i];
    if (b.ehCentenaFinal && (b.valor < 100 || b.valor % 100 === 0)) {
      resultado += ` e ${b.texto}`;
    } else {
      resultado += ` ${b.texto}`;
    }
  }
  return resultado;
}

/**
 * Converte um valor numérico em reais para texto por extenso.
 * Exemplos:
 *   10 -> "dez reais"
 *   37.5 -> "trinta e sete reais e cinquenta centavos"
 *   1250.99 -> "mil duzentos e cinquenta reais e noventa e nove centavos"
 */
export function valorPorExtenso(valor) {
  const num = Number(valor);
  if (!Number.isFinite(num) || num <= 0) return '';

  const totalCentavos = Math.round(num * 100);
  const inteiros = Math.floor(totalCentavos / 100);
  const centavos = totalCentavos % 100;

  const partes = [];

  if (inteiros > 0) {
    const extInt = inteiroPorExtenso(inteiros);
    constMilhaoExato = inteiros >= 1000000 && inteiros % 1000000 === 0;
    const sufixoReal = inteiros === 1 ? 'real' : constMilhaoExato ? 'de reais' : 'reais';
    partes.push(`${extInt} ${sufixoReal}`);
  }

  if (centavos > 0) {
    const extCent = centenaPorExtenso(centavos);
    const sufixoCent = centavos === 1 ? 'centavo' : 'centavos';
    partes.push(`${extCent} ${sufixoCent}`);
  }

  return partes.join(' e ');
}

let constMilhaoExato = false;

/** Formata o número do recibo com 4 dígitos (ex: 1 -> "0001"). */
export function formatarNumeroRecibo(num) {
  const n = Number(num) || 1;
  return String(n).padStart(4, '0');
}

/** Gera slug limpo sem acentos nem espaços para nome de arquivo. */
export function slugifyFilename(texto) {
  const limpo = String(texto || 'cliente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return limpo || 'cliente';
}

/** Nome padronizado do arquivo PDF: "recibo-0001-nome-do-cliente.pdf" */
export function nomeArquivoRecibo(numero, nomePagador) {
  const numStr = formatarNumeroRecibo(numero);
  const slug = slugifyFilename(nomePagador);
  return `recibo-${numStr}-${slug}.pdf`;
}

/** Formata data ISO (YYYY-MM-DD) por extenso: "2 de novembro de 2026". */
const MESES_EXTENSO = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function dataPorExtenso(iso) {
  if (!iso) return '';
  const partes = String(iso).slice(0, 10).split('-').map(Number);
  if (partes.length !== 3 || !partes[0] || !partes[1] || !partes[2]) return String(iso);
  const [y, m, d] = partes;
  const mesNome = MESES_EXTENSO[m - 1] || '';
  return `${d} de ${mesNome} de ${y}`;
}

/** Máscara brasileira para telefone (fixo ou celular com DDD). */
export function maskPhoneBR(raw) {
  const d = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (!d) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Validação simples de telefone brasileiro (10 ou 11 dígitos). */
export function isValidPhoneBR(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  return d.length === 10 || d.length === 11;
}

/** Validação simples de e-mail. */
export function isValidEmail(raw) {
  const s = String(raw || '').trim();
  if (!s) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

