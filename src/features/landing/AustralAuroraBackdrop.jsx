import { useEffect, useRef } from "react";
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  CornerCompassOrnament,
  DarkOrbitalCornerOrnament,
} from "./HeroAuroraBackdrop";

/**
 * Fundo vivo cinematográfico para a metade inferior da landing page
 * (a partir do meio do Simulador até o rodapé), preservando o meio da página limpo.
 * Modo Escuro: Canvas 2D com Aurora Austral original.
 * Modo Claro: Nuvens Iridescentes peroladas em paralaxe ligada à bússola e ao scroll.
 */
export function AustralAuroraBackdrop({
  targetRef,
  compassRotation,
  prefersReducedMotion,
}) {
  const canvasRef = useRef(null);
  const fallbackRotation = useMotionValue(0);
  const activeRotation = compassRotation || fallbackRotation;

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["35% 95%", "95% 25%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.3,
  });

  const opacity = useTransform(smoothProgress, [0, 0.35, 1], [0, 0.48, 1]);

  const cloudBand1X = useTransform(
    [activeRotation, smoothProgress],
    ([rot = 0, scr = 0]) =>
      prefersReducedMotion
        ? 0
        : Math.sin((rot * Math.PI) / 180) * 28 + (scr - 0.5) * 48,
  );
  const cloudBand1Y = useTransform(
    smoothProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [20, -14],
  );
  const cloudBand2X = useTransform(
    [activeRotation, smoothProgress],
    ([rot = 0, scr = 0]) =>
      prefersReducedMotion
        ? 0
        : -Math.cos((rot * Math.PI) / 180) * 24 - (scr - 0.5) * 38,
  );
  const cloudBand2Y = useTransform(
    smoothProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [14, -18],
  );
  const cloudBand3X = useTransform(
    [activeRotation, smoothProgress],
    ([rot = 0, scr = 0]) =>
      prefersReducedMotion
        ? 0
        : Math.sin((rot * Math.PI) / 180 + 1.2) * 18 + (scr - 0.5) * 28,
  );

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
      const count = w < 768 ? 16 : 26;
      return Array.from({ length: count }, (_, idx) => {
        const seedA = Math.sin(idx * 23.1407) * 43758.5453;
        const seedB = Math.sin(idx * 91.7321) * 43758.5453;
        const rx = seedA - Math.floor(seedA);
        const ry = seedB - Math.floor(seedB);
        const tone =
          idx % 3 === 0 ? "violet" : idx % 3 === 1 ? "pos" : "accent";
        return {
          x: rx * w,
          y: h * (0.42 + ry * 0.58),
          vx: ((idx % 5) - 2) * 0.055 + (idx % 2 === 0 ? 0.035 : -0.035),
          vy: -0.07 - (idx % 4) * 0.03,
          r: 1 + (idx % 3) * 0.55,
          alpha: 0.2 + (idx % 4) * 0.07,
          phase: idx * 0.95,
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

    const drawOrb = (cx, cy, radius, stops) => {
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

      const t = prefersReducedMotion ? 0 : (now - startTime) * 0.00052;

      // Camada 1: Véus radiais da Aurora Austral (índigo, violeta suave e ciano/esmeralda)
      const orb1X = width * (0.24 + Math.cos(t * 0.85) * 0.11);
      const orb1Y = height * (0.76 + Math.sin(t * 0.65) * 0.07);
      drawOrb(
        orb1X,
        orb1Y,
        Math.max(width, height) * 0.44,
        isDark
          ? [
              [0, "rgba(139, 92, 246, 0.18)"],
              [0.45, "rgba(99, 102, 241, 0.10)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(99, 102, 241, 0.085)"],
              [0.5, "rgba(29, 78, 137, 0.035)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      );

      const orb2X = width * (0.76 + Math.sin(t * 0.8) * 0.11);
      const orb2Y = height * (0.68 + Math.cos(t * 0.7) * 0.08);
      drawOrb(
        orb2X,
        orb2Y,
        Math.max(width, height) * 0.4,
        isDark
          ? [
              [0, "rgba(45, 212, 191, 0.13)"],
              [0.45, "rgba(27, 127, 92, 0.08)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(27, 127, 92, 0.065)"],
              [0.5, "rgba(29, 78, 137, 0.025)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      );

      const orb3X = width * (0.52 + Math.sin(t * 0.6 + 1.8) * 0.14);
      const orb3Y = height * (0.86 + Math.cos(t * 0.55) * 0.05);
      drawOrb(
        orb3X,
        orb3Y,
        Math.max(width, height) * 0.4,
        isDark
          ? [
              [0, "rgba(244, 114, 182, 0.11)"],
              [0.45, "rgba(168, 85, 247, 0.07)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(168, 85, 247, 0.055)"],
              [0.55, "rgba(29, 78, 137, 0.02)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      );

      // Camada 2: Cortinas ondulantes austrais concentradas na metade inferior
      const drawAustralWave = ({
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
            Math.sin(x * 0.0072 + t * (speed * 1.3)) * 12;
          const swell =
            0.65 + 0.35 * Math.sin(x * 0.0044 - t * 1.35 + phaseOffset);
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

      drawAustralWave({
        yFrac: 0.74,
        ampA: 46,
        ampB: 24,
        speed: 1.75,
        phaseOffset: 0.4,
        bandHeight: Math.max(185, height * 0.27),
        stops: isDark
          ? [
              [0, "rgba(139, 92, 246, 0)"],
              [0.32, "rgba(168, 85, 247, 0.09)"],
              [0.52, "rgba(111, 168, 232, 0.12)"],
              [0.75, "rgba(61, 190, 139, 0.07)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(99, 102, 241, 0)"],
              [0.35, "rgba(99, 102, 241, 0.038)"],
              [0.55, "rgba(29, 78, 137, 0.048)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      });

      drawAustralWave({
        yFrac: 0.84,
        ampA: 38,
        ampB: 20,
        speed: -1.4,
        phaseOffset: 2.5,
        bandHeight: Math.max(165, height * 0.23),
        stops: isDark
          ? [
              [0, "rgba(244, 114, 182, 0)"],
              [0.42, "rgba(244, 114, 182, 0.08)"],
              [0.65, "rgba(139, 92, 246, 0.085)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(168, 85, 247, 0)"],
              [0.5, "rgba(168, 85, 247, 0.034)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      });

      drawAustralWave({
        yFrac: 0.62,
        ampA: 32,
        ampB: 16,
        speed: 1.15,
        phaseOffset: 4.1,
        bandHeight: Math.max(135, height * 0.18),
        stops: isDark
          ? [
              [0, "rgba(45, 212, 191, 0)"],
              [0.5, "rgba(61, 190, 139, 0.08)"],
              [1, "rgba(14, 23, 38, 0)"],
            ]
          : [
              [0, "rgba(27, 127, 92, 0)"],
              [0.5, "rgba(27, 127, 92, 0.028)"],
              [1, "rgba(243, 245, 248, 0)"],
            ],
      });

      // Colunas verticais suaves deslizando no horizonte sul
      const curtainCount = width < 768 ? 3 : 5;
      for (let i = 0; i < curtainCount; i += 1) {
        const frac = (i + 0.5) / curtainCount;
        const cxCurtain = width * (frac + Math.sin(t * 0.78 + i * 1.9) * 0.09);
        const cyCurtain = height * (0.76 + Math.cos(t * 0.68 + i * 1.4) * 0.07);
        const radius = Math.max(135, height * 0.23);
        ctx.save();
        ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
        ctx.translate(cxCurtain, cyCurtain);
        ctx.scale(0.45, 1.35);
        const pulse = 0.7 + 0.3 * Math.sin(t * 1.85 + i * 2.2);
        const cAlpha = (isDark ? 0.085 : 0.034) * pulse;
        const cGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        if (i % 3 === 0) {
          cGrad.addColorStop(0, `rgba(192, 132, 252, ${cAlpha})`);
          cGrad.addColorStop(0.55, `rgba(111, 168, 232, ${cAlpha * 0.45})`);
        } else if (i % 3 === 1) {
          cGrad.addColorStop(0, `rgba(61, 190, 139, ${cAlpha})`);
          cGrad.addColorStop(0.55, `rgba(45, 212, 191, ${cAlpha * 0.45})`);
        } else {
          cGrad.addColorStop(0, `rgba(244, 114, 182, ${cAlpha * 0.9})`);
          cGrad.addColorStop(0.55, `rgba(139, 92, 246, ${cAlpha * 0.45})`);
        }
        cGrad.addColorStop(1, "rgba(14, 23, 38, 0)");
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Camada 3: Partículas sutis flutuando no hemisfério sul
      for (const p of particles) {
        if (!prefersReducedMotion && dtSec > 0) {
          const step = dtSec * 60;
          p.x += (p.vx + Math.sin(t * 2.8 + p.phase) * 0.05) * step;
          p.y += p.vy * step;
          if (p.y < height * 0.32) p.y = height + 10;
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }
        const twinkle = prefersReducedMotion
          ? p.alpha
          : p.alpha * (0.65 + 0.35 * Math.sin(t * 4.8 + p.phase));

        let colorCore;
        if (isDark) {
          colorCore =
            p.tone === "violet"
              ? `rgba(192, 132, 252, ${twinkle})`
              : p.tone === "pos"
                ? `rgba(61, 190, 139, ${twinkle * 0.9})`
                : `rgba(141, 187, 240, ${twinkle})`;
        } else {
          colorCore =
            p.tone === "violet"
              ? `rgba(126, 34, 206, ${twinkle * 0.45})`
              : `rgba(29, 78, 137, ${twinkle * 0.5})`;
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
        smoothProgress.get() > 0.01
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
      if (rafId === null && !document.hidden && smoothProgress.get() > 0.01) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    resize();
    if (isDark && (prefersReducedMotion || smoothProgress.get() > 0.01)) {
      startLoop();
    }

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
      if (prefersReducedMotion || smoothProgress.get() > 0.01) {
        drawFrame(performance.now(), 0);
      }
    };

    const unsubScroll = smoothProgress.on("change", (v) => {
      if (!isDark || v <= 0.01) stopLoop();
      else startLoop();
    });

    const syncCanvasTheme = () => {
      isDark = document.documentElement.classList.contains("dark");
      if (isDark) {
        if (prefersReducedMotion || smoothProgress.get() > 0.01) {
          if (!width || !height) resize();
          drawFrame(performance.now(), 0);
          startLoop();
        }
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
  }, [smoothProgress, prefersReducedMotion]);

  return (
    <motion.div
      aria-hidden="true"
      style={{
        opacity,
        maskImage:
          "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, black 48%, black 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, black 48%, black 100%)",
      }}
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {/* Modo Escuro: Aurora Austral original preservada em Canvas 2D */}
      <canvas ref={canvasRef} className="hidden dark:block w-full h-full" />

      {/* Modo Escuro: Decorações orbitais sutis nas quinas inferiores do rodapé */}
      <div className="hidden dark:block absolute inset-0 overflow-hidden select-none">
        <DarkOrbitalCornerOrnament className="bottom-0 left-0 -scale-y-100" />
        <DarkOrbitalCornerOrnament className="bottom-0 right-0 -scale-x-100 -scale-y-100" />
      </div>

      {/* Modo Claro: Nuvens Iridescentes vibrantes com ondulação suave contínua + quinas náuticas */}
      <div className="block dark:hidden absolute inset-0 overflow-hidden select-none">
        {/* Ornamentos de quina nas bordas inferiores do rodapé */}
        <CornerCompassOrnament className="bottom-0 left-0 -scale-y-100" />
        <CornerCompassOrnament className="bottom-0 right-0 -scale-x-100 -scale-y-100" />

        {/* Fita principal ciano-turquesa & celeste subindo do canto inferior esquerdo ao meio direito */}
        <motion.div
          style={{ x: cloudBand1X, y: cloudBand1Y }}
          className="absolute inset-x-[-8%] bottom-[-6%] w-[116%] h-[62vh] sm:h-[68vh] will-change-transform"
        >
          <motion.svg
            viewBox="0 0 1440 620"
            preserveAspectRatio="none"
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    y: [0, -10, 0, 8, 0],
                    scaleY: [1, 1.035, 0.985, 1.02, 1],
                    x: [0, 10, 0, -10, 0],
                  }
            }
            transition={{
              duration: 15,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="w-full h-full blur-[20px] will-change-transform"
            fill="none"
          >
            <defs>
              <linearGradient
                id="norteia-cloud-cyan"
                x1="0%"
                y1="90%"
                x2="100%"
                y2="15%"
              >
                <stop offset="0%" stopColor="rgba(45, 212, 191, 0.44)" />
                <stop offset="30%" stopColor="rgba(56, 189, 248, 0.56)" />
                <stop offset="62%" stopColor="rgba(125, 211, 252, 0.52)" />
                <stop offset="100%" stopColor="rgba(192, 132, 252, 0.34)" />
              </linearGradient>
              <linearGradient
                id="norteia-cloud-peach"
                x1="5%"
                y1="95%"
                x2="95%"
                y2="10%"
              >
                <stop offset="0%" stopColor="rgba(251, 146, 60, 0.34)" />
                <stop offset="38%" stopColor="rgba(250, 204, 21, 0.42)" />
                <stop offset="72%" stopColor="rgba(244, 114, 182, 0.46)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0.25)" />
              </linearGradient>
            </defs>

            <path
              d="M-80 560 C 210 470, 440 310, 760 320 C 1060 330, 1260 155, 1520 85 L 1520 620 L -80 620 Z"
              fill="url(#norteia-cloud-cyan)"
            />
            <path
              d="M-40 600 C 250 510, 520 420, 840 395 C 1120 375, 1310 250, 1520 185 L 1520 620 L -40 620 Z"
              fill="url(#norteia-cloud-peach)"
            />
          </motion.svg>
        </motion.div>

        {/* Camada 2: Fita rosa-quartzo e lavanda perolada entrelaçada com ondulação defasada */}
        <motion.div
          style={{ x: cloudBand2X, y: cloudBand2Y }}
          className="absolute inset-x-[-8%] bottom-[-4%] w-[116%] h-[58vh] sm:h-[64vh] will-change-transform"
        >
          <motion.svg
            viewBox="0 0 1440 620"
            preserveAspectRatio="none"
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    y: [0, 9, 0, -11, 0],
                    scaleY: [1, 0.98, 1.04, 0.99, 1],
                    x: [0, -12, 0, 10, 0],
                  }
            }
            transition={{
              duration: 18,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="w-full h-full blur-[18px] will-change-transform"
            fill="none"
          >
            <defs>
              <linearGradient
                id="norteia-cloud-rose"
                x1="0%"
                y1="80%"
                x2="100%"
                y2="20%"
              >
                <stop offset="0%" stopColor="rgba(244, 114, 182, 0.48)" />
                <stop offset="36%" stopColor="rgba(192, 132, 252, 0.46)" />
                <stop offset="68%" stopColor="rgba(232, 121, 249, 0.42)" />
                <stop offset="100%" stopColor="rgba(56, 189, 248, 0.36)" />
              </linearGradient>
              <linearGradient
                id="norteia-cloud-silk-white"
                x1="0%"
                y1="100%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.15)" />
                <stop offset="45%" stopColor="rgba(255, 255, 255, 0.78)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0.25)" />
              </linearGradient>
            </defs>

            <path
              d="M-60 440 C 180 390, 420 205, 760 245 C 1050 280, 1290 120, 1520 55 L 1520 430 C 1220 450, 960 355, 670 395 C 380 435, 160 540, -60 560 Z"
              fill="url(#norteia-cloud-rose)"
            />
            <path
              d="M-80 495 C 210 420, 480 285, 810 305 C 1090 320, 1300 180, 1520 125 L 1520 265 C 1260 305, 1010 385, 720 380 C 420 375, 180 515, -80 565 Z"
              fill="url(#norteia-cloud-silk-white)"
            />
          </motion.svg>
        </motion.div>

        {/* Camada 3: Véus nacarados finais com ondulação serena */}
        <motion.div
          style={{ x: cloudBand3X }}
          className="absolute inset-x-[-6%] bottom-0 w-[112%] h-[50vh] sm:h-[56vh] will-change-transform"
        >
          <motion.svg
            viewBox="0 0 1440 560"
            preserveAspectRatio="none"
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    y: [0, -6, 0, 6, 0],
                    scaleY: [1, 1.025, 0.985, 1.015, 1],
                  }
            }
            transition={{
              duration: 13,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="w-full h-full blur-[14px] will-change-transform"
            fill="none"
          >
            <defs>
              <linearGradient
                id="norteia-pearl-veil"
                x1="0%"
                y1="95%"
                x2="100%"
                y2="5%"
              >
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.65)" />
                <stop offset="42%" stopColor="rgba(255, 255, 255, 0.80)" />
                <stop offset="76%" stopColor="rgba(253, 186, 116, 0.36)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0.55)" />
              </linearGradient>
            </defs>
            <path
              d="M-60 465 C 240 415, 510 340, 860 375 C 1150 405, 1330 295, 1500 245 L 1500 560 L -60 560 Z"
              fill="url(#norteia-pearl-veil)"
              opacity="0.72"
            />
          </motion.svg>
        </motion.div>
      </div>
    </motion.div>
  );
}
