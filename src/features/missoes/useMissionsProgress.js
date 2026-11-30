import { useCallback, useEffect, useMemo, useState } from 'react';
import { MISSIONS_CATALOG } from '@/data/missions';
import { repository } from '@/data/repository';
import { useStore } from '@/data/store';

/**
 * Hook que centraliza preferências e progresso do Modo de Missões via repository.js.
 * Hoje lê/grava em localStorage por conta/modo; quando o banco de dados for criado,
 * a sincronização acontecerá diretamente dentro do repository sem alterar este hook.
 */
export function useMissionsProgress() {
  const { sessao } = useStore();
  const escopoKey = `${sessao?.modo || 'demo'}:${(sessao?.email || '').toLowerCase()}`;

  const [estado, setEstado] = useState(() => repository.getMissoesEstado(sessao));

  useEffect(() => {
    setEstado(repository.getMissoesEstado(sessao));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escopoKey]);

  const acceptWelcome = useCallback(() => {
    const proximo = repository.salvarPreferenciasMissoes(sessao, {
      welcomeSeen: true,
      welcomeChoice: 'accepted',
      welcomeRespondedAt: new Date().toISOString(),
    });
    setEstado(proximo);
    return proximo;
  }, [sessao]);

  const declineWelcome = useCallback(() => {
    const proximo = repository.salvarPreferenciasMissoes(sessao, {
      welcomeSeen: true,
      welcomeChoice: 'declined',
      welcomeRespondedAt: new Date().toISOString(),
      discoveryCalloutSeen: false,
    });
    setEstado(proximo);
    return proximo;
  }, [sessao]);

  const markDiscoveryCalloutSeen = useCallback(() => {
    const proximo = repository.salvarPreferenciasMissoes(sessao, {
      discoveryCalloutSeen: true,
    });
    setEstado(proximo);
    return proximo;
  }, [sessao]);

  const markCelebrated = useCallback(
    (total) => {
      const proximo = repository.salvarPreferenciasMissoes(sessao, {
        celebratedTotal: Number(total) || 0,
      });
      setEstado(proximo);
      return proximo;
    },
    [sessao],
  );

  const recordMissionStep = useCallback(
    (missaoId, stepIndex, totalSteps) => {
      const anterior = repository.getMissoesEstado(sessao)?.missions?.[missaoId];
      if (anterior?.status === 'completed') {
        const proximo = repository.salvarProgressoMissao(sessao, missaoId, {
          lastStep: stepIndex + 1,
          totalSteps,
        });
        setEstado(proximo);
        return proximo;
      }
      const proximo = repository.salvarProgressoMissao(sessao, missaoId, {
        status: 'in_progress',
        lastStep: Math.max(anterior?.lastStep || 0, stepIndex + 1),
        totalSteps,
      });
      setEstado(proximo);
      return proximo;
    },
    [sessao],
  );

  const completeMission = useCallback(
    (missaoId, totalSteps) => {
      const anterior = repository.getMissoesEstado(sessao)?.missions?.[missaoId];
      const countAtual = Number(anterior?.completedCount || 0);
      const now = new Date().toISOString();
      const proximo = repository.salvarProgressoMissao(sessao, missaoId, {
        status: 'completed',
        lastStep: totalSteps,
        totalSteps,
        completedCount: countAtual + 1,
        completedAt: anterior?.completedAt || now,
      });
      setEstado(proximo);
      return proximo;
    },
    [sessao],
  );

  const resumo = useMemo(() => {
    const missionsMap = estado.missions || {};
    const totalMissions = MISSIONS_CATALOG.length;
    const completedCount = MISSIONS_CATALOG.filter(
      (m) => missionsMap[m.id]?.status === 'completed',
    ).length;
    const progressPct =
      totalMissions > 0 ? Math.round((completedCount / totalMissions) * 100) : 0;

    const emAndamento = MISSIONS_CATALOG.find(
      (m) => missionsMap[m.id]?.status === 'in_progress',
    );
    const proximaNaoIniciada = MISSIONS_CATALOG.find(
      (m) => !missionsMap[m.id] || missionsMap[m.id]?.status !== 'completed',
    );
    const nextRecommendedId =
      emAndamento?.id || proximaNaoIniciada?.id || MISSIONS_CATALOG[0]?.id;

    const preferences = estado.preferences || {};
    const celebratedTotal = Number(preferences.celebratedTotal || 0);
    const hasPendingMissions = completedCount < totalMissions;
    const allCompleted = totalMissions > 0 && completedCount === totalMissions;
    const shouldShowPulse =
      preferences.welcomeChoice === 'declined' && completedCount === 0;

    return {
      estado,
      preferences,
      missionsMap,
      totalMissions,
      completedCount,
      progressPct,
      nextRecommendedId,
      celebratedTotal,
      hasPendingMissions,
      allCompleted,
      shouldShowPulse,
    };
  }, [estado]);

  return {
    ...resumo,
    acceptWelcome,
    declineWelcome,
    markDiscoveryCalloutSeen,
    markCelebrated,
    recordMissionStep,
    completeMission,
  };
}
