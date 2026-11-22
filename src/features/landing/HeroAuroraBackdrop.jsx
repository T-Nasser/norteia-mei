import { useEffect, useRef } from "react";
import { motion, useTransform } from "framer-motion";

/**
 * Fundo vivo cinematográfico contínuo para a Tela 1 (Abertura) e Tela 2 (Bússola 3D).
 * Usa Canvas 2D leve com ondas estilo aurora, arcos náuticos discretos e partículas suaves.
 * Desvanece para opacidade 0 ao rolar para fora da Tela 2 e pausa o loop fora da viewport.
 */
export function HeroAuroraBackdrop({ scrollProgress, prefersReducedMotion }) {
  const canvasRef = useRef(null);
  const opacity = useTransform(scrollProgress, [0, 0.55, 0.92], [1, 0.72, 0]);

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
      if (prefersReducedMotion || scrollProgress.get() >= 0.92) {
        drawFrame(performance.now(), 0);
      }
    };

    const unsubScroll = scrollProgress.on("change", (v) => {
      if (v >= 0.92) stopLoop();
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
  }, [scrollProgress, prefersReducedMotion]);

  return (
    <motion.div
      aria-hidden="true"
      style={{ opacity }}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </motion.div>
  );
}
