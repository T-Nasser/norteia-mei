import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsDown } from "lucide-react";
import { useToast } from "@/components/Toast";
import { TopOrbitalMoon, TopOrbitalSun } from "./HeroAuroraBackdrop";

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];
const PANORAMA_MASK =
  "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.14) 18%, rgba(0,0,0,0.52) 36%, rgba(0,0,0,0.92) 54%, black 64%, black 100%)";

const REDES_SOCIAIS = [
  {
    id: "instagram",
    label: "Instagram do Norteia MEI",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-[22px] h-[22px]" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: "linkedin",
    label: "LinkedIn do Norteia MEI",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-[22px] h-[22px]" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="3.5" />
        <path d="M8 11v5.5M8 8.2v.1M12 16.5V11m0 2c0-1.4 1.1-2.2 2.3-2.2 1.3 0 2.2.9 2.2 2.4v3.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: "x",
    label: "X (Twitter) do Norteia MEI",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-[22px] h-[22px]" aria-hidden="true">
        <path d="M4.5 4.5l15 15M19.5 4.5l-6.2 6.8M10.7 13.7L4.5 19.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "youtube",
    label: "YouTube do Norteia MEI",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-[22px] h-[22px]" aria-hidden="true">
        <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
        <path d="M10.2 9.4l4.8 2.6-4.8 2.6V9.4z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: "tiktok",
    label: "TikTok do Norteia MEI",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-[22px] h-[22px]" aria-hidden="true">
        <path d="M14 4.5v10.2a3.3 3.3 0 1 1-2.6-3.2M14 4.5c.7 2.1 2.4 3.4 4.5 3.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

/**
 * Footer Panorâmico Interativo exclusivo da Landing Page.
 * Estado inicial compacto com vidro translúcido e trava exata abaixo do aviso
 * de descoberta; revela o canvas contínuo com o horizonte real (/footer-dia.jpg
 * e /footer-noite.jpg) ao clicar no texto ou realizar um segundo gesto de rolagem
 * para baixo no fim da página.
 */
export function LandingPanoramicFooter({
  onAbrirDemo,
  onSelectBancada,
  compassRotation,
  onExpandChange,
  prefersReducedMotion = false,
}) {
  const { toast } = useToast();
  const footerRef = useRef(null);
  const editorialRef = useRef(null);
  const rafScrollRef = useRef(null);
  const settleGuardUntilRef = useRef(0);
  const reachedBottomAtRef = useRef(0);
  const lastWheelAtRef = useRef(0);
  const prevScrollYRef = useRef(0);
  const touchStartRef = useRef({ y: 0, atBottom: false });

  const [expandido, setExpandido] = useState(() => Boolean(prefersReducedMotion));
  const [spacerHeight, setSpacerHeight] = useState(460);
  const isOpen = Boolean(prefersReducedMotion || expandido);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const atualizarAlturaPanoramica = useCallback(() => {
    if (typeof window === "undefined") return;
    const editorialH = editorialRef.current?.offsetHeight ?? 300;
    const viewportH =
      document.documentElement.clientHeight || window.innerHeight;
    const pisoImagem = window.innerWidth < 640 ? 220 : 420;
    setSpacerHeight(Math.max(pisoImagem, viewportH - editorialH));
  }, []);

  useLayoutEffect(() => {
    atualizarAlturaPanoramica();
    window.addEventListener("resize", atualizarAlturaPanoramica, {
      passive: true,
    });
    return () => {
      window.removeEventListener("resize", atualizarAlturaPanoramica);
    };
  }, [atualizarAlturaPanoramica, isOpen]);

  // Sincroniza estado com o HUD superior para evitar colisão visual com o Sol/Lua
  useEffect(() => {
    onExpandChange?.(isOpen);
  }, [isOpen, onExpandChange]);

  useEffect(() => {
    return () => {
      onExpandChange?.(false);
    };
  }, [onExpandChange]);

  const cancelarAnimacaoScroll = useCallback(() => {
    if (rafScrollRef.current !== null) {
      cancelAnimationFrame(rafScrollRef.current);
      rafScrollRef.current = null;
    }
  }, []);

  const rolarParaSecao = useCallback(
    (idSecao, abaBancada) => {
      cancelarAnimacaoScroll();
      if (abaBancada) {
        onSelectBancada?.(abaBancada);
      }
      if (!prefersReducedMotion) {
        setExpandido(false);
      }
      const alvo = document.getElementById(idSecao);
      if (alvo) {
        alvo.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    },
    [cancelarAnimacaoScroll, onSelectBancada, prefersReducedMotion],
  );

  useEffect(() => {
    return () => {
      cancelarAnimacaoScroll();
    };
  }, [cancelarAnimacaoScroll]);

  const abrirHorizonte = useCallback(() => {
    if (isOpenRef.current) return;

    atualizarAlturaPanoramica();
    isOpenRef.current = true;
    setExpandido(true);
    if (prefersReducedMotion) return;

    cancelarAnimacaoScroll();
    const agora = performance.now();
    settleGuardUntilRef.current = agora + 950;

    const inicioY = window.scrollY;
    const duracaoMs = 760;
    const inicioAnim = agora + 16;

    const animar = (ts) => {
      if (!footerRef.current) {
        rafScrollRef.current = null;
        return;
      }

      const decorrido = Math.max(0, ts - inicioAnim);
      const t = Math.min(1, decorrido / duracaoMs);
      const ease = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);

      const footerTopDoc =
        footerRef.current.getBoundingClientRect().top + window.scrollY;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      // Alinha exatamente em top: 0 do viewport para o Sol/Lua encostar no topo
      const destinoY = Math.min(maxScroll, Math.max(0, footerTopDoc));

      window.scrollTo({
        top: inicioY + (destinoY - inicioY) * ease,
        behavior: "instant",
      });
      prevScrollYRef.current = window.scrollY;

      if (t < 1) {
        rafScrollRef.current = requestAnimationFrame(animar);
      } else {
        rafScrollRef.current = null;
      }
    };

    rafScrollRef.current = requestAnimationFrame(animar);
  }, [atualizarAlturaPanoramica, cancelarAnimacaoScroll, prefersReducedMotion]);

  // Controle de trava exata no fundo da página, segundo gesto de rolagem e retorno reversível
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    prevScrollYRef.current = window.scrollY;

    const estaNoFimDaPagina = (tolerancia = 8) => {
      const dist =
        document.documentElement.scrollHeight -
        (window.scrollY + window.innerHeight);
      return dist <= tolerancia;
    };

    const handleScroll = () => {
      const atualY = window.scrollY;
      const subindo = atualY < prevScrollYRef.current - 1;
      prevScrollYRef.current = atualY;

      const noFim = estaNoFimDaPagina(8);
      if (noFim) {
        if (reachedBottomAtRef.current === 0) {
          reachedBottomAtRef.current = performance.now();
        }
      } else {
        reachedBottomAtRef.current = 0;
      }

      if (
        isOpenRef.current &&
        !prefersReducedMotion &&
        subindo &&
        performance.now() > settleGuardUntilRef.current &&
        footerRef.current
      ) {
        const rect = footerRef.current.getBoundingClientRect();
        const limiteColapso = Math.max(
          110,
          window.innerHeight - rect.height + 130,
        );
        if (rect.top > limiteColapso) {
          cancelarAnimacaoScroll();
          isOpenRef.current = false;
          setExpandido(false);
        }
      }
    };

    const handleWheel = (e) => {
      if (isOpenRef.current || prefersReducedMotion || e.deltaY <= 8) return;

      const agora = performance.now();
      const intervaloDesdeUltimoWheel = agora - lastWheelAtRef.current;
      lastWheelAtRef.current = agora;

      if (!estaNoFimDaPagina(10)) {
        reachedBottomAtRef.current = 0;
        return;
      }

      if (reachedBottomAtRef.current === 0) {
        reachedBottomAtRef.current = agora;
      }

      const tempoParadoNoFim = agora - reachedBottomAtRef.current;
      const novoGesto = intervaloDesdeUltimoWheel > 170 && tempoParadoNoFim > 150;
      const insistenciaNoFim = tempoParadoNoFim > 460;

      if (novoGesto || insistenciaNoFim) {
        abrirHorizonte();
      }
    };

    const handleTouchStart = (e) => {
      if (!e.touches?.[0]) return;
      touchStartRef.current = {
        y: e.touches[0].clientY,
        atBottom: estaNoFimDaPagina(12),
      };
    };

    const handleTouchMove = (e) => {
      if (isOpenRef.current || prefersReducedMotion || !e.touches?.[0]) return;
      const { y, atBottom } = touchStartRef.current;
      if (!atBottom) return;

      const deltaArrastoParaBaixo = y - e.touches[0].clientY;
      if (deltaArrastoParaBaixo > 34) {
        abrirHorizonte();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", handleWheel, { passive: true });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
    };
  }, [abrirHorizonte, cancelarAnimacaoScroll, prefersReducedMotion]);

  return (
    <footer
      ref={footerRef}
      aria-label="Rodapé do Norteia MEI"
      className={`relative z-10 w-full overflow-hidden border-t transition-colors duration-500 ${
        isOpen ? "border-transparent" : "border-line"
      }`}
    >
      {/* Camada de vidro fosco: ativa apenas no estado recolhido inicial */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 bg-surface/55 dark:bg-surface/45 backdrop-blur-md transition-opacity duration-500 ${
          isOpen ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Canvas unificado do estado expandido: céu contínuo + arte panorâmica real */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 select-none bg-[#F0F7FF] dark:bg-[#0B1526] transition-opacity duration-700 ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
      >
        {/* Arte panorâmica ancorada na base; no mobile prioriza o lado direito (veleiro e farol) */}
        <div className="absolute inset-x-0 bottom-0 h-[74%] sm:h-[88%]">
          <img
            src="/footer-dia.jpg"
            alt=""
            width={1920}
            height={1080}
            loading="lazy"
            decoding="async"
            className="block dark:hidden w-full h-full object-cover object-[88%_bottom] sm:object-bottom"
            style={{
              maskImage: PANORAMA_MASK,
              WebkitMaskImage: PANORAMA_MASK,
            }}
          />
          <img
            src="/footer-noite.jpg"
            alt=""
            width={1920}
            height={1080}
            loading="lazy"
            decoding="async"
            className="hidden dark:block w-full h-full object-cover object-[88%_bottom] sm:object-bottom"
            style={{
              maskImage: PANORAMA_MASK,
              WebkitMaskImage: PANORAMA_MASK,
            }}
          />
        </div>

        {/* Véu atmosférico longo no topo garantindo fusão perfeita com a cor do céu */}
        <div className="absolute inset-x-0 top-0 h-[46%] bg-gradient-to-b from-[#F0F7FF] via-[#F0F7FF]/65 to-transparent dark:from-[#0B1526] dark:via-[#0B1526]/65 dark:to-transparent" />
      </div>

      {/* Sol (Dia) e Lua (Noite) rente ao topo (top: 0) quando expandido */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            aria-hidden="true"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -56 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -48 }}
            transition={{
              duration: prefersReducedMotion ? 0.16 : 0.72,
              ease: EASE_OUT_EXPO,
            }}
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[340px]"
          >
            <div className="block dark:hidden relative w-full h-full">
              <TopOrbitalSun
                compassRotate={compassRotation}
                prefersReducedMotion={prefersReducedMotion}
              />
            </div>
            <div className="hidden dark:block relative w-full h-full">
              <TopOrbitalMoon
                compassRotate={compassRotation}
                prefersReducedMotion={prefersReducedMotion}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bloco editorial superior flutuando sem divisor sólido */}
      <div
        ref={editorialRef}
        className="relative z-20 max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 pt-10 sm:pt-16 pb-4 sm:pb-6"
      >
        <div className="flex flex-col lg:flex-row items-start justify-between gap-7 sm:gap-12 lg:gap-16">
          {/* Coluna Esquerda: Marca com presença, slogan e redes sociais rente à margem */}
          <div className="space-y-3 sm:space-y-4 max-w-sm">
            <div className="inline-flex items-center gap-3 sm:gap-3.5 select-none">
              <img
                src="/brand/logo-icon-light.png"
                alt=""
                aria-hidden="true"
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="block dark:hidden w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0"
              />
              <img
                src="/brand/logo-icon-dark.png"
                alt=""
                aria-hidden="true"
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="hidden dark:block w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0"
              />
              <img
                src="/brand/norteia-mei-nome.png"
                alt="Norteia MEI"
                width={180}
                height={36}
                loading="lazy"
                decoding="async"
                className="block dark:hidden h-6 sm:h-[30px] w-auto object-contain"
              />
              <img
                src="/brand/norteia-mei-nome-branco.png"
                alt="Norteia MEI"
                width={180}
                height={36}
                loading="lazy"
                decoding="async"
                className="hidden dark:block h-6 sm:h-[30px] w-auto object-contain"
              />
            </div>

            <p className="text-sm sm:text-base text-ink2 leading-relaxed">
              A bússola financeira que faltava pro seu MEI.
            </p>

            <div className="-ml-[9px] flex items-center gap-2 sm:gap-2.5 pt-0.5 sm:pt-1">
              {REDES_SOCIAIS.map((rede) => (
                <button
                  key={rede.id}
                  type="button"
                  aria-label={rede.label}
                  onClick={() =>
                    toast(
                      "Em breve teremos nossos canais oficiais nas redes sociais!",
                      "info",
                    )
                  }
                  className="w-10 h-10 inline-flex items-center justify-center rounded-full text-ink3 hover:text-ink hover:bg-sunken/60 transition-colors"
                >
                  {rede.icon}
                </button>
              ))}
            </div>
          </div>

          {/* Coluna Direita: 3 colunas compactas no mobile (1 linha) e amplas no desktop */}
          <nav
            aria-label="Links do rodapé"
            className="grid grid-cols-3 gap-x-4 gap-y-6 sm:gap-12 lg:gap-20 w-full lg:w-auto"
          >
            <div className="space-y-1.5 sm:space-y-2.5">
              <h3 className="text-sm sm:text-base font-semibold text-ink tracking-tight">
                Ferramentas
              </h3>
              <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-[15px] leading-snug text-ink2">
                <li>
                  <button
                    type="button"
                    onClick={() => rolarParaSecao("secao-simulador", "das")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Termômetro do Teto
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onAbrirDemo?.("/das")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Guia DAS
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => rolarParaSecao("secao-simulador", "preco")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Preço Certo
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onAbrirDemo?.("/financeiro")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Fluxo de Caixa
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-1.5 pl-5 sm:pl-0 sm:space-y-2.5">
              <h3 className="text-sm sm:text-base font-semibold text-ink tracking-tight">
                Produto
              </h3>
              <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-[15px] leading-snug text-ink2">
                <li>
                  <button
                    type="button"
                    onClick={() => rolarParaSecao("hero-compass-stage")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Sobre
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => rolarParaSecao("secao-tradutor")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Recursos
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => rolarParaSecao("secao-missoes")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Modo de Missões
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-1.5 sm:space-y-2.5">
              <h3 className="text-sm sm:text-base font-semibold text-ink tracking-tight">
                Suporte
              </h3>
              <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-[15px] leading-snug text-ink2">
                <li>
                  <button
                    type="button"
                    onClick={() => onAbrirDemo?.("/contadores")}
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Ajuda
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onAbrirDemo?.("/configuracoes?secao=privacidade")
                    }
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Termos
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onAbrirDemo?.("/configuracoes?secao=privacidade")
                    }
                    className="min-h-[40px] py-1.5 inline-flex items-center hover:text-ink transition-colors text-left"
                  >
                    Privacidade
                  </button>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        {/* Linha divisória nítida e Copyright com alto contraste em ambos os temas */}
        <div className="mt-7 sm:mt-12 pt-4 sm:pt-5 border-t border-slate-900/20 dark:border-white/25 flex flex-col sm:flex-row sm:items-center justify-end gap-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-100/95 dark:drop-shadow-[0_1px_10px_rgba(6,12,24,0.85)]">
          <p className="text-left sm:text-right">
            Norteia MEI © 2026. Todos os direitos reservados.
          </p>
        </div>
      </div>

      {/* Aviso minimalista fora do editorialRef para manter o cálculo de 100vh exato */}
      <AnimatePresence initial={false}>
        {!isOpen && (
          <motion.div
            key="footer-discovery-trigger"
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.28,
              ease: EASE_OUT_EXPO,
            }}
            className="relative z-20 overflow-hidden"
          >
            <div className="max-w-7xl mx-auto px-6 lg:px-12 pt-1 pb-6 flex justify-center">
              <button
                type="button"
                onClick={abrirHorizonte}
                className="group min-h-[44px] px-2 py-2 inline-flex flex-col items-center gap-1.5 text-sm sm:text-base font-medium tracking-wide text-slate-800 hover:text-slate-950 dark:text-white/95 dark:hover:text-white dark:drop-shadow-[0_0_12px_rgba(56,189,248,0.28)] opacity-90 hover:opacity-100 transition-all duration-300 cursor-pointer"
              >
                <span className="relative inline-block">
                  <span>Continue deslizando para explorar o horizonte</span>
                  {!prefersReducedMotion && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ backgroundPosition: ["-120% 0%", "220% 0%"] }}
                      transition={{
                        duration: 3.2,
                        repeat: Infinity,
                        repeatDelay: 1.4,
                        ease: "easeInOut",
                      }}
                      className="pointer-events-none absolute inset-0 bg-clip-text text-transparent"
                      style={{
                        backgroundImage:
                          "linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.85) 50%, transparent 70%)",
                        backgroundSize: "200% 100%",
                      }}
                    >
                      Continue deslizando para explorar o horizonte
                    </motion.span>
                  )}
                </span>

                <span
                  aria-hidden="true"
                  className="w-px h-2.5 bg-gradient-to-b from-slate-800/40 to-transparent dark:from-sky-300/60 dark:to-transparent"
                />

                <motion.span
                  aria-hidden="true"
                  animate={
                    prefersReducedMotion ? undefined : { y: [0, 5, 0] }
                  }
                  transition={
                    prefersReducedMotion
                      ? undefined
                      : {
                          duration: 2.1,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }
                  }
                  className="inline-flex items-center"
                >
                  <ChevronsDown className="w-4 h-4 text-slate-700 group-hover:text-slate-950 dark:text-sky-200/90 dark:group-hover:text-white transition-colors" />
                </motion.span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Área expansível transparente que abre o palco panorâmico do canvas abaixo do editorial */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={
          prefersReducedMotion
            ? { height: spacerHeight }
            : { height: isOpen ? spacerHeight : 0 }
        }
        transition={{
          duration: prefersReducedMotion ? 0 : 0.72,
          ease: EASE_OUT_EXPO,
        }}
        className="relative z-10 w-full pointer-events-none select-none overflow-hidden"
      />
    </footer>
  );
}
