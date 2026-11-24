import { useEffect, useRef } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";

const CORNER_TICKS = [11.25, 22.5, 33.75, 45, 56.25, 67.5, 78.75];
const CORNER_DOTS = [15, 35, 55, 75];

/** Ornamento náutico de quina com arcos graduados e ponteiro diagonal apontando para o centro. */
export function CornerCompassOrnament({ className = "" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 220"
      className={`pointer-events-none absolute w-28 h-28 sm:w-40 sm:h-40 lg:w-48 lg:h-48 text-slate-700 opacity-[0.11] select-none ${className}`}
      fill="none"
      stroke="currentColor"
    >
      {/* Arcos concêntricos graduados */}
      <circle cx="0" cy="0" r="54" strokeWidth="1" />
      <circle cx="0" cy="0" r="78" strokeWidth="0.9" />
      <circle cx="0" cy="0" r="108" strokeWidth="1" />
      <circle cx="0" cy="0" r="120" strokeWidth="0.85" />
      <circle cx="0" cy="0" r="150" strokeWidth="1" />

      {/* Marcações radiais no anel intermediário */}
      {CORNER_TICKS.map((deg) => (
        <line
          key={deg}
          x1="108"
          y1="0"
          x2="115"
          y2="0"
          strokeWidth="0.9"
          transform={`rotate(${deg})`}
        />
      ))}

      {/* Pontos externos sutis */}
      {CORNER_DOTS.map((deg) => (
        <circle
          key={deg}
          cx="166"
          cy="0"
          r="1.35"
          fill="currentColor"
          stroke="none"
          transform={`rotate(${deg})`}
        />
      ))}

      {/* Eixo diagonal até a borda externa */}
      <line x1="0" y1="0" x2="178" y2="178" strokeWidth="0.85" />

      {/* Ponteiro diagonal bipartido e raios de borda apontando para o centro */}
      <path d="M 0 0 L 122 122 L 26 10 Z" strokeWidth="1" fill="currentColor" fillOpacity="0.03" />
      <path d="M 0 0 L 122 122 L 10 26 Z" strokeWidth="1" />
      <path d="M 0 0 L 196 4 L 18 10 Z" strokeWidth="0.85" />
      <path d="M 0 0 L 4 196 L 10 18 Z" strokeWidth="0.85" />
    </svg>
  );
}

/**
 * Fundo vivo cinematográfico contínuo para a Tela 1 (Abertura) e Tela 2 (Bússola 3D).
 * Modo Escuro: Canvas 2D leve com ondas estilo Aurora Boreal, arcos náuticos e partículas.
 * Modo Claro: Halo Solar (22° + 46°) + Parélio (Sundogs) sincronizados com o giro da bússola.
 * Desvanece para opacidade 0 ao rolar para fora da Tela 2 e pausa o loop fora da viewport.
 */
