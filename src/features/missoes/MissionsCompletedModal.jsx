import { motion, useReducedMotion } from 'framer-motion';
import { Award, CheckCircle2, Compass, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui';
import { dur, ease } from '@/lib/motion';
import { useMissions } from './MissionsContext';

/**
 * Popup comemorativo exibido uma única vez quando o usuário conclui todas as missões
 * disponíveis no catálogo atual (protegido por celebratedTotal < totalMissions).
 */
export function MissionsCompletedModal() {
  const {
    showCompletedModal,
    dismissCompletedModal,
    openDrawerFromCompleted,
    totalMissions,
  } = useMissions() || {};
  const prefersReducedMotion = useReducedMotion();

  if (!showCompletedModal) return null;

  return (
    <Modal
      open={Boolean(showCompletedModal)}
      onClose={dismissCompletedModal}
      title="Parabéns! Você dominou o Norteia-MEI"
      subtitle={`Todas as ${totalMissions} missões da trilha foram concluídas.`}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
          className="rounded-card bg-pos-soft/75 border border-pos/30 p-4 flex items-start gap-3.5"
        >
          <div className="icon-tile w-11 h-11 shrink-0 bg-pos text-white dark:text-page">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-body font-semibold text-ink inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-pos shrink-0" aria-hidden="true" />
              <span className="num">Trilha completa ({totalMissions}/{totalMissions})</span>
            </p>
            <p className="text-aux text-ink2 leading-relaxed">
              Você já conhece os principais caminhos do seu CNPJ: Guia DAS, Preço Certo, controle do limite anual, recibos, clientes, transição para ME e declaração anual.
            </p>
          </div>
        </motion.div>

        <div className="rounded-ctl bg-sunken/60 border border-line/80 p-3.5 flex items-start gap-2.5 text-aux text-ink2 leading-relaxed">
          <Sparkles className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Para deixar o painel mais limpo, o atalho de missões saiu da barra superior — mas continua sempre disponível no{' '}
            <strong className="text-ink font-semibold">
              menu do seu perfil (ícone com suas iniciais no canto superior direito)
            </strong>{' '}
            e no <strong className="text-ink font-semibold">Menu</strong> do celular, caso queira rever ou refazer algum passo.
          </p>
        </div>

        <div className="pt-2 border-t border-line flex flex-col sm:flex-row-reverse gap-2.5">
          <button
            type="button"
            onClick={dismissCompletedModal}
            className="btn btn-primary auth-neu-btn flex-1 min-h-[44px]"
          >
            <span>Ir para o painel</span>
          </button>
          <button
            type="button"
            onClick={openDrawerFromCompleted}
            className="btn btn-secondary auth-neu-btn flex-1 min-h-[44px]"
          >
            <Compass className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Ver missões</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
