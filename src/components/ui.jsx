import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CheckCircle2, AlertTriangle, AlertCircle, Info, Clock, X, RefreshCw,
} from 'lucide-react';
import { sheetSpring } from '@/lib/motion';

export { ThemeSwitch, ThemeSwitch as ThemeToggle } from './ThemeSwitch';

/** Logo horizontal da plataforma (ícone de bússola + "Norteia MEI" ao lado), adaptada aos modos claro e escuro. */
export function BrandText({ size = 'base', className = '' }) {
  const heightCls = size === 'lg' ? 'h-12 sm:h-14' : 'h-10 sm:h-11';
  return (
    <span className={`inline-flex items-center select-none shrink-0 ${className}`}>
      <img
        src="/brand/logo-full-light.png"
        alt="Norteia MEI"
        className={`block dark:hidden w-auto object-contain opacity-90 ${heightCls}`}
      />
      <img
        src="/brand/logo-full-dark.png"
        alt="Norteia MEI"
        className={`hidden dark:block w-auto object-contain opacity-95 ${heightCls}`}
      />
    </span>
  );
}

/** Apenas o símbolo da logo (bússola Norteia), adaptado aos modos claro e escuro. */
export function BrandMark({ className = 'w-9 h-9' }) {
  return (
    <span className={`inline-flex items-center justify-center select-none shrink-0 ${className}`}>
      <img
        src="/brand/logo-icon-light.png"
        alt="Norteia MEI"
        className="block dark:hidden w-full h-full object-contain opacity-90"
      />
      <img
        src="/brand/logo-icon-dark.png"
        alt="Norteia MEI"
        className="hidden dark:block w-full h-full object-contain opacity-95"
      />
    </span>
  );
}

/** Chip de status: fundo suave da cor de status, texto da cor forte, ícone pequeno (nunca depende só de cor). */
const TONE_MAP = {
  pos: { cls: 'bg-pos-soft text-pos', Icon: CheckCircle2 },
  warn: { cls: 'bg-warn-soft text-warn', Icon: Clock },
  risk: { cls: 'bg-risk-soft text-risk', Icon: AlertTriangle },
  info: { cls: 'bg-accent-soft text-accent', Icon: Info },
  neutral: { cls: 'bg-sunken text-ink2', Icon: Clock },
};

export function StatusChip({ tone = 'neutral', children, icon: CustomIcon, className = '' }) {
  const cfg = TONE_MAP[tone] || TONE_MAP.neutral;
  const Icon = CustomIcon || cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-aux font-medium whitespace-nowrap ${cfg.cls} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/** Campo de formulário: rótulo acima, ajuda abaixo em texto auxiliar, erro em vermelho com ícone. */
export function Field({ label, htmlFor, help, error, optional, children, className = '' }) {
  const feedbackId = htmlFor ? `${htmlFor}-feedback` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="text-body font-medium text-ink flex items-center justify-between gap-2">
          <span>{label}</span>
          {optional && <span className="text-aux font-normal text-ink3">Opcional</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={feedbackId} role="alert" className="text-aux text-risk inline-flex items-center gap-1.5 mt-0.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : (
        help && <p id={feedbackId} className="text-aux text-ink3">{help}</p>
      )}
    </div>
  );
}

