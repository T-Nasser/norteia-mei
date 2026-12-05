import { useCallback, useEffect, useMemo, useState } from 'react';
import { MISSIONS_CATALOG } from '@/data/publicConfig';
import { missoesService, preferenciasService } from '@/services/api';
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
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!autenticado) {
      setEstado(ESTADO_INICIAL_MISSOES);
      setLoaded(false);
      return;
    }

    let ativo = true;
    setLoaded(false);
    missoesService
      .obter()
      .then((res) => {
        if (ativo && res) setEstado(res);
      })
      .catch(() => {
        // Mantém estado inicial até conseguir sincronizar
      })
      .finally(() => {
        if (ativo) setLoaded(true);
      });

    return () => {
      ativo = false;
    };
  }, [autenticado, sessao?.email]);

  const acceptWelcome = useCallback(async () => {
    const now = new Date().toISOString();
    const proximo = {
      ...estado,
      preferences: {
        ...estado.preferences,
        welcomeSeen: true,
        welcomeChoice: 'accepted',
        welcomeRespondedAt: now,
      },
    };
    setEstado(proximo);
    try {
      await preferenciasService.salvar({
        missoesBoasVindasVistas: true,
        missoesEscolha: 'ACCEPTED',
        missoesRespondidaEm: now,
      });
    } catch {
      // Mantem estado local em tela caso a rede oscile
    }
    return proximo;
  }, [estado]);

  const declineWelcome = useCallback(async () => {
    const now = new Date().toISOString();
    const proximo = {
      ...estado,
      preferences: {
        ...estado.preferences,
        welcomeSeen: true,
        welcomeChoice: 'declined',
        welcomeRespondedAt: now,
        discoveryCalloutSeen: false,
      },
    };
    setEstado(proximo);
    try {
      await preferenciasService.salvar({
        missoesBoasVindasVistas: true,
        missoesEscolha: 'DECLINED',
        missoesRespondidaEm: now,
        missoesDescobertaVista: false,
      });
    } catch {
      // Mantem estado local em tela caso a rede oscile
    }
    return proximo;
  }, [estado]);

  const markDiscoveryCalloutSeen = useCallback(async () => {
    const proximo = {
      ...estado,
      preferences: {
        ...estado.preferences,
        discoveryCalloutSeen: true,
      },
    };
    setEstado(proximo);
    try {
      await preferenciasService.salvar({
        missoesDescobertaVista: true,
      });
    } catch {
      // Mantem estado local em tela caso a rede oscile
    }
    return proximo;
  }, [estado]);

  const markCelebrated = useCallback(
    async (total) => {
      const totalNum = Number(total) || 0;
      const proximo = {
        ...estado,
        preferences: {
          ...estado.preferences,
          celebratedTotal: totalNum,
        },
      };
      setEstado(proximo);
      try {
        await preferenciasService.salvar({
          missoesCelebradoTotal: totalNum,
        });
      } catch {
        // Mantem estado local em tela caso a rede oscile
      }
      return proximo;
    },
    [estado],
  );

  const recordMissionStep = useCallback(
    async (missaoId, stepIndex, totalSteps) => {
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
      const nextStatus = String(nextPatch.status || anterior.status || 'in_progress');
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
      setEstado(proximo);
      try {
        await missoesService.salvar({
          tipo: 'missao',
          codigo: missaoId,
          status: nextStatus.toUpperCase(),
          ultimoPasso: nextPatch.lastStep,
          totalConcluidas: Number(anterior.completedCount || 0),
        });
      } catch {
        // Mantem progresso otimista em tela
      }
      return proximo;
    },
    [estado],
  );

  const completeMission = useCallback(
    async (missaoId, totalSteps) => {
      const anterior = estado.missions?.[missaoId] || {
        completedCount: 0,
        completedAt: null,
      };
      const countAtual = Number(anterior.completedCount || 0);
      const nextCount = countAtual + 1;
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
            completedCount: nextCount,
            completedAt: anterior.completedAt || now,
            updatedAt: now,
          },
        },
      };
      setEstado(proximo);
      try {
        await missoesService.salvar({
          tipo: 'missao',
          codigo: missaoId,
          status: 'COMPLETED',
          ultimoPasso: totalSteps,
          totalConcluidas: nextCount,
        });
      } catch {
        // Mantem progresso otimista em tela
      }
      return proximo;
    },
    [estado],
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
    loaded,
    acceptWelcome,
    declineWelcome,
    markDiscoveryCalloutSeen,
    markCelebrated,
    recordMissionStep,
    completeMission,
  };
}
