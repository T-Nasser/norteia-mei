import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUpRight, Compass, X } from 'lucide-react';
import { dur, ease } from '@/lib/motion';
import { useMissions } from './MissionsContext';

/**
 * Aviso exibido imediatamente quando o usuário recusa o convite inicial,
 * indicando visualmente onde o acesso às Missões fica guardado no mobile e no desktop.
 */
export function MissionsDiscoveryCallout() {
  const { showDiscoveryCallout, dismissDiscoveryCallout, openDrawer } =
    useMissions() || {};
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();
  const [pausado, setPausado] = useState(false);

  const semFabMobile = location.pathname.startsWith('/financeiro');
  const temBarraPrecoCerto =
    location.pathname.startsWith('/preco-certo') &&
    new URLSearchParams(location.search).get('aba') !== 'salvos';

  const bottomMobileClass = semFabMobile
    ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))]'
    : temBarraPrecoCerto
      ? 'bottom-[calc(11.75rem+env(safe-area-inset-bottom))]'
      : 'bottom-[calc(9.25rem+env(safe-area-inset-bottom))]';

  useEffect(() => {
    if (!showDiscoveryCallout || pausado) return undefined;
    const timer = window.setTimeout(() => {
      dismissDiscoveryCallout?.();
    }, 11000);
    return () => window.clearTimeout(timer);
  }, [showDiscoveryCallout, pausado, dismissDiscoveryCallout]);

  return (
    <AnimatePresence>
      {showDiscoveryCallout && (
        <motion.aside
          role="status"
          aria-live="polite"
          aria-label="Onde reabrir o Modo de Missões"
          onMouseEnter={() => setPausado(true)}
          onMouseLeave={() => setPausado(false)}
          onFocus={() => setPausado(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setPausado(false);
            }
          }}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
          transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
          className={`fixed z-40 ${bottomMobileClass} inset-x-3 sm:inset-x-auto sm:right-4 sm:w-[340px] lg:bottom-auto lg:top-[76px] lg:right-6 glass rounded-card p-4 shadow-xl`}
          style={{ border: '1px solid var(--glass-border)' }}
        >
          <div className="flex items-start gap-3">
            <div className="icon-tile w-9 h-9 shrink-0 bg-accent-soft text-accent">
              <Compass className="w-4 h-4" aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-body font-semibold text-ink leading-snug">
                  Suas Missões ficam guardadas aqui
                </p>
                <button
                  type="button"
                  onClick={dismissDiscoveryCallout}
                  aria-label="Fechar aviso"
                  className="p-2 -mr-2 -mt-2 rounded-ctl text-ink3 hover:text-ink hover:bg-sunken/60 min-w-[44px] min-h-[44px] inline-flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-aux text-ink2 leading-relaxed lg:hidden">
                {semFabMobile ? (
                  <>
                    Sem pressa! Sempre que quiser ajuda passo a passo, abra o{' '}
                    <strong className="text-ink font-semibold">Menu</strong> lá embaixo.
                  </>
                ) : (
                  <>
                    Sem pressa! Sempre que quiser ajuda passo a passo, toque no botão{' '}
                    <strong className="text-ink font-semibold">+</strong> ou abra o{' '}
                    <strong className="text-ink font-semibold">Menu</strong> lá embaixo.
                  </>
                )}
              </p>

              <p className="hidden lg:block text-aux text-ink2 leading-relaxed">
                Sem pressa! Sempre que quiser ajuda passo a passo, clique no atalho da{' '}
                <strong className="text-ink font-semibold">bússola</strong> acima ou acesse pelo menu do seu perfil.
              </p>

              <div className="pt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={openDrawer}
                  className="btn btn-link text-aux inline-flex items-center gap-1 min-h-[44px] px-1"
                >
                  <span>Abrir Missões agora</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={dismissDiscoveryCallout}
                  className="btn btn-secondary btn-sm min-h-[44px]"
                >
                  Entendi
                </button>
              </div>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="lg:hidden mt-2 pt-2 border-t border-line/70 flex items-center justify-end gap-1.5 text-[11px] font-medium text-accent"
          >
            <span>Atalho rápido logo abaixo</span>
            <ArrowDown className="w-3.5 h-3.5" />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
