import { useCallback, useEffect, useMemo, useState } from 'react';
import { MISSIONS_CATALOG } from '@/data/missions';
import { missoesService } from '@/services/api';
import { useStore } from '@/data/store';

const ESTADO_INICIAL_MISSOES = {
  version: 1,
  preferences: {
    welcomeSeen: false,
    welcomeChoice: 'pending', // 'pending' | 'accepted' | 'declined'
    welcomeRespondedAt: null,
    discoveryCalloutSeen: false,
    celebratedTotal: 0,
  },
  missions: {},
};

/**
 * Hook que centraliza preferências e progresso do Modo de Missões direto na API PHP (`/missoes/index.php`).
 */
export function useMissionsProgress() {
  const { sessao } = useStore();
  const autenticado = Boolean(sessao?.logado && sessao?.onboardingConcluido);

  const [estado, setEstado] = useState(ESTADO_INICIAL_MISSOES);

  useEffect(() => {
    if (!autenticado) {
      setEstado(ESTADO_INICIAL_MISSOES);
      return;
    }

    let ativo = true;
    missoesService
      .obter()
      .then((res) => {
        if (ativo && res) setEstado(res);
      })
      .catch(() => {
        // Mantém estado inicial até conseguir sincronizar
      });

    return () => {
      ativo = false;
    };
  }, [autenticado, sessao?.email]);

  const salvarNoServidor = useCallback(async (proximoEstado) => {
    setEstado(proximoEstado);
    try {
      const salvo = await missoesService.salvar(proximoEstado);
      if (salvo) setEstado(salvo);
      return salvo || proximoEstado;
    } catch {
      return proximoEstado;
    }
  }, []);

  const acceptWelcome = useCallback(() => {
    const proximo = {
      ...estado,
      preferences: {
        ...estado.preferences,
        welcomeSeen: true,
        welcomeChoice: 'accepted',
        welcomeRespondedAt: new Date().toISOString(),
      },
    };
    return salvarNoServidor(proximo);
  }, [estado, salvarNoServidor]);

  const declineWelcome = useCallback(() => {
    const proximo = {
      ...estado,
      preferences: {
        ...estado.preferences,
        welcomeSeen: true,
        welcomeChoice: 'declined',
        welcomeRespondedAt: new Date().toISOString(),
        discoveryCalloutSeen: false,
      },
    };
    return salvarNoServidor(proximo);
  }, [estado, salvarNoServidor]);

  const markDiscoveryCalloutSeen = useCallback(() => {
    const proximo = {
      ...estado,
      preferences: {
        ...estado.preferences,
        discoveryCalloutSeen: true,
      },
    };
    return salvarNoServidor(proximo);
  }, [estado, salvarNoServidor]);

  const markCelebrated = useCallback(
    (total) => {
      const proximo = {
        ...estado,
        preferences: {
          ...estado.preferences,
          celebratedTotal: Number(total) || 0,
        },
      };
      return salvarNoServidor(proximo);
    },
    [estado, salvarNoServidor],
  );

  const recordMissionStep = useCallback(
    (missaoId, stepIndex, totalSteps) => {
      const anterior = estado.missions?.[missaoId] || {
        status: 'not_started',
        lastStep: 0,
        totalSteps,
        completedCount: 0,
        completedAt: null,
      };
      const nextPatch =
        anterior.status === 'completed'
          ? { lastStep: stepIndex + 1, totalSteps }
          : {
              status: 'in_progress',
              lastStep: Math.max(anterior.lastStep || 0, stepIndex + 1),
              totalSteps,
            };
      const proximo = {
        ...estado,
        missions: {
          ...estado.missions,
          [missaoId]: {
            ...anterior,
            ...nextPatch,
            updatedAt: new Date().toISOString(),
          },
        },
      };
      return salvarNoServidor(proximo);
    },
    [estado, salvarNoServidor],
  );

  const completeMission = useCallback(
    (missaoId, totalSteps) => {
      const anterior = estado.missions?.[missaoId] || {
        completedCount: 0,
        completedAt: null,
      };
      const countAtual = Number(anterior.completedCount || 0);
      const now = new Date().toISOString();
      const proximo = {
        ...estado,
        missions: {
          ...estado.missions,
          [missaoId]: {
            ...anterior,
            status: 'completed',
            lastStep: totalSteps,
            totalSteps,
            completedCount: countAtual + 1,
            completedAt: anterior.completedAt || now,
            updatedAt: now,
          },
        },
      };
      return salvarNoServidor(proximo);
    },
    [estado, salvarNoServidor],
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
