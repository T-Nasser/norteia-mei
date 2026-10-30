import { onlyDigits } from './format';

export function maskCNPJ(value) {
  const d = onlyDigits(value).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

export function maskCPF(value) {
  const d = onlyDigits(value).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export const maskDoc = (v) => (onlyDigits(v).length > 11 ? maskCNPJ(v) : maskCPF(v));

function cnpjDigit(base) {
  const weights = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = base.split('').reduce((acc, d, i) => acc + Number(d) * weights[i], 0);
  const r = sum % 11;
  return r < 2 ? 0 : 11 - r;
}

/** Valida os dígitos verificadores do CNPJ. */
export function isValidCNPJ(value) {
  const c = onlyDigits(value);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const d1 = cnpjDigit(c.slice(0, 12));
  const d2 = cnpjDigit(c.slice(0, 12) + d1);
  return c.endsWith(`${d1}${d2}`);
}

/** Gera um CNPJ válido a partir de 12 dígitos (usado só nos dados de exemplo). */
export function makeCNPJ(base12) {
  const d1 = cnpjDigit(base12);
  const d2 = cnpjDigit(base12 + d1);
  return `${base12}${d1}${d2}`;
}

