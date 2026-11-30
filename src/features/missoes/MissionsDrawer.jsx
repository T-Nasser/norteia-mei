import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Compass,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Drawer, StatusChip } from '@/components/ui';
import { ease } from '@/lib/motion';
import { useMissions } from './MissionsContext';

export function MissionsDrawer() {
  const {
    drawerOpen,
    closeDrawer,
    missionsCatalog,
    missionsMap,
    totalMissions,
    completedCount,
    progressPct,
    nextRecommendedId,
    activeMissionId,
    startMission,
  } = useMissions() || {};
  const prefersReducedMotion = useReducedMotion();

  const missoesOrdenadas = useMemo(() => {
    if (!missionsCatalog) return [];
    const pendentes = missionsCatalog.filter(
      (m) => missionsMap[m.id]?.status !== 'completed',
    );
    const concluidas = missionsCatalog.filter(
      (m) => missionsMap[m.id]?.status === 'completed',
    );

    // Coloca em andamento / recomendada no topo para decisão imediata
    const pendentesOrdenadas = [...pendentes].sort((a, b) => {
      const aProg =
        missionsMap[a.id]?.status === 'in_progress'
          ? 0
          : a.id === nextRecommendedId
            ? 1
            : 2;
      const bProg =
        missionsMap[b.id]?.status === 'in_progress'
          ? 0
          : b.id === nextRecommendedId
            ? 1
            : 2;
      if (aProg !== bProg) return aProg - bProg;
      return a.ordem - b.ordem;
    });

    return [...pendentesOrdenadas, ...concluidas];
  }, [missionsCatalog, missionsMap, nextRecommendedId]);

  if (!missionsCatalog) return null;

  const renderMissionCard = (m) => {
    const prog = missionsMap[m.id];
    const concluida = prog?.status === 'completed';
    const emAndamento = prog?.status === 'in_progress';
    const recomendada = !concluida && !emAndamento && m.id === nextRecommendedId;
    const ativaAgora = activeMissionId === m.id;

    if (concluida) {
      return (
        <motion.article
          key={m.id}
          layout={!prefersReducedMotion}
          transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease }}
          className="card px-3.5 py-2.5 border-line/70 bg-surface/65 opacity-85 hover:opacity-100 transition-opacity"
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-full bg-pos-soft text-pos inline-flex items-center justify-center shrink-0"
              >
                <Check className="w-3.5 h-3.5" strokeWidth={2.4} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-aux font-semibold text-ink leading-snug truncate">
                  {m.titulo}
                </h3>
                <p className="text-[11px] text-ink3 truncate num">
                  {m.categoria} · {m.tempo}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => startMission(m.id)}
              disabled={ativaAgora}
              aria-label={`Refazer missão ${m.titulo}`}
              className="btn-ghost px-2.5 min-h-[40px] sm:min-h-[34px] rounded-ctl text-[12px] font-medium text-ink3 hover:text-ink inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refazer</span>
            </button>
          </div>
        </motion.article>
      );
    }

    return (
      <motion.article
        key={m.id}
        layout={!prefersReducedMotion}
        transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease }}
        className={`card p-4 space-y-3 transition-colors ${
          recomendada ? 'border-accent/45 bg-accent-soft/25' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className={`w-8 h-8 rounded-full num text-[13px] font-semibold inline-flex items-center justify-center shrink-0 mt-0.5 ${
                recomendada || emAndamento
                  ? 'bg-accent text-white dark:text-page'
                  : 'bg-sunken text-ink2 border border-line/80'
              }`}
            >
              {m.ordem}
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink3 num">
                <span>{m.categoria}</span>
                <span aria-hidden="true">·</span>
                <span>{m.tempo}</span>
              </div>
              <h3 className="text-body font-semibold text-ink leading-snug">
                {m.titulo}
              </h3>
            </div>
          </div>

          <div className="shrink-0">
            {emAndamento ? (
              <StatusChip tone="warn" className="num">
                Passo {prog.lastStep}/{m.totalPassos}
              </StatusChip>
            ) : recomendada ? (
              <StatusChip tone="info">Próxima</StatusChip>
            ) : null}
          </div>
        </div>

        <p className="text-aux text-ink2 leading-relaxed">{m.resumo}</p>

        <div className="flex items-center justify-end gap-2 pt-1">
          {emAndamento ? (
            <button
              type="button"
              onClick={() =>
                startMission(m.id, { fromStep: Math.max(0, (prog?.lastStep || 1) - 1) })
              }
              disabled={ativaAgora}
              className="btn btn-primary btn-sm min-h-[44px] sm:min-h-[38px]"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Continuar (Passo {prog.lastStep})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startMission(m.id)}
              disabled={ativaAgora}
              className="btn btn-primary auth-neu-btn btn-sm min-h-[44px] sm:min-h-[38px]"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Iniciar missão</span>
            </button>
          )}
        </div>
      </motion.article>
    );
  };

  return (
    <Drawer
      open={Boolean(drawerOpen)}
      onClose={closeDrawer}
      title="Missões do MEI"
      subtitle="Aprenda na prática em passos curtos de 1 a 2 minutos."
      width="md:max-w-lg"
    >
      <div className="space-y-4">
        {/* Card de progresso geral limpo (sem badge redundante) */}
        <section className="card auth-neu-card p-4 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="icon-tile w-9 h-9 shrink-0">
              <Compass className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-body font-semibold text-ink">Sua trilha de aprendizado</p>
              <p className="text-aux text-ink3 num">
                {completedCount} de {totalMissions} missões concluídas ({progressPct}%)
              </p>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso nas missões: ${completedCount} de ${totalMissions}`}
            className="h-2 w-full rounded-full bg-sunken overflow-hidden"
          >
            <div
              className={`h-full w-full rounded-full bg-pos origin-left ${
                prefersReducedMotion ? '' : 'transition-transform duration-300'
              }`}
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))})` }}
            />
          </div>

          <p className="text-[12px] text-ink3 flex items-start gap-2 leading-snug">
            <ShieldCheck className="w-4 h-4 text-pos shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              As missões usam os dados que você já cadastrou (ou exemplos ilustrativos se ainda estiver começando), sem alterar seu caixa real.
            </span>
          </p>
        </section>

        {/* Lista de missões: pendentes completas no topo, concluídas compactas abaixo */}
        <div className="space-y-2.5">
          {missoesOrdenadas.map(renderMissionCard)}
        </div>
      </div>
    </Drawer>
  );
}
