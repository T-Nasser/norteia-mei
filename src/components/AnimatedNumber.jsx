import { memo, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * Anima números com propósito: mostra a transição quando um valor muda (receita lançada,
 * simulação ajustada, aba trocada). Respeita a preferência por menos movimento.
 */
export const AnimatedNumber = memo(function AnimatedNumber({
  value = 0,
  format = (v) => String(Math.round(v)),
  className = '',
}) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = Number(value) || 0;
    prevRef.current = to;
    if (reduce || from === to) {
      setDisplay(to);
      return;
    }
    let raf;
    const start = performance.now();
    const duration = 520;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // Curva cubic-bezier aproximada (ease-out forte)
      const eased = 1 - Math.pow(1 - t, 3.2);
      setDisplay(from + (to - from) * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduce]);

  return <span className={`num ${className}`}>{format(display)}</span>;
});

