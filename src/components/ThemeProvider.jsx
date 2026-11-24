import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { repository } from "@/data/repository";

const ThemeContext = createContext({
  tema: "escuro",
  alternar: () => {},
  definir: () => {},
  iniciarScrub: () => null,
  switchOverlaySlot: null,
});

const CLICK_DURATION_MS = 1650;
const REDUCED_FADE_MS = 200;
const SCRUB_ANIM_MS = 1000;
const CONE_STEPS = 20;
const TAU = Math.PI * 2;

/** Normaliza ângulo para o intervalo [0, 2π). */
function wrapPos(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

/** Curva cúbica equivalente a cubic-bezier(0.42, 0, 0.25, 1) para travessia cadenciada no clique. */
function cubicBezierEase(t) {
  const x = Math.max(0, Math.min(1, t));
  if (x <= 0 || x >= 1) return x;
  const cx = 3 * 0.42;
  const bx = 3 * (0.25 - 0.42) - cx;
  const ax = 1 - cx - bx;
  let u = x;
  for (let i = 0; i < 6; i += 1) {
    const curX = ((ax * u + bx) * u + cx) * u - x;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(curX) < 1e-5 || Math.abs(dx) < 1e-5) break;
    u = Math.max(0, Math.min(1, u - curX / dx));
  }
  const by = 3 * 1;
  const ay = 1 - by;
  return (ay * u + by) * u * u;
}

/** Curva ease-out exponencial suave para completar/cancelar após soltar o knob. */
function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 3;
}

/** Resolve o ponto 2D (cx, cy) do Switch via DOM/evento (fallback: topo direito). */
function resolveOrigin(origem) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const fallback = { cx: Math.max(24, vw - 44), cy: 28 };
  if (!origem || typeof window === "undefined") return fallback;

  if (typeof origem.x === "number" && typeof origem.y === "number") {
    return { cx: origem.x, cy: origem.y };
  }

  const targetEl =
    origem instanceof Element
      ? origem
      : origem.currentTarget instanceof Element
        ? origem.currentTarget
        : null;

  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
    }
  }

  if (
    typeof origem.clientX === "number" &&
    typeof origem.clientY === "number" &&
    (origem.clientX > 0 || origem.clientY > 0)
  ) {
    return { cx: origem.clientX, cy: origem.clientY };
  }

  return fallback;
}

/**
 * Matemática única compartilhada pelo clip-path: polygon(...) do cone e pelos
 * dois raios laterais do SVG prismático em função do progresso p ∈ [0, 1].
 * Os dois raios abrem 180° cada um em direções opostas a partir de (cx, cy),
 * totalizando 360° completos em p = 1 atrás do Switch (cobrindo todos os 4 cantos).
 */
function computeConeFrame(p, cx, cy, vw, vh) {
  const clamped = Math.max(0, Math.min(1, p));
  const fromRight = cx >= vw * 0.45;
  const targetX = fromRight ? 0 : vw;
  const targetY = vh;
  const thetaAxis = Math.atan2(targetY - cy, targetX - cx);
  const diag = Math.hypot(vw, vh);
  const radius = diag * 3;

  // Cada raio gira exatamente 180° (π) em direções opostas; +0.03 rad no final evita fenda de 1px
  const overlap = clamped > 0.96 ? ((clamped - 0.96) / 0.04) * 0.03 : 0;
  const halfAngle = clamped * Math.PI + overlap;

  const startAng = thetaAxis - halfAngle;
  const endAng = thetaAxis + halfAngle;
  const x2 = cx + Math.cos(startAng) * radius;
  const y2 = cy + Math.sin(startAng) * radius;
  const x1 = cx + Math.cos(endAng) * radius;
  const y1 = cy + Math.sin(endAng) * radius;

  // 9 vértices em leque a partir do centro exato (cx, cy) para acompanhar os 360° sem cortar cantos
  const pts = [`${cx.toFixed(1)}px ${cy.toFixed(1)}px`];
  const segments = 7;
  for (let i = 0; i <= segments; i += 1) {
    const ang = startAng + ((endAng - startAng) * i) / segments;
    const vx = cx + Math.cos(ang) * radius;
    const vy = cy + Math.sin(ang) * radius;
    pts.push(`${vx.toFixed(1)}px ${vy.toFixed(1)}px`);
  }

  return {
    clipPath: `polygon(${pts.join(", ")})`,
    ax: cx,
    ay: cy,
    x1,
    y1,
    x2,
    y2,
    thetaAxis,
    diag,
  };
}

