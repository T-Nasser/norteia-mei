import { motion } from 'framer-motion';
import { money } from '@/lib/format';
import { MESES_CURTOS } from '@/lib/dates';

/** Mini gráfico de linha (sparkline) para cartões de indicadores — cores da paleta, traço fino, sem neon. */
export function Sparkline({ values = [], tone = 'pos', width = 68, height = 30 }) {
  const safe = values.length >= 2 ? values : [0, ...(values.length ? values : [1])];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const padX = 3;
  const padY = 5;
  const w = width - padX * 2;
  const h = height - padY * 2;

  const pts = safe.map((v, i) => {
    const x = padX + (i / (safe.length - 1)) * w;
    const y = padY + h - ((v - min) / span) * h;
    return [x, y];
  });

  // Curva suave entre pontos
  const d = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
    const [px, py] = pts[i - 1];
    const cx = ((px + x) / 2).toFixed(1);
    return `${acc} C ${cx} ${py.toFixed(1)}, ${cx} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
  }, '');

  const colorVar = tone === 'accent' ? 'var(--accent)' : tone === 'warn' ? 'var(--warn)' : 'var(--pos)';

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0">
      <motion.path
        d={d}
        fill="none"
        stroke={`rgb(${colorVar})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
      />
    </svg>
  );
}

/**
 * Mini gráfico de barras de entradas e saídas (cartão "Resultado do mês" na tela inicial).
 * Reproduz a composição dos protótipos com as cores oficiais da paleta (positivo e atenção/saída).
 */
export function MiniInOutBars({ series = [] }) {
  const maxVal = Math.max(
    1,
    ...series.flatMap((s) => [s.entradas || 0, s.saidas || 0]),
  );

  return (
    <div>
      <div className="flex items-end justify-between gap-2 h-20 pt-2">
        {series.map((m) => {
          const hIn = Math.max(6, Math.round(((m.entradas || 0) / maxVal) * 64));
          const hOut = Math.max(4, Math.round(((m.saidas || 0) / maxVal) * 64));
          return (
            <div
              key={m.key}
              className="flex-1 flex flex-col items-center gap-1.5 group"
              title={`${MESES_CURTOS[m.m]}: Entradas ${money(m.entradas)} · Saídas ${money(m.saidas)}`}
            >
              <div className="w-full flex items-end justify-center gap-1 h-16">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: hIn }}
                  transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
                  className="w-3 rounded-t-[4px] bg-pos/90 group-hover:bg-pos transition-colors"
                />
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: hOut }}
                  transition={{ duration: 0.4, delay: 0.04, ease: [0.2, 0, 0, 1] }}
                  className="w-3 rounded-t-[4px] bg-warn/85 group-hover:bg-warn transition-colors"
                />
              </div>
              <span className="text-aux text-ink3 num">{MESES_CURTOS[m.m]}</span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-4 mt-3 text-aux text-ink2">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-pos" /> Entradas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-warn" /> Saídas
        </span>
      </div>
    </div>
  );
}

/** Gráfico de barras de 12 meses para "Resumo do mês" em Receitas e Despesas. */
export function YearlyBarsChart({ months = [] }) {
  const maxVal = Math.max(1, ...months.flatMap((m) => [m.entradas || 0, m.saidas || 0]));
  return (
    <div>
      <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-44 pt-4 pb-1 border-b border-line">
        {months.map((m) => {
          const hIn = Math.round(((m.entradas || 0) / maxVal) * 136);
          const hOut = Math.round(((m.saidas || 0) / maxVal) * 136);
          return (
            <div
              key={m.key}
              className="flex flex-col items-center gap-1.5 group"
              title={`${MESES_CURTOS[m.m]}/${String(m.y).slice(-2)} — Entradas: ${money(m.entradas)} · Saídas: ${money(m.saidas)}`}
            >
              <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-36">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: Math.max(m.entradas > 0 ? 5 : 2, hIn) }}
                  transition={{ duration: 0.38, ease: [0.2, 0, 0, 1] }}
                  className="w-2 sm:w-3 rounded-t-[4px] bg-pos/90 group-hover:bg-pos"
                />
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: Math.max(m.saidas > 0 ? 4 : 2, hOut) }}
                  transition={{ duration: 0.38, delay: 0.03, ease: [0.2, 0, 0, 1] }}
                  className="w-2 sm:w-3 rounded-t-[4px] bg-warn/85 group-hover:bg-warn"
                />
              </div>
              <span className="text-[11px] text-ink3 num">{MESES_CURTOS[m.m]}</span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between mt-3 text-aux text-ink2">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-pos" /> Entradas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-warn" /> Saídas
          </span>
        </div>
        <span className="text-ink3">Passe o mouse nas colunas para ver os valores</span>
      </div>
    </div>
  );
}