export function HeroAuroraBackdrop({
  scrollProgress,
  compassRotation,
  compassTiltX,
  compassTiltY,
  faseHero = "bussola",
  modoDetalhe = false,
  isDesktop = true,
  introCompassRef,
  desktopCompassRef,
  mobileCompassRef,
  westCardRef,
  eastCardRef,
  prefersReducedMotion,
}) {
  const canvasRef = useRef(null);
  const lightLayerRef = useRef(null);
  const fallbackRotation = useMotionValue(0);
  const fallbackTiltX = useMotionValue(0);
  const fallbackTiltY = useMotionValue(0);
  const activeRotation = compassRotation || fallbackRotation;
  const activeTiltX = compassTiltX || fallbackTiltX;
  const activeTiltY = compassTiltY || fallbackTiltY;

  const opacity = useTransform(scrollProgress, [0, 0.55, 0.92], [1, 0.72, 0]);
  const haloRotate = useTransform(
    [activeRotation, scrollProgress],
    ([rot = 0, scr = 0]) =>
      prefersReducedMotion ? 0 : rot * 0.75 + scr * 36,
  );
  const outerHaloRotate = useTransform(
    [activeRotation, scrollProgress],
    ([rot = 0, scr = 0]) =>
      prefersReducedMotion ? 0 : -rot * 0.35 - scr * 22,
  );
  const haloShiftX = useTransform(activeTiltX, (tx = 0) =>
    prefersReducedMotion ? 0 : tx * 10,
  );
  const haloShiftY = useTransform(activeTiltY, (ty = 0) =>
    prefersReducedMotion ? 0 : ty * 6,
  );
  const sundogLeftX = useTransform(
    [activeTiltX, activeRotation],
    ([tx = 0, rot = 0]) =>
      prefersReducedMotion
        ? 0
        : tx * -10 + Math.sin((rot * Math.PI) / 180) * 8,
  );
  const sundogRightX = useTransform(
    [activeTiltX, activeRotation],
    ([tx = 0, rot = 0]) =>
      prefersReducedMotion
        ? 0
        : tx * -10 - Math.sin((rot * Math.PI) / 180) * 8,
  );
  const sundogShiftY = useTransform(
    [activeTiltY, activeRotation],
    ([ty = 0, rot = 0]) =>
      prefersReducedMotion
        ? 0
        : ty * 6 + Math.cos((rot * Math.PI) / 180) * 4,
  );
  const sundogLeftScale = useTransform(activeTiltX, (tx = 0) =>
    prefersReducedMotion ? 1 : 1 - tx * 0.08,
  );
  const sundogRightScale = useTransform(activeTiltX, (tx = 0) =>
    prefersReducedMotion ? 1 : 1 + tx * 0.08,
  );
  const sundogLeftOpacity = useTransform(activeTiltX, (tx = 0) =>
    prefersReducedMotion ? 0.92 : Math.max(0.55, Math.min(1, 0.85 - tx * 0.25)),
  );
  const sundogRightOpacity = useTransform(activeTiltX, (tx = 0) =>
    prefersReducedMotion ? 0.92 : Math.max(0.55, Math.min(1, 0.85 + tx * 0.25)),
  );

  // Rastreia a posição real da bússola ativa no DOM via CSS variables (sem re-renders React)
  useEffect(() => {
    const layer = lightLayerRef.current;
    if (!layer || typeof window === "undefined") return undefined;

    let rafSettleId = null;
    let rafEventId = null;
    let resizeObserver = null;
    let observedEl = null;

    const getTargetEl = () => {
      if (faseHero === "intro") return introCompassRef?.current || null;
      return isDesktop
        ? desktopCompassRef?.current || null
        : mobileCompassRef?.current || null;
    };

    const syncHaloGeometry = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const desktopView = isDesktop && vw >= 1024;
      const el = getTargetEl();

      if (el && el !== observedEl && typeof ResizeObserver !== "undefined") {
        if (resizeObserver) resizeObserver.disconnect();
        resizeObserver = new ResizeObserver(scheduleSync);
        resizeObserver.observe(el);
        observedEl = el;
      }

      // Desktop Intro mantém o enquadramento clássico amplo centralizado no Hero
      if (desktopView && faseHero === "intro") {
        const haloSize = Math.round(Math.min(740, Math.max(580, vw * 0.52)));
        const cx = vw * 0.5;
        const cy = vh * 0.48;
        const sundogDx = Math.min(vw * 0.4, Math.max(haloSize * 0.54, vw * 0.34));
        layer.style.setProperty("--halo-cx", `${cx}px`);
        layer.style.setProperty("--halo-cy", `${cy}px`);
        layer.style.setProperty("--halo-size", `${haloSize}px`);
        layer.style.setProperty("--sundog-left", `${cx - sundogDx}px`);
        layer.style.setProperty("--sundog-right", `${cx + sundogDx}px`);
        return;
      }

      const rect = el ? el.getBoundingClientRect() : null;
      const hasValidRect = rect && rect.width > 20 && rect.height > 20;

      const cx = hasValidRect ? rect.left + rect.width / 2 : vw * 0.5;
      const cy = hasValidRect
        ? rect.top + rect.height / 2
        : desktopView
          ? vh * 0.48
          : vh * 0.34;
      const diameter = hasValidRect
        ? Math.max(rect.width, rect.height)
        : desktopView
          ? 340
          : faseHero === "intro"
            ? 148
            : 280;

      let haloSize;
      if (desktopView) {
        haloSize = modoDetalhe
          ? Math.round(Math.min(640, Math.max(460, diameter * 1.92)))
          : 740;
      } else if (faseHero === "intro") {
        haloSize = Math.round(Math.min(vw * 0.94, diameter * 1.95));
      } else if (modoDetalhe) {
        haloSize = Math.round(Math.min(vw * 1.06, diameter * 1.72));
      } else {
        haloSize = Math.round(Math.min(vw * 1.16, diameter * 1.62));
      }

      const sundogDx = desktopView
        ? Math.min(vw * 0.42, Math.max(haloSize * 0.52, vw * 0.32))
        : faseHero === "intro"
          ? Math.min(vw * 0.44, haloSize * 0.5)
          : Math.min(vw * 0.45, haloSize * 0.44);

      let leftPos = Math.max(18, cx - sundogDx);
      let rightPos = Math.min(vw - 18, cx + sundogDx);

      // No Desktop com os cards Oeste e Leste visíveis, posiciona o Parélio depois das bordas externas dos cards
      if (desktopView && faseHero === "bussola" && !modoDetalhe) {
        const westRect = westCardRef?.current?.getBoundingClientRect();
        const eastRect = eastCardRef?.current?.getBoundingClientRect();
        if (westRect && westRect.width > 40) {
          leftPos = Math.max(22, westRect.left - 24);
        } else {
          leftPos = Math.max(22, cx - Math.min(vw * 0.47, Math.max(haloSize * 0.62, 540)));
        }
        if (eastRect && eastRect.width > 40) {
          rightPos = Math.min(vw - 22, eastRect.right + 24);
        } else {
          rightPos = Math.min(vw - 22, cx + Math.min(vw * 0.47, Math.max(haloSize * 0.62, 540)));
        }
      }

      layer.style.setProperty("--halo-cx", `${cx}px`);
      layer.style.setProperty("--halo-cy", `${cy}px`);
      layer.style.setProperty("--halo-size", `${haloSize}px`);
      layer.style.setProperty("--sundog-left", `${leftPos}px`);
      layer.style.setProperty("--sundog-right", `${rightPos}px`);
    };

    const scheduleSync = () => {
      if (rafEventId) return;
      rafEventId = window.requestAnimationFrame(() => {
        rafEventId = null;
        syncHaloGeometry();
      });
    };

    // Loop curto durante transições (giro 3D intro -> bússola e troca de modoDetalhe)
    const settleStart = performance.now();
    const runSettleLoop = (now) => {
      syncHaloGeometry();
      if (now - settleStart < 950) {
        rafSettleId = window.requestAnimationFrame(runSettleLoop);
      } else {
        rafSettleId = null;
      }
    };

    syncHaloGeometry();
    rafSettleId = window.requestAnimationFrame(runSettleLoop);

    window.addEventListener("resize", scheduleSync, { passive: true });
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("norteia:theme-sync", syncHaloGeometry);

    return () => {
      if (rafSettleId) window.cancelAnimationFrame(rafSettleId);
      if (rafEventId) window.cancelAnimationFrame(rafEventId);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("norteia:theme-sync", syncHaloGeometry);
    };
  }, [
    faseHero,
    modoDetalhe,
    isDesktop,
    introCompassRef,
    desktopCompassRef,
    mobileCompassRef,
    westCardRef,
    eastCardRef,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return undefined;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return undefined;

    let rafId = null;
    let width = 0;
    let height = 0;
    let particles = [];
    let startTime = performance.now();
    let lastTime = startTime;
    let isDark = document.documentElement.classList.contains("dark");

    const buildParticles = (w, h) => {
      const count = w < 768 ? 16 : 28;
      return Array.from({ length: count }, (_, idx) => {
        // Distribuição determinística inicial suavizada para evitar saltos visuais no resize
        const seedA = Math.sin(idx * 12.9898) * 43758.5453;
        const seedB = Math.sin(idx * 78.233) * 43758.5453;
        const rx = seedA - Math.floor(seedA);
        const ry = seedB - Math.floor(seedB);
        const tone = idx % 3 === 0 ? "pos" : idx % 3 === 1 ? "teal" : "accent";
        return {
          x: rx * w,
          y: ry * h,
          vx: ((idx % 5) - 2) * 0.06 + (idx % 2 === 0 ? 0.04 : -0.04),
          vy: -0.08 - (idx % 4) * 0.035,
          r: 1 + (idx % 3) * 0.6,
          alpha: 0.22 + (idx % 4) * 0.08,
          phase: idx * 0.85,
          tone,
        };
      });
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = buildParticles(width, height);
    };

    const drawAuroraOrb = (cx, cy, radius, stops) => {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      for (const [offset, color] of stops) {
        grad.addColorStop(offset, color);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawFrame = (now, dtSec) => {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);
      if (!isDark) return;

      const t = prefersReducedMotion ? 0 : (now - startTime) * 0.00055;

      // Camada 1: Véus suaves estilo Aurora Boreal (azul-petróleo, farol e verde-esmeralda)
      const orb1X = width * (0.26 + Math.sin(t * 0.95) * 0.12);
      const orb1Y = height * (0.24 + Math.cos(t * 0.75) * 0.08);
      drawAuroraOrb(
        orb1X,
        orb1Y,
        Math.max(width, height) * 0.44,
        isDark
          ? [
              [0, "rgba(14, 116, 144, 0.20)"],
              [0.45, "rgba(29, 78, 137, 0.11)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(29, 78, 137, 0.09)"],
              [0.5, "rgba(14, 116, 144, 0.04)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      );

      const orb2X = width * (0.74 + Math.cos(t * 0.85) * 0.12);
      const orb2Y = height * (0.34 + Math.sin(t * 0.7) * 0.1);
      drawAuroraOrb(
        orb2X,
        orb2Y,
        Math.max(width, height) * 0.4,
        isDark
          ? [
              [0, "rgba(61, 190, 139, 0.15)"],
              [0.45, "rgba(15, 118, 110, 0.08)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(27, 127, 92, 0.075)"],
              [0.5, "rgba(27, 127, 92, 0.025)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      );

      const orb3X = width * (0.5 + Math.sin(t * 0.65 + 1.4) * 0.14);
      const orb3Y = height * (0.78 + Math.cos(t * 0.65) * 0.08);
      drawAuroraOrb(
        orb3X,
        orb3Y,
        Math.max(width, height) * 0.42,
        isDark
          ? [
              [0, "rgba(111, 168, 232, 0.13)"],
              [0.5, "rgba(20, 83, 128, 0.07)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(29, 78, 137, 0.06)"],
              [0.55, "rgba(29, 78, 137, 0.02)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      );

      // Camada 2: Cortinas ondulantes de Aurora Boreal com respiração orgânica
      const drawAuroraWave = ({
        yFrac,
        ampA,
        ampB,
        speed,
        bandHeight,
        phaseOffset,
        stops,
      }) => {
        ctx.save();
        ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
        if ("filter" in ctx) {
          ctx.filter = "blur(24px)";
        }
        const baseY = height * yFrac;
        const topPoints = [];
        const bottomPoints = [];
        for (let x = -64; x <= width + 64; x += 48) {
          const wave =
            Math.sin(x * 0.0036 + t * speed + phaseOffset) * ampA +
            Math.cos(x * 0.0021 - t * (speed * 0.65)) * ampB +
            Math.sin(x * 0.0075 + t * (speed * 1.35)) * 12;
          const swell =
            0.65 + 0.35 * Math.sin(x * 0.0045 - t * 1.4 + phaseOffset);
          const halfH = bandHeight * 0.5 * swell;
          const cy = baseY + wave;
          topPoints.push([x, cy - halfH]);
          bottomPoints.push([x, cy + halfH]);
        }

        ctx.beginPath();
        ctx.moveTo(topPoints[0][0], topPoints[0][1]);
        for (let i = 1; i < topPoints.length; i += 1) {
          const [px, py] = topPoints[i - 1];
          const [cx, cy] = topPoints[i];
          ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
        }
        for (let i = bottomPoints.length - 1; i >= 1; i -= 1) {
          const [px, py] = bottomPoints[i];
          const [cx, cy] = bottomPoints[i - 1];
          ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
        }
        ctx.closePath();

        const grad = ctx.createLinearGradient(
          0,
          baseY - bandHeight * 0.75,
          0,
          baseY + bandHeight * 0.75,
        );
        for (const [offset, color] of stops) {
          grad.addColorStop(offset, color);
        }
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      };

      drawAuroraWave({
        yFrac: 0.31,
        ampA: 48,
        ampB: 26,
        speed: 1.85,
        phaseOffset: 0,
        bandHeight: Math.max(190, height * 0.28),
        stops: isDark
          ? [
              [0, "rgba(20, 184, 166, 0)"],
              [0.32, "rgba(20, 184, 166, 0.09)"],
              [0.52, "rgba(61, 190, 139, 0.13)"],
              [0.75, "rgba(111, 168, 232, 0.065)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(29, 78, 137, 0)"],
              [0.35, "rgba(29, 78, 137, 0.042)"],
              [0.55, "rgba(27, 127, 92, 0.055)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      });

      drawAuroraWave({
        yFrac: 0.42,
        ampA: 40,
        ampB: 22,
        speed: -1.45,
        phaseOffset: 2.1,
        bandHeight: Math.max(165, height * 0.24),
        stops: isDark
          ? [
              [0, "rgba(111, 168, 232, 0)"],
              [0.42, "rgba(14, 116, 144, 0.10)"],
              [0.65, "rgba(61, 190, 139, 0.075)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(27, 127, 92, 0)"],
              [0.5, "rgba(27, 127, 92, 0.04)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      });

      drawAuroraWave({
        yFrac: 0.23,
        ampA: 34,
        ampB: 18,
        speed: 1.2,
        phaseOffset: 4.2,
        bandHeight: Math.max(140, height * 0.19),
        stops: isDark
          ? [
              [0, "rgba(61, 190, 139, 0)"],
              [0.5, "rgba(111, 168, 232, 0.085)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(29, 78, 137, 0)"],
              [0.5, "rgba(29, 78, 137, 0.032)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      });

      // Colunas verticais suaves de cortina boreal deslizando ao longo das ondas
      const curtainCount = width < 768 ? 3 : 5;
      for (let i = 0; i < curtainCount; i += 1) {
        const frac = (i + 0.5) / curtainCount;
        const cxCurtain = width * (frac + Math.sin(t * 0.8 + i * 1.7) * 0.09);
        const cyCurtain = height * (0.28 + Math.cos(t * 0.7 + i * 1.3) * 0.07);
        const radius = Math.max(140, height * 0.24);
        ctx.save();
        ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
        ctx.translate(cxCurtain, cyCurtain);
        ctx.scale(0.45, 1.35);
        const pulse = 0.7 + 0.3 * Math.sin(t * 1.9 + i * 2.1);
        const cAlpha = (isDark ? 0.085 : 0.035) * pulse;
        const cGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        if (i % 2 === 0) {
          cGrad.addColorStop(0, `rgba(61, 190, 139, ${cAlpha})`);
          cGrad.addColorStop(0.55, `rgba(20, 184, 166, ${cAlpha * 0.45})`);
        } else {
          cGrad.addColorStop(0, `rgba(111, 168, 232, ${cAlpha})`);
          cGrad.addColorStop(0.55, `rgba(14, 116, 144, ${cAlpha * 0.45})`);
        }
        cGrad.addColorStop(1, "rgba(14, 23, 38, 0)");
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Camada 3: Arcos náuticos e retículo sutil de coordenadas
      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseRadius = Math.min(width, height) * 0.44;
      ctx.save();
      ctx.strokeStyle = isDark
        ? "rgba(169, 190, 220, 0.055)"
        : "rgba(31, 45, 61, 0.045)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius, t * 0.4, t * 0.4 + Math.PI * 1.45);
      ctx.stroke();

      ctx.strokeStyle = isDark
        ? "rgba(61, 190, 139, 0.06)"
        : "rgba(27, 127, 92, 0.045)";
      ctx.setLineDash([2, 10]);
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 0.72, -t * 0.35, -t * 0.35 + Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();

      // Camada 4: Partículas sutis flutuantes
      for (const p of particles) {
        if (!prefersReducedMotion && dtSec > 0) {
          const step = dtSec * 60;
          p.x += (p.vx + Math.sin(t * 3 + p.phase) * 0.05) * step;
          p.y += p.vy * step;
          if (p.y < -12) p.y = height + 12;
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }
        const twinkle = prefersReducedMotion
          ? p.alpha
          : p.alpha * (0.65 + 0.35 * Math.sin(t * 5 + p.phase));

        let colorCore;
        if (isDark) {
          colorCore =
            p.tone === "pos"
              ? `rgba(61, 190, 139, ${twinkle})`
              : p.tone === "teal"
                ? `rgba(94, 234, 212, ${twinkle * 0.8})`
                : `rgba(141, 187, 240, ${twinkle})`;
        } else {
          colorCore =
            p.tone === "pos"
              ? `rgba(27, 127, 92, ${twinkle * 0.55})`
              : `rgba(29, 78, 137, ${twinkle * 0.55})`;
        }

        ctx.fillStyle = colorCore;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now) => {
      const dtSec = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      drawFrame(now, dtSec);
      if (
        isDark &&
        !prefersReducedMotion &&
        !document.hidden &&
        scrollProgress.get() < 0.92
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (!isDark) {
        stopLoop();
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (prefersReducedMotion) {
        drawFrame(performance.now(), 0);
        return;
      }
      if (rafId === null && !document.hidden && scrollProgress.get() < 0.92) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    resize();
    startLoop();

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const onResize = () => {
      resize();
      if (!isDark) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (prefersReducedMotion || scrollProgress.get() >= 0.92) {
        drawFrame(performance.now(), 0);
      }
    };

    const unsubScroll = scrollProgress.on("change", (v) => {
      if (!isDark || v >= 0.92) stopLoop();
      else startLoop();
    });

    const syncCanvasTheme = () => {
      isDark = document.documentElement.classList.contains("dark");
      if (isDark) {
        if (!width || !height) resize();
        drawFrame(performance.now(), 0);
        startLoop();
      } else {
        stopLoop();
        ctx.clearRect(0, 0, width, height);
      }
    };

    const themeObserver = new MutationObserver(syncCanvasTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    window.addEventListener("norteia:theme-sync", syncCanvasTheme);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      stopLoop();
      unsubScroll();
      themeObserver.disconnect();
      window.removeEventListener("norteia:theme-sync", syncCanvasTheme);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
    };
  }, [scrollProgress, prefersReducedMotion]);

  return (
    <motion.div
      aria-hidden="true"
      style={{ opacity }}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Modo Escuro: Aurora Boreal original preservada em Canvas 2D */}
      <canvas ref={canvasRef} className="hidden dark:block w-full h-full" />

      {/* Modo Claro: Halo Solar concêntrico + arcos de Parélio sincronizados com a bússola */}
      <div
        ref={lightLayerRef}
        className="block dark:hidden absolute inset-0 overflow-hidden select-none"
      >
        {(() => {
          const isIntro = faseHero === "intro";
          const sundogSizeClass = isIntro
            ? "w-14 h-32 sm:w-20 sm:h-40 lg:w-36 lg:h-80"
            : "w-16 h-36 sm:w-24 sm:h-52 lg:w-36 lg:h-80";

          return (
            <>
        {/* Base celeste clara e centro branco luminoso preservando leitura WCAG AA+ */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 84% 72% at 50% 42%, rgba(255, 255, 255, 0.90) 0%, rgba(245, 249, 253, 0.72) 50%, rgba(237, 244, 251, 0.56) 100%)",
          }}
        />

        {/* Ornamentos de bússola náutica nas 4 quinas do Hero */}
        <CornerCompassOrnament className="top-0 left-0" />
        <CornerCompassOrnament className="top-0 right-0 -scale-x-100" />
        <CornerCompassOrnament className="bottom-0 left-0 -scale-y-100" />
        <CornerCompassOrnament className="bottom-0 right-0 -scale-x-100 -scale-y-100" />

        {/* Grande Halo Solar concêntrico ancorado no centro exato da bússola ativa */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: "var(--halo-cx, 50%)",
            top: "var(--halo-cy, 48%)",
            width: "var(--halo-size, 740px)",
            height: "var(--halo-size, 740px)",
          }}
        >
          <motion.div
            style={{ x: haloShiftX, y: haloShiftY }}
            className="relative w-full h-full will-change-transform"
          >
          {/* Faixa interna azul-celeste (#BAE6FD/#E0F2FE) -> borda externa dourado-champanhe (#FDE68A/#FCD34D) */}
          <div
            className="absolute inset-0 rounded-full blur-[3px]"
            style={{
              background:
                "radial-gradient(circle, rgba(255, 255, 255, 0) 48%, rgba(186, 230, 253, 0.36) 56%, rgba(147, 197, 253, 0.34) 61%, rgba(255, 255, 255, 0.72) 64.5%, rgba(253, 230, 138, 0.56) 67.5%, rgba(252, 211, 77, 0.34) 70.5%, transparent 76%)",
            }}
          />

          {/* Brilho cônico prismático rotacionado diretamente pelo giro da bússola */}
          <motion.div
            style={{
              rotate: haloRotate,
              background:
                "conic-gradient(from 0deg, rgba(253, 230, 138, 0.55) 0deg, rgba(255, 255, 255, 0.65) 50deg, rgba(186, 230, 253, 0.42) 120deg, rgba(253, 230, 138, 0.45) 185deg, rgba(255, 255, 255, 0.60) 245deg, rgba(186, 230, 253, 0.48) 310deg, rgba(253, 230, 138, 0.55) 360deg)",
              maskImage:
                "radial-gradient(circle, transparent 53%, rgba(0,0,0,0.55) 58%, black 65%, rgba(0,0,0,0.55) 70%, transparent 74%)",
              WebkitMaskImage:
                "radial-gradient(circle, transparent 53%, rgba(0,0,0,0.55) 58%, black 65%, rgba(0,0,0,0.55) 70%, transparent 74%)",
            }}
            className="absolute inset-0 rounded-full blur-[2px] opacity-85 will-change-transform"
          />

          {/* 5 Anéis ópticos concêntricos nítidos em SVG (azul-celeste interno + dourado-solar externo) */}
          <motion.svg
            viewBox="0 0 740 740"
            style={{ rotate: outerHaloRotate }}
            className="absolute inset-0 w-full h-full will-change-transform"
            fill="none"
          >
            <defs>
              <linearGradient
                id="norteia-halo-sky"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="rgba(147, 197, 253, 0.36)" />
                <stop offset="50%" stopColor="rgba(186, 230, 253, 0.44)" />
                <stop offset="100%" stopColor="rgba(147, 197, 253, 0.30)" />
              </linearGradient>
              <linearGradient
                id="norteia-halo-champagne"
                x1="100%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="rgba(252, 211, 77, 0.42)" />
                <stop offset="50%" stopColor="rgba(253, 230, 138, 0.52)" />
                <stop offset="100%" stopColor="rgba(245, 158, 11, 0.34)" />
              </linearGradient>
            </defs>

            {/* 3 anéis internos em azul-celeste suave */}
            <circle
              cx="370"
              cy="370"
              r="214"
              stroke="url(#norteia-halo-sky)"
              strokeWidth="1.15"
            />
            <circle
              cx="370"
              cy="370"
              r="224"
              stroke="url(#norteia-halo-sky)"
              strokeWidth="1.25"
            />
            <circle
              cx="370"
              cy="370"
              r="235"
              stroke="url(#norteia-halo-sky)"
              strokeWidth="1.1"
            />

            {/* 2 anéis externos em dourado-champanhe solar */}
            <circle
              cx="370"
              cy="370"
              r="248"
              stroke="url(#norteia-halo-champagne)"
              strokeWidth="1.35"
            />
            <circle
              cx="370"
              cy="370"
              r="258"
              stroke="url(#norteia-halo-champagne)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
          </motion.svg>
          </motion.div>
        </div>

        {/* Feixe parélico horizontal ultrafino ligando os arcos laterais ao halo */}
        <div
          className="absolute inset-x-0 -translate-y-1/2 h-[2px] opacity-60 pointer-events-none"
          style={{
            top: "var(--halo-cy, 48%)",
            background:
              "linear-gradient(90deg, transparent 0%, rgba(186, 230, 253, 0.55) 6%, rgba(253, 230, 138, 0.45) 18%, transparent 34%, transparent 66%, rgba(253, 230, 138, 0.45) 82%, rgba(186, 230, 253, 0.55) 94%, transparent 100%)",
          }}
        />

        {/* Parélio Esquerdo (Arco crescente vertical à esquerda do halo) */}
        <div
          className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none ${sundogSizeClass}`}
          style={{
            left: "var(--sundog-left, 10%)",
            top: "var(--halo-cy, 48%)",
          }}
        >
          <motion.div
            style={{
              x: sundogLeftX,
              y: sundogShiftY,
              scale: sundogLeftScale,
              opacity: sundogLeftOpacity,
            }}
            className="w-full h-full will-change-transform"
          >
          <svg viewBox="0 0 140 320" className="w-full h-full overflow-visible" fill="none">
            <defs>
              <radialGradient id="norteia-sundog-left-glow" cx="56%" cy="50%" r="52%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.92)" />
                <stop offset="32%" stopColor="rgba(253, 230, 138, 0.55)" />
                <stop offset="68%" stopColor="rgba(186, 230, 253, 0.34)" />
                <stop offset="100%" stopColor="rgba(186, 230, 253, 0)" />
              </radialGradient>
              <linearGradient id="norteia-sundog-left-arc" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(253, 230, 138, 0)" />
                <stop offset="28%" stopColor="rgba(252, 211, 77, 0.52)" />
                <stop offset="50%" stopColor="rgba(255, 255, 255, 0.96)" />
                <stop offset="72%" stopColor="rgba(252, 211, 77, 0.52)" />
                <stop offset="100%" stopColor="rgba(253, 230, 138, 0)" />
              </linearGradient>
              <linearGradient id="norteia-sundog-cyan-arc" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(186, 230, 253, 0)" />
                <stop offset="50%" stopColor="rgba(186, 230, 253, 0.65)" />
                <stop offset="100%" stopColor="rgba(186, 230, 253, 0)" />
              </linearGradient>
            </defs>
            <ellipse cx="78" cy="160" rx="56" ry="118" fill="url(#norteia-sundog-left-glow)" style={{ filter: "blur(8px)" }} />
            <path
              d="M 102 36 Q 48 160 102 284"
              stroke="url(#norteia-sundog-cyan-arc)"
              strokeWidth="12"
              strokeLinecap="round"
              style={{ filter: "blur(5px)" }}
            />
            <path
              d="M 108 42 Q 56 160 108 278"
              stroke="url(#norteia-sundog-left-arc)"
              strokeWidth="4.5"
              strokeLinecap="round"
              style={{ filter: "blur(1.5px)" }}
            />
          </svg>
          </motion.div>
        </div>

        {/* Parélio Direito (Arco crescente vertical à direita do halo) */}
        <div
          className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none ${sundogSizeClass}`}
          style={{
            left: "var(--sundog-right, 90%)",
            top: "var(--halo-cy, 48%)",
          }}
        >
          <motion.div
            style={{
              x: sundogRightX,
              y: sundogShiftY,
              scale: sundogRightScale,
              opacity: sundogRightOpacity,
            }}
            className="w-full h-full will-change-transform"
          >
          <svg viewBox="0 0 140 320" className="w-full h-full overflow-visible" fill="none">
            <defs>
              <radialGradient id="norteia-sundog-right-glow" cx="44%" cy="50%" r="52%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.92)" />
                <stop offset="32%" stopColor="rgba(253, 230, 138, 0.55)" />
                <stop offset="68%" stopColor="rgba(186, 230, 253, 0.34)" />
                <stop offset="100%" stopColor="rgba(186, 230, 253, 0)" />
              </radialGradient>
              <linearGradient id="norteia-sundog-right-arc" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(253, 230, 138, 0)" />
                <stop offset="28%" stopColor="rgba(252, 211, 77, 0.52)" />
                <stop offset="50%" stopColor="rgba(255, 255, 255, 0.96)" />
                <stop offset="72%" stopColor="rgba(252, 211, 77, 0.52)" />
                <stop offset="100%" stopColor="rgba(253, 230, 138, 0)" />
              </linearGradient>
              <linearGradient id="norteia-sundog-right-cyan" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(186, 230, 253, 0)" />
                <stop offset="50%" stopColor="rgba(186, 230, 253, 0.65)" />
                <stop offset="100%" stopColor="rgba(186, 230, 253, 0)" />
              </linearGradient>
            </defs>
            <ellipse cx="62" cy="160" rx="56" ry="118" fill="url(#norteia-sundog-right-glow)" style={{ filter: "blur(8px)" }} />
            <path
              d="M 38 36 Q 92 160 38 284"
              stroke="url(#norteia-sundog-right-cyan)"
              strokeWidth="12"
              strokeLinecap="round"
              style={{ filter: "blur(5px)" }}
            />
            <path
              d="M 32 42 Q 84 160 32 278"
              stroke="url(#norteia-sundog-right-arc)"
              strokeWidth="4.5"
              strokeLinecap="round"
              style={{ filter: "blur(1.5px)" }}
            />
          </svg>
          </motion.div>
        </div>
            </>
          );
        })()}
      </div>
    </motion.div>
  );
}
