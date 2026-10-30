/** Tokens de design: todas as cores vêm de variáveis CSS (modo claro e escuro) — ver src/styles/index.css */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      screens: { md: '768px', xl: '1200px' },
      backgroundColor: {
        page: v('page'),
      },
      colors: {
        surface: v('surface'),
        sunken: v('sunken'),
        line: v('line'),
        ink: v('ink'),
        ink2: v('ink-2'),
        ink3: v('ink-3'),
        accent: { DEFAULT: v('accent'), hover: v('accent-hover'), soft: v('accent-soft') },
        pos: { DEFAULT: v('pos'), soft: v('pos-soft') },
        warn: { DEFAULT: v('warn'), soft: v('warn-soft') },
        risk: { DEFAULT: v('risk'), soft: v('risk-soft') },
        primary: { DEFAULT: v('primary'), hover: v('primary-hover'), pressed: v('primary-pressed'), ink: v('primary-ink') },
        graphite: v('graphite'),
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        aux: ['12px', '16px'],
        body: ['14px', '20px'],
        card: ['16px', '22px'],
        stat: ['28px', '34px'],
        page: ['28px', '34px'],
      },
      borderRadius: { card: '16px', ctl: '10px' },
      maxWidth: { content: '80rem' },
      transitionTimingFunction: { out: 'cubic-bezier(0.2, 0, 0, 1)' },
    },
  },
  plugins: [],
};