/** Constrói tabela de 21 quadros lineares usada tanto pela WAAPI quanto pelo SVG sincronizado. */
function buildConeTable(cx, cy, vw, vh) {
  const frames = [];
  for (let i = 0; i <= CONE_STEPS; i += 1) {
    const p = i / CONE_STEPS;
    frames.push({
      p,
      ...computeConeFrame(p, cx, cy, vw, vh),
    });
  }
  const keyframes = frames.map((f, i) => ({
    clipPath: f.clipPath,
    offset: i / CONE_STEPS,
  }));
  return { frames, keyframes };
}

/** Interpola exatamente os dois raios do cone entre os mesmos 21 quadros da WAAPI. */
function sampleConeTable(table, p) {
  const clamped = Math.max(0, Math.min(1, p));
  const scaled = clamped * CONE_STEPS;
  const idx = Math.min(CONE_STEPS - 1, Math.floor(scaled));
  const frac = scaled - idx;
  const a = table.frames[idx];
  const b = table.frames[idx + 1] || a;

  return {
    ax: a.ax + (b.ax - a.ax) * frac,
    ay: a.ay + (b.ay - a.ay) * frac,
    x1: a.x1 + (b.x1 - a.x1) * frac,
    y1: a.y1 + (b.y1 - a.y1) * frac,
    x2: a.x2 + (b.x2 - a.x2) * frac,
    y2: a.y2 + (b.y2 - a.y2) * frac,
    thetaAxis: a.thetaAxis,
    diag: a.diag,
  };
}

