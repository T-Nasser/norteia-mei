/** Datas como texto ISO "AAAA-MM-DD" (sem fuso) para evitar erros de horário. */
export const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (s) => {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const todayISO = () => toISO(new Date());
export const monthKey = (y, m) => `${y}-${pad(m + 1)}`; // m: 0-11
export const monthKeyOf = (iso) => String(iso).slice(0, 7);
export const yearOf = (iso) => Number(String(iso).slice(0, 4));
export const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
export const addDays = (iso, n) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const daysBetween = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 86400000);

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = fromISO(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};
export const fmtDayMonth = (iso) => {
  const d = fromISO(iso);
  return `${d.getDate()} de ${MESES[d.getMonth()]}`;
};
export const fmtLong = (date) => `${DIAS[date.getDay()]}, ${date.getDate()} de ${MESES[date.getMonth()]}`;
export const fmtCompetencia = (key) => {
  const [y, m] = key.split('-').map(Number);
  return `${cap(MESES[m - 1])} de ${y}`;
};
export const saudacao = (h = new Date().getHours()) => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

/** "hoje", "amanhã", "em 3 dias", "há 2 dias" */
export function relativeDays(iso, ref = todayISO()) {
  const n = daysBetween(ref, iso);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  return n > 0 ? `em ${n} dias` : `há ${-n} dias`;
}

