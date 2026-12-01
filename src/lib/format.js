/** Formatação e utilitários de texto (pt-BR). */
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const int = new Intl.NumberFormat('pt-BR');

export const money = (v) => brl.format(Number.isFinite(v) ? v : 0);
export const number = (v) => int.format(v || 0);
export const pct = (v) => `${Math.round((v || 0) * 100)}%`;
export const onlyDigits = (s) => String(s ?? '').replace(/\D/g, '');
export const round2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** Converte "1.234,56", "-1234.56", "(123,45)", "R$ 10" em número. */
export function parseBRNumber(input) {
  if (typeof input === 'number') return input;
  let s = String(input ?? '').trim();
  if (!s) return NaN;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  s = s.replace(/R\$|\s/g, '');
  if (s.startsWith('-')) { negative = !negative; s = s.slice(1); }
  if (s.endsWith('-')) { negative = !negative; s = s.slice(0, -1); }
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? (negative ? -n : n) : NaN;
}

/** Máscara de dinheiro digitado: "123456" -> "1.234,56" */
export function maskMoneyInput(raw) {
  const d = onlyDigits(raw).replace(/^0+/, '');
  if (!d) return '';
  const cents = d.padStart(3, '0');
  const inteiro = cents.slice(0, -2);
  return `${int.format(Number(inteiro))},${cents.slice(-2)}`;
}
export const moneyInputFromNumber = (v) => (v || v === 0 ? maskMoneyInput(Math.round(v * 100).toString()) : '');

export const uid = (prefix = 'id') => {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
};

export const initials = (name) =>
  String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'MEI';

export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