export function ThemeProvider({ children }) {
  const [tema, setTema] = useState(() => repository.getTema() || "escuro");
  const [switchOverlaySlot, setSwitchOverlaySlot] = useState(null);

  const temaRef = useRef(tema);
  const activeVtRef = useRef(null);
  const activeAnimRef = useRef(null);
  const activeRafRef = useRef(null);
  const activeOnFinishRef = useRef(null);
  const fadeTimerRef = useRef(null);

  const prismPopoverRef = useRef(null);
  const svgRef = useRef(null);
  const switchMaskRectRef = useRef(null);
  const gradPrismRef = useRef(null);
  const gradCoreRef = useRef(null);
  const glowLine1Ref = useRef(null);
  const glowLine2Ref = useRef(null);
  const coreLine1Ref = useRef(null);
  const coreLine2Ref = useRef(null);

  useEffect(() => {
    temaRef.current = tema;
    const root = document.documentElement;
    root.classList.toggle("dark", tema === "escuro");
    repository.setTema(tema);
  }, [tema]);

  const clearRootTransitionClasses = useCallback(() => {
    const root = document.documentElement;
    root.classList.remove(
      "theme-vt-instant",
      "theme-vt-radial",
      "theme-vt-scrubbing",
      "theme-vt-fade",
      "theme-fade-fallback",
      "theme-transition",
    );
  }, []);

  const hidePrismSvg = useCallback(() => {
    const svg = svgRef.current;
    if (svg) {
      svg.style.opacity = "0";
      svg.style.display = "none";
    }
  }, []);

  const hidePopover = useCallback(() => {
    hidePrismSvg();
    const pop = prismPopoverRef.current;
    if (pop) {
      try {
        pop.hidePopover?.();
      } catch {}
      pop.style.display = "none";
    }
  }, [hidePrismSvg]);

  const showPopover = useCallback(() => {
    const pop = prismPopoverRef.current;
    if (!pop) return;
    pop.style.display = "block";
    try {
      pop.showPopover?.();
    } catch {}
  }, []);

  const cancelRunningTransition = useCallback(() => {
    if (activeRafRef.current) {
      cancelAnimationFrame(activeRafRef.current);
      activeRafRef.current = null;
    }
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (activeAnimRef.current) {
      try {
        activeAnimRef.current.cancel();
      } catch {}
      activeAnimRef.current = null;
    }
    if (activeVtRef.current) {
      try {
        activeVtRef.current.skipTransition?.();
      } catch {}
      activeVtRef.current = null;
    }
    hidePopover();
    clearRootTransitionClasses();
    if (activeOnFinishRef.current) {
      const cb = activeOnFinishRef.current;
      activeOnFinishRef.current = null;
      cb();
    }
  }, [clearRootTransitionClasses, hidePopover]);

  useEffect(() => () => cancelRunningTransition(), [cancelRunningTransition]);

  const commitThemeDom = useCallback((novoTema) => {
    temaRef.current = novoTema;
    const isDark = novoTema === "escuro";
    document.documentElement.classList.toggle("dark", isDark);
    repository.setTema(novoTema);
    flushSync(() => setTema(novoTema));
    window.dispatchEvent(
      new CustomEvent("norteia:theme-sync", {
        detail: { tema: novoTema, isDark },
      }),
    );
  }, []);

  const syncSvgLines = useCallback(
    (table, p) => {
      const svg = svgRef.current;
      if (!svg) return;

      // Visibilidade limpa: só aparece entre 0.01 e 0.99; zero mancha em p=0 ou p=1
      if (p <= 0.01 || p >= 0.99) {
        hidePrismSvg();
        return;
      }

      const f = sampleConeTable(table, p);
      const fadeIn = p < 0.08 ? (p - 0.01) / 0.07 : 1;
      const fadeOut = p > 0.88 ? (0.99 - p) / 0.11 : 1;
      const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));

      const gx2 = f.ax + Math.cos(f.thetaAxis) * f.diag * 0.72;
      const gy2 = f.ay + Math.sin(f.thetaAxis) * f.diag * 0.72;

      for (const grad of [gradPrismRef.current, gradCoreRef.current]) {
        if (!grad) continue;
        grad.setAttribute("x1", f.ax.toFixed(1));
        grad.setAttribute("y1", f.ay.toFixed(1));
        grad.setAttribute("x2", gx2.toFixed(1));
        grad.setAttribute("y2", gy2.toFixed(1));
      }

      const setLine = (el, x2, y2) => {
        if (!el) return;
        el.setAttribute("x1", f.ax.toFixed(1));
        el.setAttribute("y1", f.ay.toFixed(1));
        el.setAttribute("x2", x2.toFixed(1));
        el.setAttribute("y2", y2.toFixed(1));
      };

      setLine(glowLine1Ref.current, f.x1, f.y1);
      setLine(glowLine2Ref.current, f.x2, f.y2);
      setLine(coreLine1Ref.current, f.x1, f.y1);
      setLine(coreLine2Ref.current, f.x2, f.y2);

      svg.style.display = "block";
      svg.style.opacity = String(alpha);
    },
    [hidePrismSvg],
  );

  /** Inicia uma sessão de scrubbing 1:1 com View Transitions pausada. */
  const iniciarScrub = useCallback(
    (novoTema, { x, y, width, height, onFinish } = {}) => {
      if (typeof window === "undefined") return null;
      const reduz = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const supportsVt = typeof document.startViewTransition === "function";
      if (reduz || !supportsVt || novoTema === temaRef.current) return null;

      cancelRunningTransition();

      const startTema = temaRef.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cx = typeof x === "number" ? x : Math.max(24, vw - 44);
      const cy = typeof y === "number" ? y : 28;
      const swW = typeof width === "number" && width > 0 ? width : 56;
      const swH = typeof height === "number" && height > 0 ? height : 28;
      const swR = Math.min(swW, swH) / 2;
      if (switchMaskRectRef.current) {
        switchMaskRectRef.current.setAttribute("x", (cx - swW / 2).toFixed(1));
        switchMaskRectRef.current.setAttribute("y", (cy - swH / 2).toFixed(1));
        switchMaskRectRef.current.setAttribute("width", swW.toFixed(1));
        switchMaskRectRef.current.setAttribute("height", swH.toFixed(1));
        switchMaskRectRef.current.setAttribute("rx", swR.toFixed(1));
        switchMaskRectRef.current.setAttribute("ry", swR.toFixed(1));
      }
      const table = buildConeTable(cx, cy, vw, vh);

      let currentP = 0;
      let anim = null;
      let closed = false;
      let isReady = false;
      let pendingComplete = null;

      if (prismPopoverRef.current) {
        prismPopoverRef.current.style.display = "none";
      }

      const root = document.documentElement;
      root.classList.add(
        "theme-vt-radial",
        "theme-vt-instant",
        "theme-vt-scrubbing",
      );

      activeOnFinishRef.current = onFinish || null;

      const vt = document.startViewTransition(() => commitThemeDom(novoTema));
      activeVtRef.current = vt;

      const applyProgress = (p) => {
        currentP = Math.max(0, Math.min(1, p));
        if (anim) {
          anim.currentTime = currentP * SCRUB_ANIM_MS;
        }
        syncSvgLines(table, currentP);
      };

      const finishSession = (shouldCommit) => {
        if (closed) return;
        closed = true;
        if (activeRafRef.current) {
          cancelAnimationFrame(activeRafRef.current);
          activeRafRef.current = null;
        }
        // Reverte para o tema original em p=0 enquanto old(root) cobre 100% da tela (sem piscar)
        if (!shouldCommit && temaRef.current !== startTema) {
          commitThemeDom(startTema);
        }
        if (anim) {
          try {
            anim.cancel();
          } catch {}
          if (activeAnimRef.current === anim) activeAnimRef.current = null;
          anim = null;
        }
        if (activeVtRef.current === vt) {
          try {
            vt.skipTransition?.();
          } catch {}
          activeVtRef.current = null;
        }
        hidePopover();
        clearRootTransitionClasses();
        if (activeOnFinishRef.current) {
          const cb = activeOnFinishRef.current;
          activeOnFinishRef.current = null;
          cb();
        }
      };

      const runComplete = (shouldCommit) => {
        if (closed) return;
        if (!isReady) {
          pendingComplete = shouldCommit;
          return;
        }
        if (activeRafRef.current) {
          cancelAnimationFrame(activeRafRef.current);
          activeRafRef.current = null;
        }
        const fromP = currentP;
        const toP = shouldCommit ? 1 : 0;
        const distance = Math.abs(toP - fromP);
        if (distance < 0.005) {
          applyProgress(toP);
          finishSession(shouldCommit);
          return;
        }

        const duration = Math.max(500, Math.min(700, 420 + distance * 360));
        const startTime = performance.now();

        const step = (now) => {
          if (closed || activeVtRef.current !== vt) return;
          const t = Math.min(1, (now - startTime) / duration);
          const eased = easeOutCubic(t);
          applyProgress(fromP + (toP - fromP) * eased);
          if (t < 1) {
            activeRafRef.current = requestAnimationFrame(step);
          } else {
            activeRafRef.current = null;
            finishSession(shouldCommit);
          }
        };
        activeRafRef.current = requestAnimationFrame(step);
      };

      vt.ready
        .then(() => {
          if (closed || activeVtRef.current !== vt) return;
          anim = root.animate(table.keyframes, {
            duration: SCRUB_ANIM_MS,
            easing: "linear",
            fill: "both",
            pseudoElement: "::view-transition-new(root)",
          });
          anim.pause();
          activeAnimRef.current = anim;
          isReady = true;

          showPopover();
          applyProgress(currentP);

          if (pendingComplete !== null) {
            const decision = pendingComplete;
            pendingComplete = null;
            runComplete(decision);
          }
        })
        .catch(() => {
          finishSession(false);
        });

      vt.finished
        .catch(() => {})
        .finally(() => {
          if (!closed && activeVtRef.current === vt) {
            finishSession(currentP >= 0.5);
          }
        });

      return {
        setProgress: (p) => {
          if (closed) return;
          applyProgress(p);
        },
        complete: (shouldCommit) => {
          runComplete(shouldCommit);
        },
      };
    },
    [
      cancelRunningTransition,
      clearRootTransitionClasses,
      commitThemeDom,
      hidePopover,
      showPopover,
      syncSvgLines,
    ],
  );

  /** Troca automática (clique simples, teclado ou Configurações) com cone diagonal de 600ms. */
  const definir = useCallback(
    (novo, origem, onFinish) => {
      if (!novo || novo === temaRef.current || typeof window === "undefined") {
        onFinish?.();
        return;
      }

      cancelRunningTransition();

      const root = document.documentElement;
      const reduz = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const supportsVt = typeof document.startViewTransition === "function";

      if (reduz || !supportsVt) {
        if (supportsVt) {
          root.classList.add("theme-vt-fade", "theme-vt-instant");
          activeOnFinishRef.current = onFinish || null;
          const vt = document.startViewTransition(() => commitThemeDom(novo));
          activeVtRef.current = vt;
          vt.ready.catch(() => {});
          vt.finished
            .catch(() => {})
            .finally(() => {
              if (activeVtRef.current === vt) {
                activeVtRef.current = null;
                clearRootTransitionClasses();
                if (activeOnFinishRef.current) {
                  const cb = activeOnFinishRef.current;
                  activeOnFinishRef.current = null;
                  cb();
                }
              }
            });
        } else {
          root.classList.add("theme-fade-fallback");
          commitThemeDom(novo);
          fadeTimerRef.current = setTimeout(() => {
            root.classList.remove("theme-fade-fallback");
            fadeTimerRef.current = null;
            onFinish?.();
          }, REDUCED_FADE_MS + 10);
        }
        return;
      }

      const { cx, cy } = resolveOrigin(origem);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const swW = typeof origem?.width === "number" && origem.width > 0 ? origem.width : 56;
      const swH = typeof origem?.height === "number" && origem.height > 0 ? origem.height : 28;
      const swR = Math.min(swW, swH) / 2;
      if (switchMaskRectRef.current) {
        switchMaskRectRef.current.setAttribute("x", (cx - swW / 2).toFixed(1));
        switchMaskRectRef.current.setAttribute("y", (cy - swH / 2).toFixed(1));
        switchMaskRectRef.current.setAttribute("width", swW.toFixed(1));
        switchMaskRectRef.current.setAttribute("height", swH.toFixed(1));
        switchMaskRectRef.current.setAttribute("rx", swR.toFixed(1));
        switchMaskRectRef.current.setAttribute("ry", swR.toFixed(1));
      }
      const table = buildConeTable(cx, cy, vw, vh);

      if (prismPopoverRef.current) {
        prismPopoverRef.current.style.display = "none";
      }
      root.classList.add(
        "theme-vt-radial",
        "theme-vt-instant",
        "theme-vt-scrubbing",
      );
      activeOnFinishRef.current = onFinish || null;

      const vt = document.startViewTransition(() => commitThemeDom(novo));
      activeVtRef.current = vt;

      let anim = null;
      const cleanupClick = () => {
        if (activeRafRef.current) {
          cancelAnimationFrame(activeRafRef.current);
          activeRafRef.current = null;
        }
        if (anim) {
          try {
            anim.cancel();
          } catch {}
          if (activeAnimRef.current === anim) activeAnimRef.current = null;
          anim = null;
        }
        if (activeVtRef.current === vt) {
          try {
            vt.skipTransition?.();
          } catch {}
          activeVtRef.current = null;
        }
        hidePopover();
        clearRootTransitionClasses();
        if (activeOnFinishRef.current) {
          const cb = activeOnFinishRef.current;
          activeOnFinishRef.current = null;
          cb();
        }
      };

      vt.ready
        .then(() => {
          if (activeVtRef.current !== vt) return;
          anim = root.animate(table.keyframes, {
            duration: SCRUB_ANIM_MS,
            easing: "linear",
            fill: "both",
            pseudoElement: "::view-transition-new(root)",
          });
          anim.pause();
          activeAnimRef.current = anim;

          showPopover();

          const startTime = performance.now();
          const step = (now) => {
            if (activeVtRef.current !== vt) return;
            const raw = Math.min(1, (now - startTime) / CLICK_DURATION_MS);
            const p = cubicBezierEase(raw);
            if (anim) anim.currentTime = p * SCRUB_ANIM_MS;
            syncSvgLines(table, p);
            if (raw < 1) {
              activeRafRef.current = requestAnimationFrame(step);
            } else {
              activeRafRef.current = null;
              cleanupClick();
            }
          };
          activeRafRef.current = requestAnimationFrame(step);
        })
        .catch(cleanupClick);

      vt.finished
        .catch(() => {})
        .finally(() => {
          if (activeVtRef.current === vt) cleanupClick();
        });
    },
    [
      cancelRunningTransition,
      clearRootTransitionClasses,
      commitThemeDom,
      hidePopover,
      showPopover,
      syncSvgLines,
    ],
  );

  const alternar = useCallback(
    (origem) => {
      definir(temaRef.current === "escuro" ? "claro" : "escuro", origem);
    },
    [definir],
  );

  return (
    <ThemeContext.Provider
      value={{ tema, alternar, definir, iniciarScrub, switchOverlaySlot }}
    >
      {children}

      {/* Top Layer Popover para os raios prismáticos SVG + Switch ativo acima da transição */}
      <div
        ref={prismPopoverRef}
        popover="manual"
        aria-hidden="true"
        className="theme-prism-popover"
        style={{ display: "none" }}
      >
        <svg
          ref={svgRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[9999]"
          style={{ display: "none", opacity: 0 }}
          fill="none"
        >
          <defs>
            <linearGradient
              ref={gradPrismRef}
              id="norteia-cone-prism-grad"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="100"
              y2="100"
            >
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
              <stop offset="38%" stopColor="#FB923C" stopOpacity="0.82" />
              <stop offset="78%" stopColor="#38BDF8" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0" />
            </linearGradient>
            <linearGradient
              ref={gradCoreRef}
              id="norteia-cone-prism-core"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="100"
              y2="100"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="42%" stopColor="#FDE68A" stopOpacity="0.85" />
              <stop offset="88%" stopColor="#38BDF8" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
            <filter
              id="norteia-cone-prism-blur"
              filterUnits="userSpaceOnUse"
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
            >
              <feGaussianBlur stdDeviation="5" />
            </filter>
            <mask
              id="norteia-cone-prism-mask"
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="100%"
              height="100%"
            >
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              <rect
                ref={switchMaskRectRef}
                x="-100"
                y="-100"
                width="56"
                height="28"
                rx="14"
                ry="14"
                fill="black"
              />
            </mask>
          </defs>

          <g mask="url(#norteia-cone-prism-mask)">
            <line
              ref={glowLine1Ref}
              stroke="url(#norteia-cone-prism-grad)"
              strokeWidth="10"
              strokeLinecap="round"
              filter="url(#norteia-cone-prism-blur)"
            />
            <line
              ref={glowLine2Ref}
              stroke="url(#norteia-cone-prism-grad)"
              strokeWidth="10"
              strokeLinecap="round"
              filter="url(#norteia-cone-prism-blur)"
            />
            <line
              ref={coreLine1Ref}
              stroke="url(#norteia-cone-prism-core)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              ref={coreLine2Ref}
              stroke="url(#norteia-cone-prism-core)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        </svg>

        <div
          ref={setSwitchOverlaySlot}
          className="fixed inset-0 pointer-events-none z-[10000]"
        />
      </div>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
