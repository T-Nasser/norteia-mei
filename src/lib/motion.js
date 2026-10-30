/**
 * Movimento com propósito: cada animação mostra mudança de estado, dá retorno ou guia o olhar.
 * Durações curtas, curva suave, sem loops contínuos. Respeita "reduzir movimento" (MotionConfig).
 */
export const ease = [0.2, 0, 0, 1];
export const dur = { fast: 0.15, base: 0.2, slow: 0.32, number: 0.7 };

/** Entrada de página: leve subida + opacidade (orienta o olhar para o novo conteúdo). */
export const pageVariants = {
  initial: { opacity: 0, y: 6 },
  enter: { opacity: 1, y: 0, transition: { duration: dur.slow, ease } },
  exit: { opacity: 0, transition: { duration: 0.12, ease } },
};

/** Cascata curta dos cartões: guia a leitura de cima para baixo. */
export const stagger = (step = 0.045, delay = 0.02) => ({
  hidden: {},
  show: { transition: { staggerChildren: step, delayChildren: delay } },
});
export const rise = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: dur.slow, ease } },
};

/** Itens de lista que entram/saem (mudança de estado). */
export const listItem = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto', transition: { duration: dur.base, ease } },
  exit: { opacity: 0, height: 0, transition: { duration: dur.base, ease } },
};

export const sheetSpring = { type: 'tween', duration: 0.26, ease };

