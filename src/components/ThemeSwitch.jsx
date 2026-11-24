import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { useTheme } from "./ThemeProvider";

const TRACK_TRAVEL = 28; // Trilho 56px - botão 24px - margens 2px*2 = 28px
const DRAG_DISTANCE = 75; // Distância virtual de arraste para controle fino do cone
const DRAG_LERP = 0.14; // Fator de amortecimento suave (inércia) no scrubbing
const KNOB_SPRING = { type: "spring", stiffness: 320, damping: 28, mass: 0.75 };

/** Renderiza o trilho em vidro fosco e a interface visual do knob Sol/Lua. */
function SwitchVisual({
  uid,
  isVertical,
  knobPos,
  dayOpacity,
  nightOpacity,
  dayVisibility,
  nightVisibility,
  compassRotate,
  prefersReducedMotion,
  visualDark,
  interactive = false,
}) {
  return (
    <>
      {/* Trilho em cápsula (Pill Track) com vidro fosco e cenas Dia/Noite */}
      <span
        aria-hidden="true"
        className="relative w-full h-full rounded-full overflow-hidden backdrop-blur-md"
        style={{
          boxShadow: visualDark
            ? "inset 0 1px 2px rgba(2, 6, 23, 0.72), 0 0 0 1px rgba(148, 163, 184, 0.24), 0 2px 8px rgba(4, 9, 18, 0.35)"
            : "inset 0 1px 2px rgba(31, 45, 61, 0.08), 0 0 0 1px rgba(255, 255, 255, 0.9), 0 2px 8px rgba(31, 45, 61, 0.09)",
        }}
      >
        {/* Cena Dia (Light Mode): vidro fosco claro + filete Halo Solar + marcas náuticas */}
        <motion.span
          style={{
            opacity: dayOpacity,
            visibility: dayVisibility,
            background: isVertical
              ? "linear-gradient(180deg, rgba(255, 251, 235, 0.92) 0%, rgba(248, 250, 252, 0.88) 54%, rgba(224, 242, 254, 0.94) 100%)"
              : "linear-gradient(90deg, rgba(255, 251, 235, 0.92) 0%, rgba(248, 250, 252, 0.88) 54%, rgba(224, 242, 254, 0.94) 100%)",
          }}
          className="absolute inset-0 rounded-full"
        >
          {isVertical ? (
            <svg viewBox="0 0 28 56" className="w-full h-full" fill="none">
              <defs>
                <linearGradient
                  id={`halo-rim-v-${uid}`}
                  x1="14"
                  y1="0"
                  x2="14"
                  y2="56"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="rgba(245, 158, 11, 0.55)" />
                  <stop offset="50%" stopColor="rgba(186, 230, 253, 0.45)" />
                  <stop offset="100%" stopColor="rgba(56, 189, 248, 0.65)" />
                </linearGradient>
              </defs>
              <rect
                x="1.5"
                y="1.5"
                width="25"
                height="53"
                rx="12.5"
                stroke={`url(#halo-rim-v-${uid})`}
                strokeWidth="0.9"
              />
              <circle
                cx="14"
                cy="14"
                r="10.5"
                stroke="rgba(148, 163, 184, 0.32)"
                strokeWidth="0.6"
              />
              <line
                x1="14"
                y1="25"
                x2="14"
                y2="51"
                stroke="rgba(100, 116, 139, 0.2)"
                strokeWidth="0.5"
              />
              <line
                x1="3.5"
                y1="36"
                x2="24.5"
                y2="36"
                stroke="rgba(100, 116, 139, 0.16)"
                strokeWidth="0.5"
              />
              <path
                d="M9.5 23 L14 28 L18.5 23"
                stroke="rgba(217, 119, 6, 0.28)"
                strokeWidth="0.7"
              />
              <line
                x1="2.2"
                y1="42"
                x2="4.4"
                y2="42"
                stroke="rgba(100, 116, 139, 0.36)"
                strokeWidth="0.6"
              />
              <line
                x1="23.6"
                y1="42"
                x2="25.8"
                y2="42"
                stroke="rgba(100, 116, 139, 0.36)"
                strokeWidth="0.6"
              />
              <line
                x1="14"
                y1="52.6"
                x2="14"
                y2="50.4"
                stroke="rgba(56, 189, 248, 0.55)"
                strokeWidth="0.7"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 56 28" className="w-full h-full" fill="none">
              <defs>
                <linearGradient
                  id={`halo-rim-${uid}`}
                  x1="0"
                  y1="14"
                  x2="56"
                  y2="14"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="rgba(245, 158, 11, 0.55)" />
                  <stop offset="50%" stopColor="rgba(186, 230, 253, 0.45)" />
                  <stop offset="100%" stopColor="rgba(56, 189, 248, 0.65)" />
                </linearGradient>
              </defs>
              <rect
                x="1.5"
                y="1.5"
                width="53"
                height="25"
                rx="12.5"
                stroke={`url(#halo-rim-${uid})`}
                strokeWidth="0.9"
              />
              <circle
                cx="14"
                cy="14"
                r="10.5"
                stroke="rgba(148, 163, 184, 0.32)"
                strokeWidth="0.6"
              />
              <line
                x1="25"
                y1="14"
                x2="51"
                y2="14"
                stroke="rgba(100, 116, 139, 0.2)"
                strokeWidth="0.5"
              />
              <line
                x1="36"
                y1="3.5"
                x2="36"
                y2="24.5"
                stroke="rgba(100, 116, 139, 0.16)"
                strokeWidth="0.5"
              />
              <path
                d="M23 9.5 L28 14 L23 18.5"
                stroke="rgba(217, 119, 6, 0.28)"
                strokeWidth="0.7"
              />
              <line
                x1="42"
                y1="2.2"
                x2="42"
                y2="4.4"
                stroke="rgba(100, 116, 139, 0.36)"
                strokeWidth="0.6"
              />
              <line
                x1="42"
                y1="23.6"
                x2="42"
                y2="25.8"
                stroke="rgba(100, 116, 139, 0.36)"
                strokeWidth="0.6"
              />
              <line
                x1="49"
                y1="7"
                x2="47.4"
                y2="8.4"
                stroke="rgba(56, 189, 248, 0.48)"
                strokeWidth="0.6"
              />
              <line
                x1="49"
                y1="21"
                x2="47.4"
                y2="19.6"
                stroke="rgba(56, 189, 248, 0.48)"
                strokeWidth="0.6"
              />
              <line
                x1="52.6"
                y1="14"
                x2="50.4"
                y2="14"
                stroke="rgba(56, 189, 248, 0.55)"
                strokeWidth="0.7"
              />
            </svg>
          )}
        </motion.span>

        {/* Cena Noite (Dark Mode): marinho-escuro translúcido + onda Aurora Boreal + estrelas 1px */}
        <motion.span
          style={{
            opacity: nightOpacity,
            visibility: nightVisibility,
            background: isVertical
              ? "linear-gradient(180deg, rgba(10, 18, 34, 0.94) 0%, rgba(16, 29, 51, 0.9) 55%, rgba(20, 36, 62, 0.92) 100%)"
              : "linear-gradient(90deg, rgba(10, 18, 34, 0.94) 0%, rgba(16, 29, 51, 0.9) 55%, rgba(20, 36, 62, 0.92) 100%)",
          }}
          className="absolute inset-0 rounded-full"
        >
          {isVertical ? (
            <svg viewBox="0 0 28 56" className="w-full h-full" fill="none">
              <defs>
                <linearGradient
                  id={`aurora-wave-v-${uid}`}
                  x1="6"
                  y1="6"
                  x2="22"
                  y2="34"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="rgba(52, 211, 153, 0.1)" />
                  <stop offset="42%" stopColor="rgba(52, 211, 153, 0.85)" />
                  <stop offset="76%" stopColor="rgba(45, 212, 191, 0.72)" />
                  <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
                </linearGradient>
                <filter
                  id={`aurora-blur-v-${uid}`}
                  x="-40%"
                  y="-20%"
                  width="180%"
                  height="140%"
                >
                  <feGaussianBlur stdDeviation="1.4" />
                </filter>
              </defs>
              <path
                d="M17.5 4 Q10.5 13 15 21 T12 35"
                stroke={`url(#aurora-wave-v-${uid})`}
                strokeWidth="4.2"
                strokeLinecap="round"
                filter={`url(#aurora-blur-v-${uid})`}
              />
              <path
                d="M17.2 5 Q11.2 13.5 14.8 21 T12.2 33"
                stroke={`url(#aurora-wave-v-${uid})`}
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.85"
              />
              <circle
                cx="7.5"
                cy="9.5"
                r="0.65"
                fill="rgba(226, 232, 240, 0.85)"
              />
              <circle
                cx="20.5"
                cy="14"
                r="0.55"
                fill="rgba(186, 230, 253, 0.78)"
              />
              <circle cx="8" cy="21" r="0.6" fill="rgba(226, 232, 240, 0.8)" />
              <circle
                cx="21"
                cy="26.5"
                r="0.5"
                fill="rgba(226, 232, 240, 0.7)"
              />
              <circle
                cx="10"
                cy="30"
                r="0.5"
                fill="rgba(167, 243, 208, 0.65)"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 56 28" className="w-full h-full" fill="none">
              <defs>
                <linearGradient
                  id={`aurora-wave-${uid}`}
                  x1="4"
                  y1="18"
                  x2="36"
                  y2="8"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="rgba(52, 211, 153, 0.1)" />
                  <stop offset="38%" stopColor="rgba(52, 211, 153, 0.85)" />
                  <stop offset="72%" stopColor="rgba(45, 212, 191, 0.72)" />
                  <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
                </linearGradient>
                <filter
                  id={`aurora-blur-${uid}`}
                  x="-20%"
                  y="-40%"
                  width="140%"
                  height="180%"
                >
                  <feGaussianBlur stdDeviation="1.4" />
                </filter>
              </defs>
              <path
                d="M5 24 L18 19 M12 24.5 L23 19.5 M20 25 L28 20 M6 22 H31"
                stroke="rgba(148, 163, 184, 0.14)"
                strokeWidth="0.5"
              />
              <path
                d="M4 17.5 Q13 10.5 21 15 T35 12"
                stroke={`url(#aurora-wave-${uid})`}
                strokeWidth="4.2"
                strokeLinecap="round"
                filter={`url(#aurora-blur-${uid})`}
              />
              <path
                d="M5 17.2 Q13.5 11.2 21 14.8 T33 12.2"
                stroke={`url(#aurora-wave-${uid})`}
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.85"
              />
              <circle
                cx="9.5"
                cy="7.5"
                r="0.65"
                fill="rgba(226, 232, 240, 0.85)"
              />
              <circle
                cx="15.5"
                cy="5.5"
                r="0.5"
                fill="rgba(186, 230, 253, 0.75)"
              />
              <circle
                cx="22.5"
                cy="7.8"
                r="0.6"
                fill="rgba(226, 232, 240, 0.8)"
              />
              <circle
                cx="28.5"
                cy="5.8"
                r="0.5"
                fill="rgba(226, 232, 240, 0.7)"
              />
              <circle
                cx="11.5"
                cy="18.5"
                r="0.5"
                fill="rgba(167, 243, 208, 0.65)"
              />
              <circle
                cx="26.5"
                cy="18.2"
                r="0.5"
                fill="rgba(186, 230, 253, 0.65)"
              />
            </svg>
          )}
        </motion.span>
      </span>

      {/* Botão / Knob Deslizante (Sol / Lua) */}
      <motion.span
        aria-hidden="true"
        whileHover={interactive && !prefersReducedMotion ? { scale: 1.05 } : undefined}
        whileTap={interactive && !prefersReducedMotion ? { scale: 0.94 } : undefined}
        style={isVertical ? { y: knobPos } : { x: knobPos }}
        className={`absolute left-[2px] top-[2px] w-[24px] h-[24px] rounded-full will-change-transform ${
          interactive ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        {/* Face Dia: Sol ouro-solar 3D + anel concêntrico de rosa dos ventos */}
        <motion.span
          style={{
            opacity: dayOpacity,
            visibility: dayVisibility,
            background:
              "radial-gradient(circle at 35% 30%, #FFFFFF 0%, #F8FAFC 68%, #E2E8F0 100%)",
            boxShadow:
              "0 1px 4px rgba(15, 23, 42, 0.22), 0 0 8px rgba(245, 158, 11, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
          }}
          className="absolute inset-0 rounded-full flex items-center justify-center"
        >
          <motion.svg
            viewBox="0 0 24 24"
            style={{ rotate: prefersReducedMotion ? 0 : compassRotate }}
            className="w-full h-full"
            fill="none"
          >
            <circle
              cx="12"
              cy="12"
              r="10.2"
              stroke="rgba(217, 119, 6, 0.32)"
              strokeWidth="0.6"
            />
            <circle
              cx="12"
              cy="12"
              r="8"
              stroke="rgba(180, 83, 9, 0.42)"
              strokeWidth="0.6"
              strokeDasharray="1.2 1.6"
            />
            <path d="M12 1.4 L13 4 H11 Z" fill="rgba(217, 119, 6, 0.72)" />
            <path d="M12 22.6 L13 20 H11 Z" fill="rgba(217, 119, 6, 0.65)" />
            <path d="M1.4 12 L4 11 V13 Z" fill="rgba(217, 119, 6, 0.65)" />
            <path d="M22.6 12 L20 11 V13 Z" fill="rgba(217, 119, 6, 0.65)" />
          </motion.svg>
          <span
            className="absolute w-[11px] h-[11px] rounded-full"
            style={{
              background:
                "radial-gradient(circle at 34% 30%, #FEF08A 0%, #FBBF24 44%, #F59E0B 82%, #D97706 100%)",
              boxShadow:
                "0 0 6px rgba(245, 158, 11, 0.65), inset 0 -1px 2px rgba(180, 83, 9, 0.45)",
            }}
          />
        </motion.span>

        {/* Face Noite: Lua crescente prata (#E2E8F0) com texturas + anel vítreo */}
        <motion.span
          style={{
            opacity: nightOpacity,
            visibility: nightVisibility,
            background:
              "radial-gradient(circle at 32% 28%, rgba(71, 85, 105, 0.82) 0%, rgba(20, 32, 51, 0.96) 72%, rgba(9, 15, 28, 1) 100%)",
            boxShadow:
              "0 2px 6px rgba(2, 6, 23, 0.65), inset 0 1px 1px rgba(255, 255, 255, 0.32), inset 0 -1px 2px rgba(2, 6, 23, 0.8), 0 0 0 1px rgba(148, 163, 184, 0.34)",
          }}
          className="absolute inset-0 rounded-full flex items-center justify-center"
        >
          <svg viewBox="0 0 24 24" className="w-full h-full" fill="none">
            <defs>
              <linearGradient
                id={`moon-fill-${uid}`}
                x1="6"
                y1="5"
                x2="17"
                y2="19"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="55%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#94A3B8" />
              </linearGradient>
              <mask id={`moon-mask-${uid}`}>
                <rect width="24" height="24" fill="black" />
                <circle cx="12.2" cy="12" r="6.2" fill="white" />
                <circle cx="15.3" cy="10.6" r="5.1" fill="black" />
              </mask>
            </defs>
            <circle
              cx="12"
              cy="12"
              r="9.8"
              stroke="rgba(226, 232, 240, 0.2)"
              strokeWidth="0.65"
            />
            <g mask={`url(#moon-mask-${uid})`}>
              <circle
                cx="12.2"
                cy="12"
                r="6.2"
                fill={`url(#moon-fill-${uid})`}
              />
              <circle
                cx="8.6"
                cy="11.2"
                r="0.95"
                fill="rgba(100, 116, 139, 0.34)"
              />
              <circle
                cx="9.9"
                cy="15.1"
                r="0.65"
                fill="rgba(100, 116, 139, 0.28)"
              />
              <circle
                cx="10.8"
                cy="8.2"
                r="0.55"
                fill="rgba(100, 116, 139, 0.25)"
              />
            </g>
          </svg>
        </motion.span>
      </motion.span>
    </>
  );
}

/**
 * Switch deslizável interativo Dia/Noite com vidro fosco, Halo Solar/Aurora Boreal
 * e suporte a scrubbing 1:1 no arraste (View Transitions pausada) + clique de 600ms.
 */
export function ThemeSwitch({ orientation = "horizontal", className = "" }) {
  const { tema, definir, iniciarScrub, switchOverlaySlot } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const isDark = tema === "escuro";
  const isVertical = orientation === "vertical";

  const [overlayRect, setOverlayRect] = useState(null);
  const trackRef = useRef(null);
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartDarkRef = useRef(isDark);
  const scrubSessionRef = useRef(null);
  const dragStartCoordRef = useRef(0);
  const targetPRef = useRef(0);
  const currentPRef = useRef(0);
  const dragRafRef = useRef(null);

  const knobPos = useMotionValue(isDark ? TRACK_TRAVEL : 0);
  const dayOpacity = useTransform(knobPos, [0, 1.5, TRACK_TRAVEL - 1.5, TRACK_TRAVEL], [1, 1, 0, 0]);
  const nightOpacity = useTransform(knobPos, [0, 1.5, TRACK_TRAVEL - 1.5, TRACK_TRAVEL], [0, 0, 1, 1]);
  const dayVisibility = useTransform(dayOpacity, (v) => (v <= 0.005 ? "hidden" : "visible"));
  const nightVisibility = useTransform(nightOpacity, (v) => (v <= 0.005 ? "hidden" : "visible"));
  const compassRotate = useTransform(knobPos, [0, TRACK_TRAVEL], [0, 60]);

  useEffect(() => {
    if (isDraggingRef.current) return;
    const target = isDark ? TRACK_TRAVEL : 0;
    const ctrl = animate(
      knobPos,
      target,
      prefersReducedMotion ? { duration: 0.2 } : KNOB_SPRING,
    );
    return () => ctrl.stop();
  }, [isDark, knobPos, prefersReducedMotion]);

  useEffect(
    () => () => {
      if (dragRafRef.current) cancelAnimationFrame(dragRafRef.current);
    },
    [],
  );

  const clearSwitchOverlay = useCallback(() => {
    setOverlayRect(null);
  }, []);

  const activateSwitchOverlay = useCallback(() => {
    const el = trackRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    flushSync(() =>
      setOverlayRect({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }),
    );
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
    };
  }, []);

  const getSwitchCenter = useCallback(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
    };
  }, []);

  const handleClick = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    const nextDark = !isDark;
    const center = prefersReducedMotion
      ? getSwitchCenter()
      : activateSwitchOverlay();
    definir(nextDark ? "escuro" : "claro", center, clearSwitchOverlay);
  };

  const handleKeyDown = (e) => {
    if ((e.key === "ArrowLeft" || e.key === "ArrowUp") && isDark) {
      e.preventDefault();
      const center = prefersReducedMotion
        ? getSwitchCenter()
        : activateSwitchOverlay();
      definir("claro", center, clearSwitchOverlay);
    } else if ((e.key === "ArrowRight" || e.key === "ArrowDown") && !isDark) {
      e.preventDefault();
      const center = prefersReducedMotion
        ? getSwitchCenter()
        : activateSwitchOverlay();
      definir("escuro", center, clearSwitchOverlay);
    }
  };

  const handlePointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const startDark = isDark;
    dragStartDarkRef.current = startDark;
    dragStartCoordRef.current = isVertical ? e.clientY : e.clientX;
    targetPRef.current = 0;
    currentPRef.current = 0;
    scrubSessionRef.current = null;
    didDragRef.current = false;

    const stepLerp = () => {
      if (!isDraggingRef.current) {
        dragRafRef.current = null;
        return;
      }
      const nextP =
        currentPRef.current +
        (targetPRef.current - currentPRef.current) * DRAG_LERP;
      currentPRef.current = nextP;

      const knobNorm = startDark ? 1 - nextP : nextP;
      knobPos.set(knobNorm * TRACK_TRAVEL);
      scrubSessionRef.current?.setProgress(nextP);

      dragRafRef.current = requestAnimationFrame(stepLerp);
    };

    const onPointerMove = (moveEvt) => {
      const coord = isVertical ? moveEvt.clientY : moveEvt.clientX;
      const delta = coord - dragStartCoordRef.current;

      if (!didDragRef.current && Math.abs(delta) >= 4) {
        didDragRef.current = true;
        isDraggingRef.current = true;

        if (!prefersReducedMotion) {
          const center = activateSwitchOverlay();
          if (center) {
            scrubSessionRef.current = iniciarScrub(
              startDark ? "claro" : "escuro",
              {
                x: center.x,
                y: center.y,
                width: center.width,
                height: center.height,
                onFinish: clearSwitchOverlay,
              },
            );
            if (!scrubSessionRef.current) {
              clearSwitchOverlay();
            }
          }
        }
        if (!dragRafRef.current) {
          dragRafRef.current = requestAnimationFrame(stepLerp);
        }
      }

      if (didDragRef.current) {
        const signedDelta = startDark ? -delta : delta;
        targetPRef.current = Math.max(
          0,
          Math.min(1, signedDelta / DRAG_DISTANCE),
        );
      }
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);

      isDraggingRef.current = false;
      if (dragRafRef.current) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }

      if (!didDragRef.current) return;

      const shouldCommit = currentPRef.current >= 0.5;
      const finalDark = shouldCommit ? !startDark : startDark;

      animate(
        knobPos,
        finalDark ? TRACK_TRAVEL : 0,
        prefersReducedMotion
          ? { duration: 0.2 }
          : { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
      );

      if (scrubSessionRef.current) {
        scrubSessionRef.current.complete(shouldCommit);
        scrubSessionRef.current = null;
      } else if (shouldCommit) {
        definir(
          startDark ? "claro" : "escuro",
          getSwitchCenter(),
          clearSwitchOverlay,
        );
      } else {
        clearSwitchOverlay();
      }

      window.setTimeout(() => {
        didDragRef.current = false;
      }, 80);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  const label = isDark
    ? "Alternar para o modo claro"
    : "Alternar para o modo escuro";

  return (
    <>
      <button
        ref={trackRef}
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={label}
        title={label}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        style={{ viewTransitionName: "theme-switch" }}
        className={`group relative inline-flex items-center ${
          isVertical ? "w-[28px] h-[56px]" : "w-[56px] h-[28px]"
        } rounded-full shrink-0 select-none touch-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${className}`}
      >
        {/* Área de toque expandida para polegar sem aumentar o tamanho visual do switch */}
        <span
          aria-hidden="true"
          className={`absolute ${isVertical ? "-inset-x-2 -inset-y-1" : "-inset-x-1 -inset-y-2"}`}
        />

        <SwitchVisual
          uid={uid}
          isVertical={isVertical}
          knobPos={knobPos}
          dayOpacity={dayOpacity}
          nightOpacity={nightOpacity}
          dayVisibility={dayVisibility}
          nightVisibility={nightVisibility}
          compassRotate={compassRotate}
          prefersReducedMotion={prefersReducedMotion}
          visualDark={isDark}
          interactive
        />
      </button>

      {/* Portal no Top Layer para manter o Switch vivo visível acima do cone e dos raios */}
      {overlayRect &&
        switchOverlaySlot &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none"
            style={{
              position: "fixed",
              left: overlayRect.left,
              top: overlayRect.top,
              width: overlayRect.width,
              height: overlayRect.height,
            }}
          >
            <div className="relative inline-flex items-center w-full h-full rounded-full">
              <SwitchVisual
                uid={`${uid}-portal`}
                isVertical={isVertical}
                knobPos={knobPos}
                dayOpacity={dayOpacity}
                nightOpacity={nightOpacity}
                dayVisibility={dayVisibility}
                nightVisibility={nightVisibility}
                compassRotate={compassRotate}
                prefersReducedMotion={prefersReducedMotion}
                visualDark={knobPos.get() >= TRACK_TRAVEL / 2}
              />
            </div>
          </div>,
          switchOverlaySlot,
        )}
    </>
  );
}
