import { Compass, ShieldCheck, Sparkles, Timer } from 'lucide-react';
import { Modal } from '@/components/ui';
import { useMissions } from './MissionsContext';

export function MissionsWelcomeModal() {
  const { showWelcome, handleAcceptWelcome, handleDeclineWelcome, totalMissions } =
    useMissions() || {};

  if (!showWelcome) return null;

  return (
    <Modal
      open={Boolean(showWelcome)}
      onClose={handleDeclineWelcome}
      title="Quer conhecer o Modo de Missões?"
      subtitle="Aprenda suas obrigações como MEI na prática, sem medo de errar."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="rounded-card bg-accent-soft/65 border border-accent/25 p-4 flex items-start gap-3">
          <div className="icon-tile w-10 h-10 shrink-0 bg-accent text-white dark:text-page">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-body text-ink2 leading-relaxed">
            Preparamos{' '}
            <strong className="text-ink font-semibold num">
              {totalMissions} missões rápidas
            </strong>{' '}
            que apontam na tela onde ficam a Guia DAS, o cálculo de preço, os recibos e o controle do limite anual — sempre em português claro.
          </p>
        </div>

        <ul className="space-y-2 text-aux text-ink2">
          <li className="flex items-center gap-2.5">
            <Timer className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <span>Fluxos curtos de 1 a 2 minutos, no seu próprio ritmo.</span>
          </li>
          <li className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-pos shrink-0" aria-hidden="true" />
            <span>Somente aprendizado: nunca cria lançamentos falsos no seu caixa real.</span>
          </li>
        </ul>

        <div className="pt-2 border-t border-line flex flex-col sm:flex-row-reverse gap-2.5">
          <button
            type="button"
            onClick={handleAcceptWelcome}
            className="btn btn-primary auth-neu-btn flex-1 min-h-[44px]"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Ver minhas Missões</span>
          </button>
          <button
            type="button"
            onClick={handleDeclineWelcome}
            className="btn btn-secondary auth-neu-btn flex-1 min-h-[44px]"
          >
            Agora não
          </button>
        </div>
      </div>
    </Modal>
  );
}
