import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "framer-motion";
import { Compass } from "lucide-react";
import { ease } from "@/lib/motion";

const HUD_SECOES = [
  { id: "bussola", targetId: "hero-compass-stage", label: "Bússola" },
  { id: "tradutor", targetId: "secao-tradutor", label: "Tradutor" },
  { id: "simulador", targetId: "secao-simulador", label: "Simulador" },
  { id: "missoes", targetId: "secao-missoes", label: "Missões" },
];

const RULER_MARKS = [
  { label: "N", major: true },
  { label: "045°", major: false },
  { label: "L", major: true },
  { label: "135°", major: false },
  { label: "S", major: true },
  { label: "225°", major: false },
  { label: "O", major: true },
  { label: "315°", major: false },
  { label: "N", major: true },
];

/**
 * Régua de navegação (HUD da Bússola) que surge suavemente quando a Bússola 3D
 * da Tela 2 sai da viewport, sincronizada com o scroll da página.
 */
export function CompassScrollHud({ heroScrollProgress, prefersReducedMotion, ocultoPeloFooter = false }) {
  const [visivel, setVisivel] = useState(() =>
    heroScrollProgress ? heroScrollProgress.get() > 0.82 : false,
  );
  const [secaoAtiva, setSecaoAtiva] = useState("tradutor");
  const degRef = useRef(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 28,
    mass: 0.25,
  });

  const rulerX = useTransform(smoothProgress, [0.16, 0.96], [0, -216]);

  useEffect(() => {
    if (!heroScrollProgress) return undefined;
    setVisivel(heroScrollProgress.get() > 0.82);
    return heroScrollProgress.on("change", (v) => {
      setVisivel(v > 0.82);
    });
  }, [heroScrollProgress]);

  useEffect(() => {
    const updateDegrees = (v) => {
      if (!degRef.current) return;
      const norm = Math.max(0, Math.min(1, (v - 0.16) / 0.8));
      const deg = Math.round(norm * 270);
      degRef.current.textContent = `${String(deg).padStart(3, "0")}°`;
    };
    updateDegrees(smoothProgress.get());
    return smoothProgress.on("change", updateDegrees);
  }, [smoothProgress, visivel]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    let io = null;
    const conectarObservador = () => {
      const elements = HUD_SECOES.map((s) => document.getElementById(s.targetId)).filter(
        Boolean,
      );
      if (elements.length === 0) return false;
      io?.disconnect();
      io = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (visible.length > 0) {
            const found = HUD_SECOES.find((s) => s.targetId === visible[0].target.id);
            if (found) setSecaoAtiva(found.id);
          }
        },
        {
          rootMargin: "-28% 0px -52% 0px",
          threshold: [0, 0.2, 0.5],
        },
      );
      elements.forEach((el) => io.observe(el));
      return elements.length === HUD_SECOES.length;
    };

    const todosConectados = conectarObservador();
    let mo = null;
    if (!todosConectados && typeof MutationObserver !== "undefined") {
      mo = new MutationObserver(() => {
        if (conectarObservador()) {
          mo?.disconnect();
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      io?.disconnect();
      mo?.disconnect();
    };
  }, []);

  const irParaSecao = (targetId) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const secaoAtualLabel =
    HUD_SECOES.find((s) => s.id === secaoAtiva)?.label || "Tradutor";

  return (
    <AnimatePresence>
      {visivel && !ocultoPeloFooter && (
        <motion.aside
          aria-label="Indicador de navegação da página"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: prefersReducedMotion ? 0.14 : 0.24, ease }}
          className="pointer-events-none fixed inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top))] sm:top-[calc(0.75rem+env(safe-area-inset-top))] z-40 flex justify-center px-3"
        >
          {/* Desktop e Tablet (sm+): Régua de Bússola graduada + marcadores clicáveis */}
          <div
            className="hidden sm:flex pointer-events-auto items-center gap-3 rounded-full glass px-3.5 py-1.5 shadow-lg"
            style={{ border: "1px solid var(--glass-border)" }}
          >
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-pos shrink-0" aria-hidden="true" />
              <div
                aria-hidden="true"
                className="relative w-36 h-5 overflow-hidden select-none"
                style={{
                  maskImage:
                    "linear-gradient(to right, transparent, black 18%, black 82%, transparent)",
                  WebkitMaskImage:
                    "linear-gradient(to right, transparent, black 18%, black 82%, transparent)",
                }}
              >
                <motion.div
                  style={{ x: prefersReducedMotion ? 0 : rulerX }}
                  className="flex items-center gap-4 h-full whitespace-nowrap pl-14 text-[10.5px] num"
                >
                  {RULER_MARKS.map((mark, idx) => (
                    <span
                      key={`${mark.label}-${idx}`}
                      className={
                        mark.major
                          ? "font-bold text-ink"
                          : "font-medium text-ink3"
                      }
                    >
                      {mark.label}
                    </span>
                  ))}
                </motion.div>
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 rounded-full bg-pos" />
              </div>
              <span
                ref={degRef}
                className="text-[11px] font-semibold text-ink2 num w-9 text-right"
              >
                000°
              </span>
            </div>

            <span className="w-px h-4 bg-line shrink-0" aria-hidden="true" />

            <nav aria-label="Seções da página" className="flex items-center gap-1">
              {HUD_SECOES.map(({ id, targetId, label }) => {
                const ativa = secaoAtiva === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => irParaSecao(targetId)}
                    aria-current={ativa ? "true" : undefined}
                    className={`min-h-[30px] px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                      ativa
                        ? "bg-accent-soft text-accent font-semibold"
                        : "text-ink2 hover:text-ink hover:bg-sunken/60"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Mobile (< sm): Barra ultra-compacta sem graus extensos */}
          <div
            className="flex sm:hidden pointer-events-auto items-center gap-2.5 rounded-full glass px-3 py-1.5 shadow-md w-full max-w-[260px]"
            style={{ border: "1px solid var(--glass-border)" }}
          >
            <Compass className="w-3.5 h-3.5 text-pos shrink-0" aria-hidden="true" />
            <span className="text-[11.5px] font-semibold text-ink whitespace-nowrap">
              {secaoAtualLabel}
            </span>
            <div
              aria-hidden="true"
              className="flex-1 h-1 rounded-full bg-sunken overflow-hidden"
            >
              <motion.span
                style={{ scaleX: smoothProgress }}
                className="block h-full w-full origin-left bg-gradient-to-r from-accent to-pos rounded-full"
              />
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
