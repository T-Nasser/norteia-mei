import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { MISSIONS_CATALOG } from '@/data/publicConfig';
import { buildMissionSteps, getMissionById } from './missionSteps';
import { useStore } from '@/data/store';
import { useToast } from '@/components/Toast';
import { useMissionsProgress } from './useMissionsProgress';

const MissionsContext = createContext(null);

function getMissionPopupDismissedKey(sessao) {
  const userId = sessao?.id ?? sessao?.email;
  if (userId === undefined || userId === null || String(userId).trim() === '') return null;
  return `norteia_mission_popup_dismissed_${String(userId).trim()}`;
}

function isMissionPopupDismissed(sessao) {
  if (typeof window === 'undefined') return false;
  const key = getMissionPopupDismissedKey(sessao);
  if (!key) return false;
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function markMissionPopupDismissed(sessao) {
  if (typeof window === 'undefined') return;
  const key = getMissionPopupDismissedKey(sessao);
  if (!key) return;
  try {
    window.localStorage.setItem(key, 'true');
  } catch {
    // Ignora em contextos com bloqueio de localStorage
  }
}

export function MissionsProvider({ children }) {
  const { sessao, status, data, derived } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const { toast } = useToast();

  const {
    loaded,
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
    acceptWelcome,
    declineWelcome,
    markDiscoveryCalloutSeen,
    markCelebrated,
    recordMissionStep,
    completeMission,
  } = useMissionsProgress();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showDiscoveryCallout, setShowDiscoveryCallout] = useState(false);
  const [calloutMounted, setCalloutMounted] = useState(false);
  const [showCompletedModal, setShowCompletedModal] = useState(false);
  const [activeMissionId, setActiveMissionId] = useState(null);

  const stopTourRef = useRef(null);
  const tourSessionRef = useRef(0);
  const routeRef = useRef(`${location.pathname}${location.search}`);
  routeRef.current = `${location.pathname}${location.search}`;

  const dataRef = useRef(data);
  dataRef.current = data;
  const derivedRef = useRef(derived);
  derivedRef.current = derived;

  const autenticadoPronto =
    Boolean(sessao?.logado) &&
    Boolean(sessao?.onboardingConcluido) &&
    status === 'ready' &&
    !location.pathname.startsWith('/apresentacao');

  useEffect(() => {
    if (drawerOpen) setDrawerMounted(true);
  }, [drawerOpen]);

  useEffect(() => {
    if (showDiscoveryCallout) setCalloutMounted(true);
  }, [showDiscoveryCallout]);

  // Abre automaticamente a gaveta ao vir da Landing Page via /?missoes=1
  useEffect(() => {
    if (!autenticadoPronto) return;
    const params = new URLSearchParams(location.search);
    if (params.get('missoes') === '1') {
      markMissionPopupDismissed(sessao);
      acceptWelcome();
      setShowWelcome(false);
      setDrawerOpen(true);
      params.delete('missoes');
      const qs = params.toString();
      navigate(qs ? `${location.pathname}?${qs}` : location.pathname, { replace: true });
    }
  }, [autenticadoPronto, location.pathname, location.search, acceptWelcome, navigate, sessao]);

  // Convite único pós-onboarding e painel carregado
  useEffect(() => {
    if (
      !autenticadoPronto ||
      !loaded ||
      preferences.welcomeSeen ||
      isMissionPopupDismissed(sessao) ||
      drawerOpen ||
      activeMissionId
    ) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      if (!isMissionPopupDismissed(sessao)) {
        setShowWelcome(true);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [autenticadoPronto, loaded, preferences.welcomeSeen, drawerOpen, activeMissionId, sessao]);

  // Limpa tour em andamento caso saia da sessão autenticada
  useEffect(() => {
    if (!autenticadoPronto && stopTourRef.current) {
      stopTourRef.current();
      stopTourRef.current = null;
      setActiveMissionId(null);
    }
  }, [autenticadoPronto]);

  const openDrawer = useCallback(() => {
    setShowWelcome(false);
    if (showDiscoveryCallout) {
      setShowDiscoveryCallout(false);
      markDiscoveryCalloutSeen();
    }
    setDrawerOpen(true);
  }, [showDiscoveryCallout, markDiscoveryCalloutSeen]);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const handleAcceptWelcome = useCallback(() => {
    markMissionPopupDismissed(sessao);
    acceptWelcome();
    setShowWelcome(false);
    setDrawerOpen(true);
  }, [acceptWelcome, sessao]);

  const handleDeclineWelcome = useCallback(() => {
    markMissionPopupDismissed(sessao);
    declineWelcome();
    setShowWelcome(false);
    setShowDiscoveryCallout(true);
  }, [declineWelcome, sessao]);

  const dismissDiscoveryCallout = useCallback(() => {
    setShowDiscoveryCallout(false);
    markDiscoveryCalloutSeen();
  }, [markDiscoveryCalloutSeen]);

  const dismissCompletedModal = useCallback(() => {
    setShowCompletedModal(false);
  }, []);

  const openDrawerFromCompleted = useCallback(() => {
    setShowCompletedModal(false);
    setDrawerOpen(true);
  }, []);

  const stopMission = useCallback(() => {
    tourSessionRef.current += 1;
    if (stopTourRef.current) {
      const stopFn = stopTourRef.current;
      stopTourRef.current = null;
      stopFn();
    }
    setActiveMissionId(null);
  }, []);

  const startMission = useCallback(
    async (missionId, { fromStep = 0 } = {}) => {
      const mission = getMissionById(missionId);
      if (!mission) return;

      stopMission();
      const sessionToken = ++tourSessionRef.current;
      setShowWelcome(false);
      setDrawerOpen(false);
      if (showDiscoveryCallout) {
        setShowDiscoveryCallout(false);
        markDiscoveryCalloutSeen();
      }
      if (!preferences.welcomeSeen) {
        acceptWelcome();
      }

      const steps = buildMissionSteps(mission.id, {
        data: dataRef.current,
        derived: derivedRef.current,
      });
      if (!steps.length) return;

      setActiveMissionId(mission.id);
      const safeStart = Math.max(0, Math.min(steps.length - 1, fromStep));
      let passoAtual = safeStart + 1;

      try {
        const { runMissionTour } = await import('./tourEngine');
        if (sessionToken !== tourSessionRef.current) return;
        const stopFn = await runMissionTour({
          mission,
          steps,
          startIndex: safeStart,
          navigate,
          getCurrentRoute: () => routeRef.current,
          prefersReducedMotion: Boolean(prefersReducedMotion),
          onStepChange: (stepIdx, total) => {
            passoAtual = stepIdx + 1;
            recordMissionStep(mission.id, stepIdx, total);
          },
          onComplete: () => {
            if (sessionToken !== tourSessionRef.current) return;
            stopTourRef.current = null;
            setActiveMissionId(null);
            const proximoEstado = completeMission(mission.id, steps.length);
            const concluidasAgora = MISSIONS_CATALOG.filter(
              (m) => proximoEstado?.missions?.[m.id]?.status === 'completed',
            ).length;
            const totalAtual = MISSIONS_CATALOG.length;
            const celebradoAntes = Number(
              proximoEstado?.preferences?.celebratedTotal || 0,
            );

            if (concluidasAgora === totalAtual && celebradoAntes < totalAtual) {
              markCelebrated(totalAtual);
              setShowCompletedModal(true);
            } else {
              toast(`Missão "${mission.titulo}" concluída!`);
              setDrawerOpen(true);
            }
          },
          onCancel: (reason) => {
            if (sessionToken !== tourSessionRef.current) return;
            stopTourRef.current = null;
            setActiveMissionId(null);
            if (reason && reason !== 'target_clicked' && reason !== 'stopped' && passoAtual < steps.length) {
              toast(`Você parou no Passo ${passoAtual} de ${steps.length}. Continue quando quiser em Missões.`);
            }
          },
          onCleanup: (reason) => {
            if (reason === 'target_clicked') return;
            if (mission.id === 'transicao-me') {
              window.dispatchEvent(
                new CustomEvent('norteia:tour-control', {
                  detail: { target: 'transicao-me', action: 'close-modal' },
                }),
              );
            } else if (mission.id === 'preco-certo') {
              window.dispatchEvent(
                new CustomEvent('norteia:tour-control', {
                  detail: { target: 'preco-certo', action: 'restore' },
                }),
              );
            }
          },
        });

        if (sessionToken !== tourSessionRef.current) {
          stopFn?.();
          return;
        }
        stopTourRef.current = stopFn;
      } catch {
        if (sessionToken !== tourSessionRef.current) return;
        stopTourRef.current = null;
        setActiveMissionId(null);
        toast('Não foi possível iniciar o guia visual agora. Tente novamente.', 'warn');
      }
    },
    [
      stopMission,
      showDiscoveryCallout,
      markDiscoveryCalloutSeen,
      preferences.welcomeSeen,
      acceptWelcome,
      navigate,
      prefersReducedMotion,
      recordMissionStep,
      completeMission,
      markCelebrated,
      toast,
    ],
  );

  const value = useMemo(
    () => ({
      drawerOpen,
      drawerMounted,
      openDrawer,
      closeDrawer,
      showWelcome,
      shouldMountWelcome: !preferences.welcomeSeen || showWelcome,
      handleAcceptWelcome,
      handleDeclineWelcome,
      showDiscoveryCallout,
      calloutMounted,
      dismissDiscoveryCallout,
      showCompletedModal,
      dismissCompletedModal,
      openDrawerFromCompleted,
      activeMissionId,
      isRunning: Boolean(activeMissionId),
      startMission,
      stopMission,
      missionsCatalog: MISSIONS_CATALOG,
      missionsMap,
      totalMissions,
      completedCount,
      progressPct,
      nextRecommendedId,
      celebratedTotal,
      hasPendingMissions,
      allCompleted,
      shouldShowPulse,
    }),
    [
      drawerOpen,
      drawerMounted,
      openDrawer,
      closeDrawer,
      showWelcome,
      preferences.welcomeSeen,
      handleAcceptWelcome,
      handleDeclineWelcome,
      showDiscoveryCallout,
      calloutMounted,
      dismissDiscoveryCallout,
      showCompletedModal,
      dismissCompletedModal,
      openDrawerFromCompleted,
      activeMissionId,
      startMission,
      stopMission,
      missionsMap,
      totalMissions,
      completedCount,
      progressPct,
      nextRecommendedId,
      celebratedTotal,
      hasPendingMissions,
      allCompleted,
      shouldShowPulse,
    ],
  );

  return (
    <MissionsContext.Provider value={value}>{children}</MissionsContext.Provider>
  );
}

export function useMissions() {
  return useContext(MissionsContext);
}