/** Aviso (banner): informativo (azul), atenção (âmbar), erro (vermelho); sempre com texto curto e ação clara. */
export function Banner({ tone = 'info', title, children, action, onDismiss, className = '' }) {
  const map = {
    info: { wrap: 'bg-accent-soft/90 border-accent/25', iconCls: 'text-accent', Icon: Info },
    warn: { wrap: 'bg-warn-soft/90 border-warn/30', iconCls: 'text-warn', Icon: AlertTriangle },
    risk: { wrap: 'bg-risk-soft/90 border-risk/30', iconCls: 'text-risk', Icon: AlertCircle },
    pos: { wrap: 'bg-pos-soft/90 border-pos/30', iconCls: 'text-pos', Icon: CheckCircle2 },
  };
  const { wrap, iconCls, Icon } = map[tone] || map.info;
  return (
    <div className={`rounded-card border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${wrap} ${className}`}>
      <div className="flex items-start gap-3">
        <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconCls}`} aria-hidden="true" />
        <div className="text-body text-ink">
          {title && <p className="font-semibold text-ink mb-0.5">{title}</p>}
          <div className="text-ink2">{children}</div>
        </div>
      </div>
      {(action || onDismiss) && (
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          {action}
          {onDismiss && (
            <button type="button" onClick={onDismiss} aria-label="Dispensar aviso" className="p-1.5 text-ink3 hover:text-ink rounded-ctl">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Estado vazio: ícone simples, uma frase e um botão de ação. Nunca deixar área em branco sem explicação. */
export function EmptyState({ icon: Icon = Info, title, description, action, className = '' }) {
  return (
    <div className={`card p-8 text-center flex flex-col items-center justify-center gap-3 ${className}`}>
      <div className="icon-tile w-10 h-10">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      {title && <h3 className="text-card font-semibold text-ink">{title}</h3>}
      {description && <p className="text-body text-ink2 max-w-md">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/** Selo discreto para textos provisórios que exigem revisão contábil/jurídica (seção 13 e 15). */
export function ProvisionalNote({ children = 'Texto provisório — sujeito à validação com contador antes da publicação.' }) {
  return (
    <p className="text-aux text-ink3 italic inline-flex items-center gap-1.5">
      <Info className="w-3.5 h-3.5 shrink-0 text-ink3" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Bloqueia a rolagem do documento enquanto um modal ou drawer estiver aberto, compensando a barra lateral. */
function useLockBodyScroll(active) {
  useEffect(() => {
    if (!active) return undefined;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - html.clientWidth;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const computedPaddingRight = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
    }

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;
    };
  }, [active]);
}

/** Janela modal com vidro fosco, trava de scroll no fundo e fechamento por Esc. */
export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) {
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef(null);

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement;
    const raf = window.requestAnimationFrame(() => {
      dialogRef.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(raf);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0"
            style={{ background: 'var(--backdrop)' }}
          />
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
            transition={prefersReducedMotion ? { duration: 0 } : sheetSpring}
            className={`relative z-10 w-full ${maxWidth} glass rounded-card p-4 sm:p-6 shadow-xl my-auto focus:outline-none`}
            style={{ border: '1px solid var(--glass-border)' }}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                {title && <h2 className="text-card font-semibold text-ink">{title}</h2>}
                {subtitle && <p className="text-aux text-ink3 mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar janela"
                className="p-2 -m-1 rounded-ctl text-ink3 hover:text-ink hover:bg-sunken/60 min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Painel lateral deslizante (no celular abre em tela cheia) — usa vidro fosco. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  header,
  ariaLabel,
  children,
  width = 'md:max-w-md',
}) {
  const prefersReducedMotion = useReducedMotion();
  const drawerCloseBtnRef = useRef(null);
  const previousFocusRef = useRef(null);

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      drawerCloseBtnRef.current?.focus({ preventScroll: true });
    }, 30);
    return () => {
      window.clearTimeout(focusTimer);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        try {
          prev.focus({ preventScroll: true });
        } catch {}
      }
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel || title || 'Painel'}
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="fixed inset-0 backdrop-blur-sm"
            style={{ background: 'var(--backdrop)' }}
          />
          <motion.div
            initial={prefersReducedMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? undefined : { x: '100%' }}
            transition={prefersReducedMotion ? { duration: 0 } : sheetSpring}
            className={`relative z-10 w-full ${width} h-full glass flex flex-col shadow-2xl`}
            style={{ borderLeft: '1px solid var(--glass-border)' }}
          >
            <div className="px-5 sm:px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
              {header ? (
                <div className="min-w-0 flex-1">{header}</div>
              ) : (
                <div className="min-w-0">
                  <h2 className="text-card font-semibold text-ink truncate">{title}</h2>
                  {subtitle && <p className="text-aux text-ink3 mt-0.5 truncate">{subtitle}</p>}
                </div>
              )}
              <button
                ref={drawerCloseBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Fechar painel"
                className="p-2 rounded-ctl text-ink3 hover:text-ink hover:bg-sunken/60 min-w-[44px] min-h-[44px] inline-flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] scroll-thin">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Estados de carregando e de erro prontos para todas as telas (seção 12 e 16.3). */
export function ScreenStatus({ loading, error, onRetry, children }) {
  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Carregando conteúdo">
        <div className="h-8 w-56 rounded-ctl bg-sunken animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-8 card p-6 h-52 animate-pulse bg-sunken/50" />
          <div className="md:col-span-4 card p-6 h-52 animate-pulse bg-sunken/50" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card p-6 h-32 animate-pulse bg-sunken/50" />
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="card p-8 max-w-lg mx-auto my-8 text-center flex flex-col items-center gap-3" role="alert">
        <div className="w-10 h-10 rounded-ctl bg-risk-soft text-risk inline-flex items-center justify-center">
          <AlertCircle className="w-5 h-5" />
        </div>
        <h2 className="text-card font-semibold text-ink">Não foi possível carregar esta tela</h2>
        <p className="text-body text-ink2">{error} Verifique sua conexão ou tente novamente em instantes.</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn btn-primary mt-2">
            <RefreshCw className="w-4 h-4" /> Tentar novamente
          </button>
        )}
      </div>
    );
  }
  return children;
}

