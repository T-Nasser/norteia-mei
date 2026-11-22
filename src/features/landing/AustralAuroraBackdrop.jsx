import { useEffect, useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";

/**
 * Fundo vivo cinematográfico de Aurora Austral para a metade inferior da landing page
 * (a partir da seção Rotina até o rodapé), preservando o meio da página limpo.
 * Entra suavemente por scroll, aplica máscara vertical difusa e pausa fora da viewport.
 */
export function AustralAuroraBackdrop({ targetRef, prefersReducedMotion }) {
  const canvasRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["start 92%", "start 22%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.3,
  });

  const opacity = useTransform(smoothProgress, [0, 0.35, 1], [0, 0.48, 1]);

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
    if (prefersReducedMotion || smoothProgress.get() > 0.01) {
      startLoop();
    }

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const onResize = () => {
      resize();
      if (prefersReducedMotion || smoothProgress.get() > 0.01) {
        drawFrame(performance.now(), 0);
      }
    };

    const unsubScroll = smoothProgress.on("change", (v) => {
      if (v <= 0.01) stopLoop();
      else startLoop();
    });

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
      if (prefersReducedMotion || rafId === null) {
        drawFrame(performance.now(), 0);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      stopLoop();
      unsubScroll();
      themeObserver.disconnect();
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
      <canvas ref={canvasRef} className="block w-full h-full" />
    </motion.div>
  );
}
