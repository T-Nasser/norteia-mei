import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  Gauge,
  LogIn,
  Sparkles,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react";
import { StatusChip, ThemeToggle } from "@/components/ui";
import { useStore } from "@/data/store";
import { useToast } from "@/components/Toast";
import { fiscalConfig } from "@/data/fiscalConfig";
import {
  EXEMPLOS_PRECO_CERTO,
  calcularPrecoCerto,
} from "@/features/precoCerto/calcPrecoCerto";
import { money } from "@/lib/format";
import { dur, ease } from "@/lib/motion";
import { LandingDetails } from "./LandingDetails";
import { HeroAuroraBackdrop } from "./HeroAuroraBackdrop";
import { CompassScrollHud } from "./CompassScrollHud";

const EXEMPLO_SLIDE_PRECO = calcularPrecoCerto(EXEMPLOS_PRECO_CERTO.A);
const VALOR_DAS_SERVICOS =
  fiscalConfig.salarioMinimo * fiscalConfig.aliquotaINSS +
  fiscalConfig.adicionalISS;
const PCT_EXEMPLO_LIMITE = 0.6;
const FATURADO_EXEMPLO = Math.round(
  fiscalConfig.limiteAnual * PCT_EXEMPLO_LIMITE,
);
const LIVRE_EXEMPLO = fiscalConfig.limiteAnual - FATURADO_EXEMPLO;
const PCT_LIVRE_EXEMPLO = Math.round((1 - PCT_EXEMPLO_LIMITE) * 100);
const PCT_ZONA_ATENCAO = Math.round(fiscalConfig.zonas.atencao * 100);
const PCT_INSS = Math.round(fiscalConfig.aliquotaINSS * 100);
const RITMO_SEGURO_EXEMPLO = Math.round(LIVRE_EXEMPLO / 6);

const TEMPO_INTRO_MS = 7500;
const TEMPO_TROCA_CARDEAL_MS = 11000;

const COMPASS_DIAL_TICKS = Array.from({ length: 24 }, (_, idx) => idx * 15);

const CARDINAL_ORDER = ["north", "east", "south", "west"];

const CARDINAL_CONFIGS = {
  north: {
    id: "limite",
    sigla: "N",
    nome: "Norte (N)",
    titulo: "Termômetro do Teto Anual",
    angulo: 0,
    abaSimulador: "das",
    ctaSimulador: "Simular teto anual agora",
    explicacao: `Acompanhe o faturamento acumulado em relação ao limite anual de ${money(fiscalConfig.limiteAnual)} em linguagem clara. Você enxerga seu ritmo mensal antes de encostar na faixa de atenção e evita surpresas no fechamento do ano.`,
    bullets: [
      `Saldo livre atualizado em reais e percentual para o limite de ${money(fiscalConfig.limiteAnual)} (ou teto proporcional se abriu o MEI no ano).`,
      `Alertas preventivos automáticos antes da zona de atenção (${PCT_ZONA_ATENCAO}%) sem bloquear sua rotina.`,
      "Visão mensal consolidada que deixa o resumo da Declaração Anual (DASN) pronto até maio.",
    ],
    rotateX: 18,
    rotateY: 0,
    rotateZ: 0,
    glowVar: "rgb(var(--pos) / 0.16)",
    accentTone: "pos",
    Icon: TrendingUp,
  },
  east: {
    id: "das",
    sigla: "L",
    nome: "Leste (L)",
    titulo: "Guia DAS do mês",
    angulo: 90,
    abaSimulador: "das",
    ctaSimulador: "Simular guia DAS e teto",
    explicacao: `Saiba o valor exato da sua contribuição mensal (INSS de ${PCT_INSS}% + adicional da atividade) antes do vencimento todo dia ${fiscalConfig.diaVencimentoDAS}, sem precisar caçar links em portais diferentes.`,
    bullets: [
      "Valor previsto da guia discriminado entre previdência e imposto municipal ou estadual.",
      "Cópia do CNPJ em um toque e passo a passo direto para emitir a guia no portal oficial.",
      "Histórico de comprovantes pagos e exportação de lembretes .ics para a agenda do celular.",
    ],
    rotateX: 0,
    rotateY: 18,
    rotateZ: 3,
    glowVar: "rgb(var(--accent) / 0.16)",
    accentTone: "accent",
    Icon: CalendarCheck2,
  },
  south: {
    id: "preco-certo",
    sigla: "S",
    nome: "Sul (S)",
    titulo: "Preço certo, sem prejuízo",
    angulo: 180,
    abaSimulador: "preco",
    ctaSimulador: "Simular Preço Certo",
    explicacao:
      "Pare de chutar valor no olho. Em 4 passos simples você soma custos, tempo de produção e taxas de pagamento para cobrar um preço que realmente deixe lucro.",
    bullets: [
      "Cálculo transparente de material, mão de obra, taxas de maquininha ou entrega e margem desejada.",
      "Mostra o preço mínimo para empatar custos e o preço sugerido para proteger seu ganho real.",
      "Comparação imediata com quanto você cobra hoje antes de enviar um orçamento ao cliente.",
    ],
    rotateX: -18,
    rotateY: 0,
    rotateZ: 0,
    glowVar: "rgb(var(--pos) / 0.15)",
    accentTone: "pos",
    Icon: Calculator,
  },
  west: {
    id: "caixa",
    sigla: "O",
    nome: "Oeste (O)",
    titulo: "Resultado do mês",
    angulo: 270,
    abaSimulador: "balcao",
    ctaSimulador: "Testar recibo e extrato",
    explicacao:
      "Registre vendas e despesas do dia a dia em segundos, gere recibos em PDF direto para o WhatsApp e saiba o que realmente sobrou no mês sem abrir planilhas.",
    bullets: [
      "Lançamentos rápidos em PIX, dinheiro ou cartão com totais claros de entradas e saídas.",
      "Emissão local de recibos em PDF e importação de extratos OFX/CSV direto no navegador.",
      "Separação prática entre o dinheiro da operação e o que pode ser retirado com segurança.",
    ],
    rotateX: 0,
    rotateY: -18,
    rotateZ: -3,
    glowVar: "rgb(var(--accent) / 0.16)",
    accentTone: "accent",
    Icon: Wallet,
  },
};

const SERIES_CAIXA_EXEMPLO = [
  { mes: "Mai", h: 42 },
  { mes: "Jun", h: 65 },
  { mes: "Jul", h: 52 },
  { mes: "Ago", h: 78 },
  { mes: "Set", h: 64 },
  { mes: "Out", h: 92 },
];

/** Cartão de um dos 4 pontos cardeais migrado da antiga vitrine de login. */
function CardinalPillarCard({
  direction,
  active,
  onActivate,
  onExplore,
  onTestarPrecoCerto,
  compact = false,
  showProgress = false,
  isPaused = false,
  onProgressEnd,
}) {
  const cfg = CARDINAL_CONFIGS[direction];
  const isAccent = cfg.accentTone === "accent";

  const cardHighlightStyle = active
    ? {
        borderColor: isAccent
          ? "rgb(var(--accent) / 0.5)"
          : "rgb(var(--pos) / 0.5)",
        boxShadow: "var(--card-highlight), var(--card-glow)",
      }
    : undefined;

  const abrirDetalhes = () => {
    if (onExplore) onExplore(direction);
    else onActivate(direction);
  };

  const hoverAccentClass = isAccent
    ? "hover:border-accent/60 hover:shadow-[0_0_24px_rgb(var(--accent)/0.16)]"
    : "hover:border-pos/60 hover:shadow-[0_0_24px_rgb(var(--pos)/0.16)]";

  return (
    <article
      onMouseEnter={() => onActivate(direction)}
      onClick={abrirDetalhes}
      style={cardHighlightStyle}
      className={`card group cursor-pointer relative overflow-hidden text-left transition-[transform,border-color,box-shadow,opacity] duration-300 select-none ${
        compact ? "p-3.5 sm:p-4" : "p-3 xl:p-3.5"
      } ${hoverAccentClass} ${
        active
          ? "-translate-y-0.5 hover:-translate-y-1"
          : "hover:-translate-y-1 opacity-95 hover:opacity-100"
      }`}
    >
      {direction === "north" && (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="icon-tile w-8 h-8 shrink-0 bg-pos-soft text-pos">
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-pos">
                    {cfg.nome}
                  </span>
                  <h2 className="text-body font-semibold text-ink truncate">
                    {cfg.titulo}
                  </h2>
                </div>
                <p className="text-aux text-ink3 num">
                  Limite legal: {money(fiscalConfig.limiteAnual)} / ano
                </p>
              </div>
            </div>
            <StatusChip tone="pos" className="shrink-0">
              Zona segura
            </StatusChip>
          </div>

          <div className="flex items-baseline justify-between gap-2 flex-wrap num">
            <span className="text-[20px] leading-[26px] font-semibold text-ink">
              {money(FATURADO_EXEMPLO)}
            </span>
            <span className="text-aux text-pos font-medium">
              {PCT_LIVRE_EXEMPLO}% livre ({money(LIVRE_EXEMPLO)})
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Progresso ilustrativo do faturamento em relação ao teto anual"
            aria-valuenow={Math.round(PCT_EXEMPLO_LIMITE * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full rounded-full bg-sunken overflow-hidden relative"
          >
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 w-0.5 bg-surface z-10"
              style={{ left: `${PCT_ZONA_ATENCAO}%` }}
            />
            <div
              className="h-full rounded-full bg-pos transition-all duration-500"
              style={{ width: `${Math.round(PCT_EXEMPLO_LIMITE * 100)}%` }}
            />
          </div>

          <div className="pt-1.5 border-t border-line flex items-center justify-between gap-2 text-aux text-ink2">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Gauge
                className="w-3.5 h-3.5 text-pos shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                Simule vendas até dezembro sem estourar o teto
              </span>
            </span>
            <span className="font-semibold text-ink num shrink-0">
              {money(RITMO_SEGURO_EXEMPLO)}/mês
            </span>
          </div>
        </div>
      )}

      {direction === "east" && (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="icon-tile w-8 h-8 shrink-0">
                <CalendarCheck2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-accent block leading-none mb-0.5">
                  {cfg.nome}
                </span>
                <h2 className="text-body font-semibold text-ink truncate">
                  {cfg.titulo}
                </h2>
              </div>
            </div>
            <StatusChip tone="warn" className="shrink-0">
              Vence dia {fiscalConfig.diaVencimentoDAS}
            </StatusChip>
          </div>

          <p className="text-aux text-ink3 num leading-snug">
            Aposentadoria (INSS de {PCT_INSS}%) + imposto da atividade
            (ISS/ICMS)
          </p>

          <div className="rounded-ctl bg-sunken/70 p-2.5 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <p className="text-[11px] text-ink3">Valor esperado da guia</p>
              <p className="text-card font-semibold text-ink num">
                {money(VALOR_DAS_SERVICOS)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-ctl bg-surface px-2.5 py-1 text-aux font-medium text-ink border border-line">
              <CheckCircle2
                className="w-3.5 h-3.5 text-pos"
                aria-hidden="true"
              />
              Passo a passo oficial
            </span>
          </div>

          <p className="text-aux text-ink2 leading-relaxed">
            Copie seu CNPJ com um toque e siga o passo a passo oficial sem
            sustos.
          </p>
        </div>
      )}

      {direction === "south" && (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="icon-tile w-8 h-8 shrink-0 bg-pos-soft text-pos">
                <Calculator className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-pos">
                    {cfg.nome}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                    Novo
                  </span>
                  <h2 className="text-body font-semibold text-ink truncate">
                    {cfg.titulo}
                  </h2>
                </div>
                <p className="text-aux text-ink3 truncate">
                  {EXEMPLOS_PRECO_CERTO.A.nome} · Material + mão de obra + lucro
                </p>
              </div>
            </div>
            <StatusChip tone="pos" className="num shrink-0">
              Lucro de {EXEMPLOS_PRECO_CERTO.A.lucro}%
            </StatusChip>
          </div>

          <div className="rounded-ctl bg-sunken/70 p-2 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-[11px] text-ink3">Preço sugerido</p>
              <p className="text-card font-semibold text-ink num">
                {money(EXEMPLO_SLIDE_PRECO.precoSugerido)}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTestarPrecoCerto();
              }}
              className="btn btn-secondary btn-sm hero-cta-glow shrink-0"
            >
              <Sparkles
                className="w-3.5 h-3.5 text-accent"
                aria-hidden="true"
              />
              <span>Testar o Preço Certo</span>
            </button>
          </div>

          <p className="text-aux text-ink2 num leading-relaxed">
            Preço mínimo {money(EXEMPLO_SLIDE_PRECO.precoMinimo)}: descubra em 4
            passos quanto cobrar sem prejuízo.
          </p>
        </div>
      )}

      {direction === "west" && (
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="icon-tile w-8 h-8 shrink-0">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-accent block leading-none mb-0.5">
                  {cfg.nome}
                </span>
                <h2 className="text-body font-semibold text-ink truncate">
                  {cfg.titulo}
                </h2>
              </div>
            </div>
            <StatusChip tone="pos" className="num shrink-0">
              +{money(3620)}
            </StatusChip>
          </div>

          <p className="text-aux text-ink3 leading-snug">
            O que entrou e saiu, sem termos contábeis
          </p>

          <div
            aria-hidden="true"
            className="rounded-ctl bg-sunken/60 px-2.5 py-2 space-y-1"
          >
            <div className="flex items-end justify-between gap-1.5 h-12 pt-1">
              {SERIES_CAIXA_EXEMPLO.map(({ mes, h }) => (
                <div
                  key={mes}
                  className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                >
                  <div className="w-full flex items-end justify-center gap-0.5 h-9">
                    <div
                      style={{ height: `${h}%` }}
                      className="w-2 rounded-t-[2px] bg-pos"
                    />
                    <div
                      style={{
                        height: `${Math.max(20, Math.round(h * 0.35))}%`,
                      }}
                      className="w-2 rounded-t-[2px] bg-warn/85"
                    />
                  </div>
                  <span className="text-[10px] text-ink3 leading-none">
                    {mes}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-aux text-ink2 leading-relaxed">
            Vendas (PIX, dinheiro ou cartão), recibos em PDF e extratos direto
            no navegador.
          </p>
        </div>
      )}

      <div className="mt-1.5 flex items-center justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            abrirDetalhes();
          }}
          className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors rounded px-1 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            active
              ? isAccent
                ? "text-accent"
                : "text-pos"
              : "text-ink3 group-hover:text-accent"
          }`}
        >
          <span>Explorar</span>
          <ArrowRight
            className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </button>
      </div>

      {active && showProgress && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-sunken/70 overflow-hidden"
        >
          <span
            key={direction}
            onAnimationEnd={onProgressEnd}
            className={`block h-full w-full origin-left ${
              isAccent ? "bg-accent/70" : "bg-pos/70"
            }`}
            style={{
              animation: `pilarProgress ${TEMPO_TROCA_CARDEAL_MS}ms linear forwards`,
              animationPlayState: isPaused ? "paused" : "running",
            }}
          />
        </div>
      )}
    </article>
  );
}

/**
 * Página inicial de apresentação do Norteia MEI com bússola 3D interativa nos 4 pontos cardeais,
 * rolagem em paralaxe e introdução dinâmica às funcionalidades do sistema.
 */
export function LandingPage() {
  const { verDemonstracao } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const heroRef = useRef(null);
  const compassWrapperRef = useRef(null);
  const touchGestureRef = useRef(null);
  const continuousHeadingRef = useRef(null);
  const lastCardinalHeadingRef = useRef(null);
  const tiltRafRef = useRef(null);
  const gyroRafRef = useRef(null);
  const scrollAnimRafRef = useRef(null);

  useEffect(() => {
    return () => {
      if (tiltRafRef.current) cancelAnimationFrame(tiltRafRef.current);
      if (gyroRafRef.current) cancelAnimationFrame(gyroRafRef.current);
      if (scrollAnimRafRef.current) {
        cancelAnimationFrame(scrollAnimRafRef.current);
        document.documentElement.style.scrollSnapType = "";
      }
    };
  }, []);

  const [faseHero, setFaseHero] = useState("intro");
  const [heroFlipping, setHeroFlipping] = useState(false);
  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    setHeroFlipping(true);
    const id = window.setTimeout(() => setHeroFlipping(false), 600);
    return () => window.clearTimeout(id);
  }, [faseHero, prefersReducedMotion]);
  const [direcaoAtiva, setDirecaoAtiva] = useState("north");
  const [modoDetalhe, setModoDetalhe] = useState(false);
  const [abaSimulador, setAbaSimulador] = useState("preco");
  const [pausado, setPausado] = useState(false);

  const introCompassRef = useRef(null);
  const mobileCompassRef = useRef(null);
  const westCardRef = useRef(null);
  const eastCardRef = useRef(null);

  // Ângulo contínuo e vetor de inclinação da bússola compartilhados sem re-renders com Halo Solar, Parélio e Nuvens (Modo Claro)
  const compassBaseAngleRef = useRef(0);
  const compassRotationRaw = useMotionValue(0);
  const compassRotation = useSpring(compassRotationRaw, {
    stiffness: 64,
    damping: 20,
    mass: 0.55,
  });
  const compassTiltXRaw = useMotionValue(0);
  const compassTiltYRaw = useMotionValue(-0.3);
  const compassTiltX = useSpring(compassTiltXRaw, {
    stiffness: 90,
    damping: 22,
    mass: 0.45,
  });
  const compassTiltY = useSpring(compassTiltYRaw, {
    stiffness: 90,
    damping: 22,
    mass: 0.45,
  });

  const getCardinalTiltVector = useCallback((dir) => {
    if (dir === "east") return { x: 0.45, y: 0 };
    if (dir === "west") return { x: -0.45, y: 0 };
    if (dir === "south") return { x: 0, y: 0.3 };
    return { x: 0, y: -0.3 };
  }, []);

  useEffect(() => {
    const target = CARDINAL_CONFIGS[direcaoAtiva]?.angulo ?? 0;
    const prev = compassBaseAngleRef.current;
    const wrapped = ((prev % 360) + 360) % 360;
    const delta = ((target - wrapped + 540) % 360) - 180;
    const next = prev + (delta === -180 ? 180 : delta);
    compassBaseAngleRef.current = next;
    compassRotationRaw.set(next);
    const vec = getCardinalTiltVector(direcaoAtiva);
    compassTiltXRaw.set(vec.x);
    compassTiltYRaw.set(vec.y);
  }, [
    direcaoAtiva,
    compassRotationRaw,
    compassTiltXRaw,
    compassTiltYRaw,
    getCardinalTiltVector,
  ]);

  const mostrarBussola = useCallback(() => {
    setHeroFlipping(true);
    setFaseHero("bussola");
  }, []);

  useEffect(() => {
    if (!modoDetalhe || typeof window === "undefined") return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setModoDetalhe(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modoDetalhe]);

  useEffect(() => {
    if (faseHero !== "intro") return undefined;

    if (typeof window !== "undefined" && window.scrollY > 40) {
      setFaseHero("bussola");
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setFaseHero("bussola");
    }, TEMPO_INTRO_MS);

    const handleScrollPastIntro = () => {
      if (window.scrollY > 40) {
        setFaseHero("bussola");
      }
    };

    window.addEventListener("scroll", handleScrollPastIntro, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", handleScrollPastIntro);
    };
  }, [faseHero]);
  const [hoveringCompass, setHoveringCompass] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 1024px)").matches
      : true,
  );
  const [tiltOverride, setTiltOverride] = useState(null);
  const [escutarGyro, setEscutarGyro] = useState(false);
  const [gyroAtivo, setGyroAtivo] = useState(false);
  const [gyroTilt, setGyroTilt] = useState(null);
  const [precisaPermissaoGyro, setPrecisaPermissaoGyro] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof DeviceOrientationEvent !== "undefined" &&
      typeof DeviceOrientationEvent.requestPermission === "function",
  );

  // Parallax bidirecional com inércia suave (descida e subida) na Dobra 1
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const smoothHeroScroll = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 24,
    mass: 0.3,
  });

  const compassParallaxY = useTransform(
    smoothHeroScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 68],
  );
  const compassParallaxScale = useTransform(
    smoothHeroScroll,
    [0, 1],
    prefersReducedMotion ? [1, 1] : [1, 0.92],
  );
  const compassParallaxOpacity = useTransform(
    smoothHeroScroll,
    [0, 0.85, 1],
    prefersReducedMotion ? [1, 1, 1] : [1, 0.72, 0.35],
  );
  const cardsParallaxY = useTransform(
    smoothHeroScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 26],
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const rotacaoPausada =
    pausado ||
    hoveringCompass ||
    gyroAtivo ||
    modoDetalhe ||
    prefersReducedMotion;

  const avancarDirecao = useCallback(() => {
    setDirecaoAtiva((prev) => {
      const idx = CARDINAL_ORDER.indexOf(prev);
      return CARDINAL_ORDER[(idx + 1) % CARDINAL_ORDER.length];
    });
  }, []);

  const processarOrientacao = useCallback(
    (e) => {
      if (prefersReducedMotion) return;
      let heading = null;
      if (
        typeof e.webkitCompassHeading === "number" &&
        !Number.isNaN(e.webkitCompassHeading)
      ) {
        heading = e.webkitCompassHeading;
      } else if (typeof e.alpha === "number" && !Number.isNaN(e.alpha)) {
        heading = (360 - e.alpha) % 360;
      }
      if (heading === null) return;

      setGyroAtivo(true);

      if (continuousHeadingRef.current === null) {
        continuousHeadingRef.current = heading;
      } else {
        const prevWrapped = ((continuousHeadingRef.current % 360) + 360) % 360;
        const delta = ((heading - prevWrapped + 540) % 360) - 180;
        continuousHeadingRef.current += delta;
      }

      const beta = typeof e.beta === "number" ? e.beta : 45;
      const gamma = typeof e.gamma === "number" ? e.gamma : 0;
      const rotateX = Math.max(-16, Math.min(16, (beta - 45) * -0.35));
      const rotateY = Math.max(-16, Math.min(16, gamma * 0.4));

      const nextTilt = {
        rotateX: Number(rotateX.toFixed(2)),
        rotateY: Number(rotateY.toFixed(2)),
        rotateZ: Number((-continuousHeadingRef.current).toFixed(2)),
        scale: 1.03,
      };
      if (!gyroRafRef.current) {
        gyroRafRef.current = requestAnimationFrame(() => {
          gyroRafRef.current = null;
          setGyroTilt(nextTilt);
        });
      }
      compassRotationRaw.set(-continuousHeadingRef.current);
      compassTiltXRaw.set(Math.max(-1, Math.min(1, gamma / 45)));
      compassTiltYRaw.set(Math.max(-1, Math.min(1, (beta - 45) / 45)));

      if (lastCardinalHeadingRef.current === null) {
        lastCardinalHeadingRef.current = heading;
      } else {
        const diffFromLast = Math.abs(
          ((heading - lastCardinalHeadingRef.current + 540) % 360) - 180,
        );
        if (diffFromLast >= 18) {
          lastCardinalHeadingRef.current = heading;
          if (heading >= 315 || heading < 45) setDirecaoAtiva("north");
          else if (heading >= 45 && heading < 135) setDirecaoAtiva("east");
          else if (heading >= 135 && heading < 225) setDirecaoAtiva("south");
          else setDirecaoAtiva("west");
        }
      }
    },
    [prefersReducedMotion],
  );

  // Ativa o giroscópio automaticamente em dispositivos móveis que não exigem permissão explícita (ex.: Android)
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof DeviceOrientationEvent === "undefined"
    )
      return;
    const isTouchDevice =
      window.matchMedia?.("(pointer: coarse)").matches ||
      "ontouchstart" in window;
    if (!isTouchDevice) return;
    if (typeof DeviceOrientationEvent.requestPermission !== "function") {
      setEscutarGyro(true);
    }
  }, []);

  useEffect(() => {
    if (!escutarGyro || prefersReducedMotion) return undefined;
    const hasAbsolute = "ondeviceorientationabsolute" in window;
    const eventName = hasAbsolute
      ? "deviceorientationabsolute"
      : "deviceorientation";
    window.addEventListener(eventName, processarOrientacao, true);
    return () =>
      window.removeEventListener(eventName, processarOrientacao, true);
  }, [escutarGyro, prefersReducedMotion, processarOrientacao]);

  const ativarGiroscopio = async () => {
    if (typeof DeviceOrientationEvent === "undefined") return;
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res === "granted") {
          setPrecisaPermissaoGyro(false);
          setEscutarGyro(true);
        } else {
          toast(
            "Permissão do sensor de movimento recusada no navegador.",
            "info",
          );
        }
      } catch {
        toast(
          "Não foi possível acessar o giroscópio neste dispositivo.",
          "info",
        );
      }
    } else {
      setEscutarGyro(true);
    }
  };

  const ativarDirecao = useCallback((dir) => {
    if (CARDINAL_CONFIGS[dir]) {
      setDirecaoAtiva(dir);
    }
  }, []);

  const abrirDetalheCardeal = useCallback((dir) => {
    if (CARDINAL_CONFIGS[dir]) {
      setDirecaoAtiva(dir);
      setModoDetalhe(true);
    }
  }, []);

  const fecharDetalheCardeal = useCallback(() => {
    setModoDetalhe(false);
  }, []);

  const irParaSimulador = useCallback(
    (abaId) => {
      if (abaId) setAbaSimulador(abaId);
      const targetEl = document.getElementById("secao-simulador");
      if (!targetEl) return;
      targetEl.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    },
    [prefersReducedMotion],
  );

  const atualizarInclinacaoBussola = (clientX, clientY, targetEl) => {
    if (prefersReducedMotion || !targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const deltaX = Math.max(
      -1,
      Math.min(1, (clientX - centerX) / (rect.width / 2)),
    );
    const deltaY = Math.max(
      -1,
      Math.min(1, (clientY - centerY) / (rect.height / 2)),
    );

    const maxTilt = 20;
    const nextTilt = {
      rotateX: Number((-deltaY * maxTilt).toFixed(2)),
      rotateY: Number((deltaX * maxTilt).toFixed(2)),
      rotateZ: Number((deltaX * 3).toFixed(2)),
      scale: 1.05,
    };

    if (!tiltRafRef.current) {
      tiltRafRef.current = requestAnimationFrame(() => {
        tiltRafRef.current = null;
        setTiltOverride(nextTilt);
      });
    }
    compassRotationRaw.set(
      compassBaseAngleRef.current + deltaX * 24 - deltaY * 14,
    );
    compassTiltXRaw.set(deltaX);
    compassTiltYRaw.set(deltaY);

    if (!modoDetalhe) {
      if (Math.abs(deltaY) > Math.abs(deltaX)) {
        if (deltaY < -0.25) ativarDirecao("north");
        else if (deltaY > 0.25) ativarDirecao("south");
      } else if (deltaX > 0.25) {
        ativarDirecao("east");
      } else if (deltaX < -0.25) {
        ativarDirecao("west");
      }
    }
  };

  const handleCompassMouseMove = (e) => {
    atualizarInclinacaoBussola(e.clientX, e.clientY, e.currentTarget);
  };

  const handleCompassMouseLeave = () => {
    if (tiltRafRef.current) {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = null;
    }
    setHoveringCompass(false);
    setPausado(false);
    setTiltOverride(null);
    compassRotationRaw.set(compassBaseAngleRef.current);
    const vec = getCardinalTiltVector(direcaoAtiva);
    compassTiltXRaw.set(vec.x);
    compassTiltYRaw.set(vec.y);
  };

  const handleMobileTouchStart = (e) => {
    if (e.touches.length !== 1) {
      touchGestureRef.current = null;
      return;
    }
    touchGestureRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    setPausado(true);
  };

  const handleMobileTouchEnd = (e) => {
    const start = touchGestureRef.current;
    touchGestureRef.current = null;
    if (!start || e.changedTouches.length === 0) {
      setPausado(false);
      return;
    }
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      setDirecaoAtiva((prev) => {
        const idx = CARDINAL_ORDER.indexOf(prev);
        return dx < 0
          ? CARDINAL_ORDER[(idx + 1) % CARDINAL_ORDER.length]
          : CARDINAL_ORDER[
              (idx - 1 + CARDINAL_ORDER.length) % CARDINAL_ORDER.length
            ];
      });
    }
    setPausado(false);
  };

  const handleMobileTouchCancel = () => {
    touchGestureRef.current = null;
    setPausado(false);
  };

  const abrirDemo = (destino = "/") => {
    verDemonstracao();
    toast(
      destino === "/preco-certo"
        ? "Você está explorando o Preço Certo com dados de exemplo."
        : "Você está explorando o painel com dados de exemplo.",
    );
    navigate(destino);
  };

  const rolarParaConteudo = (e) => {
    e.preventDefault();
    setFaseHero("bussola");
    const targetEl = document.getElementById("conteudo-principal");
    if (!targetEl) return;

    if (prefersReducedMotion) {
      targetEl.scrollIntoView({ behavior: "auto" });
      return;
    }

    if (scrollAnimRafRef.current) {
      cancelAnimationFrame(scrollAnimRafRef.current);
      scrollAnimRafRef.current = null;
    }

    const root = document.documentElement;
    root.style.scrollSnapType = "none";

    const startY = window.scrollY || window.pageYOffset;
    const targetY = targetEl.getBoundingClientRect().top + startY;
    const distance = targetY - startY;
    const duration = 720;
    let startTime = null;

    const cleanup = () => {
      if (scrollAnimRafRef.current) {
        cancelAnimationFrame(scrollAnimRafRef.current);
        scrollAnimRafRef.current = null;
      }
      root.style.scrollSnapType = "";
      window.removeEventListener("wheel", cancelOnUserInput);
      window.removeEventListener("touchstart", cancelOnUserInput);
    };

    const cancelOnUserInput = () => {
      cleanup();
    };

    window.addEventListener("wheel", cancelOnUserInput, {
      passive: true,
      once: true,
    });
    window.addEventListener("touchstart", cancelOnUserInput, {
      passive: true,
      once: true,
    });

    const step = (timestamp) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Curva easeInOutCubic para exibir cada quadro do paralaxe na descida
      const eased =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      window.scrollTo(0, startY + distance * eased);

      if (progress < 1) {
        scrollAnimRafRef.current = requestAnimationFrame(step);
      } else {
        cleanup();
      }
    };

    scrollAnimRafRef.current = requestAnimationFrame(step);
  };

  const activeConfig = CARDINAL_CONFIGS[direcaoAtiva] || CARDINAL_CONFIGS.north;
  const activeTilt = prefersReducedMotion
    ? { rotateX: 0, rotateY: 0, rotateZ: 0, scale: 1 }
    : (hoveringCompass && tiltOverride) ||
      (gyroAtivo && gyroTilt
        ? gyroTilt
        : {
            rotateX: activeConfig.rotateX,
            rotateY: activeConfig.rotateY,
            rotateZ: activeConfig.rotateZ,
            scale: 1.03,
          });

  const isDetailVertical = direcaoAtiva === "north" || direcaoAtiva === "south";
  const detailFlexDir =
    direcaoAtiva === "north"
      ? "flex-col"
      : direcaoAtiva === "south"
        ? "flex-col-reverse"
        : direcaoAtiva === "east"
          ? "flex-row-reverse"
          : "flex-row";

  return (
    <div className="min-h-screen bg-page text-ink overflow-x-hidden">
      {/* =====================================================================
          DOBRA 1: PALCO DA BÚSSOLA MONUMENTAL 3D + 4 CARDS CARDEAIS
         ===================================================================== */}
      <section
        ref={heroRef}
        id="hero-compass-stage"
        onMouseEnter={() => setPausado(true)}
        onMouseLeave={() => setPausado(false)}
        className={`mobile-snap-section relative w-full min-h-[100dvh] ${
          modoDetalhe ? "lg:min-h-[100dvh]" : "lg:h-[100dvh] lg:min-h-[640px]"
        } flex flex-col justify-between items-center overflow-hidden px-4 sm:px-6 lg:px-8 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))]`}
      >
        {/* Fundo vivo cinematográfico contínuo compartilhado entre Tela 1 e Tela 2 */}
        <HeroAuroraBackdrop
          scrollProgress={smoothHeroScroll}
          compassRotation={compassRotation}
          compassTiltX={compassTiltX}
          compassTiltY={compassTiltY}
          faseHero={faseHero}
          modoDetalhe={modoDetalhe}
          isDesktop={isDesktop}
          introCompassRef={introCompassRef}
          desktopCompassRef={compassWrapperRef}
          mobileCompassRef={mobileCompassRef}
          westCardRef={westCardRef}
          eastCardRef={eastCardRef}
          prefersReducedMotion={prefersReducedMotion}
        />

        {/* Header superior — oculto na introdução, surge com movimento ao virar para a bússola */}
        <AnimatePresence>
          {faseHero === "bussola" && (
            <motion.header
              key="hero-header"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -44, scale: 0.97 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0.16 } }
                  : {
                      opacity: 0,
                      y: -24,
                      transition: { duration: 0.24, ease },
                    }
              }
              transition={{
                duration: prefersReducedMotion ? 0.2 : 0.72,
                delay: prefersReducedMotion ? 0 : 0.45,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="relative z-30 w-full max-w-7xl mx-auto flex items-center justify-between gap-3 py-0.5 shrink-0"
            >
              <Link
                to="/"
                onClick={(e) => {
                  if (faseHero === "bussola" && window.scrollY < 40) {
                    e.preventDefault();
                    setFaseHero("intro");
                  }
                }}
                aria-label="Norteia MEI — Início"
                className="inline-flex items-center select-none shrink-0"
              >
                <img
                  src="/brand/logo-full-light.png"
                  alt="Norteia MEI"
                  className="block dark:hidden h-10 sm:h-12 md:h-[52px] w-auto max-w-[135px] sm:max-w-none object-contain opacity-90"
                />
                <img
                  src="/brand/logo-full-dark.png"
                  alt="Norteia MEI"
                  className="hidden dark:block h-10 sm:h-12 md:h-[52px] w-auto max-w-[135px] sm:max-w-none object-contain opacity-95"
                />
              </Link>

              <nav
                aria-label="Acesso e exploração"
                className="flex items-center gap-2 sm:gap-2.5"
              >
                {/* <button
                  type="button"
                  onClick={() => abrirDemo("/")}
                  className="btn btn-ghost btn-sm hidden sm:inline-flex items-center gap-1.5"
                >
                  <Sparkles
                    className="w-3.5 h-3.5 text-accent"
                    aria-hidden="true"
                  />
                  <span>Testar exemplo</span>
                </button> */}

                <Link
                  to="/entrar?aba=criar"
                  className="btn btn-secondary btn-sm hero-cta-glow hidden sm:inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Criar conta</span>
                </Link>

                <Link
                  to="/entrar"
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Entrar</span>
                </Link>

                <ThemeToggle />
              </nav>
            </motion.header>
          )}
        </AnimatePresence>

        {/* Silhuetas discretas no canto inferior durante a introdução, antecipando a bússola e os cards do verso */}
        <AnimatePresence>
          {faseHero === "intro" && (
            <motion.div
              key="intro-bottom-silhouette"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease }}
              className="pointer-events-none absolute inset-0 overflow-hidden z-10"
            >
              {/* Silhueta monumental de rosa dos ventos no canto inferior direito */}
              <svg
                viewBox="0 0 400 400"
                className="absolute -right-24 -bottom-28 sm:-right-14 sm:-bottom-32 w-[310px] h-[310px] sm:w-[460px] sm:h-[460px] text-ink opacity-[0.0] dark:opacity-[0.08]"
                fill="none"
                stroke="currentColor"
              >
                <circle cx="200" cy="200" r="184" strokeWidth="1.2" />
                <circle
                  cx="200"
                  cy="200"
                  r="152"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <circle cx="200" cy="200" r="106" strokeWidth="1" />
                {COMPASS_DIAL_TICKS.map((deg) => {
                  const isMajor = deg % 90 === 0;
                  const isMid = deg % 45 === 0;
                  return (
                    <line
                      key={deg}
                      x1="200"
                      y1={isMajor ? "12" : isMid ? "18" : "22"}
                      x2="200"
                      y2="30"
                      strokeWidth={isMajor ? "2" : "1"}
                      transform={`rotate(${deg} 200 200)`}
                    />
                  );
                })}
                <line x1="200" y1="36" x2="200" y2="364" strokeWidth="1" />
                <line x1="36" y1="200" x2="364" y2="200" strokeWidth="1" />
                <polygon
                  points="200,48 218,182 352,200 218,218 200,352 182,218 48,200 182,182"
                  strokeWidth="1.2"
                  fill="currentColor"
                  fillOpacity="0.08"
                />
                <polygon
                  points="200,98 210,190 302,200 210,210 200,302 190,210 98,200 190,190"
                  strokeWidth="1"
                  transform="rotate(45 200 200)"
                />
              </svg>

              {/* Silhuetas sutis de cards no canto inferior esquerdo remetendo aos pilares cardeais */}
              <div className="hidden sm:flex items-end gap-3 absolute left-6 lg:left-10 -bottom-6 opacity-[0.0] dark:opacity-[0.075]">
                <div className="w-44 h-24 rounded-card border border-ink bg-surface/40 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-ctl bg-ink/35" />
                    <span className="h-2.5 w-20 rounded-full bg-ink/35" />
                  </div>
                  <span className="block h-2 w-full rounded-full bg-ink/25" />
                  <span className="block h-2 w-2/3 rounded-full bg-ink/20" />
                </div>
                <div className="w-36 h-16 rounded-card border border-ink bg-surface/35 p-3 space-y-2">
                  <span className="block h-2.5 w-16 rounded-full bg-ink/30" />
                  <span className="block h-2 w-full rounded-full bg-ink/20" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Palco Central em 2 fases com giro 3D: Introdução -> Bússola em destaque total */}
        <div
          className={`relative z-20 w-full max-w-7xl mx-auto flex-1 flex flex-col items-center justify-center min-h-0 ${
            faseHero === "bussola" ? "py-0" : "py-2"
          }`}
          style={heroFlipping ? { perspective: "1600px" } : undefined}
        >
          <AnimatePresence mode="wait" initial={false}>
            {faseHero === "intro" ? (
              <motion.div
                key="hero-intro"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.98 }
                }
                animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0, transition: { duration: 0.2 } }
                    : {
                        rotateY: -90,
                        scale: 0.94,
                        opacity: 0,
                        transition: { duration: 0.34, ease: [0.4, 0, 1, 1] },
                      }
                }
                transition={{ duration: 0.38, ease }}
                className="w-full max-w-3xl mx-auto flex flex-col items-center justify-center text-center px-2 sm:px-6 space-y-6 sm:space-y-8"
              >
                {/* Emblema com silhueta de bússola graduada e pontos cardeais */}
                <div
                  ref={introCompassRef}
                  aria-hidden="true"
                  className="relative w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center select-none"
                >
                  {/* Holofote radial suave atrás da bússola do topo */}
                  <div
                    className="pointer-events-none absolute -inset-12 sm:-inset-16 rounded-full blur-3xl opacity-80 dark:opacity-90"
                    style={{
                      background:
                        "radial-gradient(circle, rgb(var(--accent) / 0.24) 0%, rgb(var(--pos) / 0.14) 45%, transparent 72%)",
                    }}
                  />
                  <div
                    className="pointer-events-none absolute inset-1 rounded-full blur-xl opacity-80"
                    style={{
                      background:
                        "radial-gradient(circle, rgb(var(--accent) / 0.26), transparent 70%)",
                    }}
                  />

                  {/* Mostrador graduado com rosa dos ventos em silhueta */}
                  <svg
                    viewBox="0 0 160 160"
                    className="absolute inset-0 w-full h-full text-ink"
                    fill="none"
                  >
                    <circle
                      cx="80"
                      cy="80"
                      r="74"
                      className="stroke-accent/25"
                      strokeWidth="1"
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="56"
                      className="stroke-ink/10"
                      strokeWidth="1"
                    />
                    {COMPASS_DIAL_TICKS.map((deg) => {
                      const isCardinal = deg % 90 === 0;
                      const isDiagonal = deg % 45 === 0;
                      return (
                        <line
                          key={deg}
                          x1="80"
                          y1={isCardinal ? "6" : isDiagonal ? "8" : "10"}
                          x2="80"
                          y2="14"
                          className={
                            isCardinal
                              ? "stroke-accent/70"
                              : isDiagonal
                                ? "stroke-ink3/55"
                                : "stroke-ink3/30"
                          }
                          strokeWidth={isCardinal ? "1.6" : "1"}
                          transform={`rotate(${deg} 80 80)`}
                        />
                      );
                    })}
                    {/* Estrela de 4 pontas da bússola atrás do medalhão */}
                    <polygon
                      points="80,22 86,74 138,80 86,86 80,138 74,86 22,80 74,74"
                      className="fill-accent/10 stroke-accent/35"
                      strokeWidth="1"
                    />
                  </svg>

                  {/* Marcadores cardeais N · L · S · O ao redor do aro (fundo transparente) */}
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[10px] font-bold tracking-wider text-pos leading-none">
                    N
                  </span>
                  <span className="absolute top-1/2 -right-3.5 -translate-y-1/2 text-[10px] font-bold tracking-wider text-accent/85 leading-none">
                    L
                  </span>
                  <span className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 text-[10px] font-bold tracking-wider text-pos/85 leading-none">
                    S
                  </span>
                  <span className="absolute top-1/2 -left-3.5 -translate-y-1/2 text-[10px] font-bold tracking-wider text-accent/85 leading-none">
                    O
                  </span>

                  {/* Medalhão central com a marca */}
                  <div
                    className="relative z-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-surface/95 flex items-center justify-center"
                    style={{
                      border: "1px solid var(--card-border)",
                      boxShadow:
                        "var(--card-highlight), 0 10px 28px rgba(0, 0, 0, 0.22)",
                    }}
                  >
                    <img
                      src="/brand/logo-icon-light.png"
                      alt=""
                      decoding="async"
                      className="block dark:hidden w-14 h-14 sm:w-16 sm:h-16 object-contain opacity-95"
                    />
                    <img
                      src="/brand/logo-icon-dark.png"
                      alt=""
                      decoding="async"
                      className="hidden dark:block w-14 h-14 sm:w-16 sm:h-16 object-contain"
                    />
                  </div>
                </div>

                <img
                  src="/brand/norteia-mei-nome-branco.png"
                  alt=""
                  className="hidden dark:block h-28 w-auto object-contain opacity-95"
                />
                <img
                  src="/brand/norteia-mei-nome.png"
                  alt=""
                  className="block dark:hidden h-28 w-auto object-contain opacity-95"
                />
                <div className="space-y-2 sm:space-y-4">
                  <h1 className="text-[32px] sm:text-[46px] lg:text-[54px] leading-[1.08] font-semibold text-ink tracking-[-0.025em] max-w-[16ch] mx-auto">
                    A Bússola que faltava pro seu MEI.
                  </h1>
                  <p className="text-[15px] sm:text-[19px] leading-relaxed text-ink2 max-w-[46ch] mx-auto">
                    Controle vendas, acerte no preço e mantenha o CNPJ em dia
                    <br />
                    Sem se perder na burocracia.
                  </p>
                </div>

                <div className="flex flex-col items-center gap-3.5 pt-1">
                  {!prefersReducedMotion && (
                    <div
                      aria-hidden="true"
                      className="w-44 sm:w-56 h-[2px] rounded-full bg-sunken overflow-hidden"
                    >
                      <span
                        className="block h-full w-full origin-left bg-accent"
                        style={{
                          animation: `pilarProgress ${TEMPO_INTRO_MS}ms linear forwards`,
                        }}
                      />
                    </div>
                  )}

                  <motion.button
                    type="button"
                    onClick={mostrarBussola}
                    whileHover={
                      prefersReducedMotion ? undefined : { y: -1, scale: 1.01 }
                    }
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: 0.985 }
                    }
                    className="btn btn-secondary hero-cta-glow min-h-[44px] px-5 text-body inline-flex items-center gap-2"
                  >
                    <Compass
                      className="w-4 h-4 text-accent relative z-10"
                      aria-hidden="true"
                    />
                    <span className="relative z-10">
                      Explorar a bússola agora
                    </span>
                  </motion.button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="hero-compass"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { rotateY: 90, scale: 0.94, opacity: 0 }
                }
                animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { rotateY: -90, scale: 0.94, opacity: 0 }
                }
                onAnimationComplete={() => setHeroFlipping(false)}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.2 }
                    : { duration: 0.48, ease: [0.16, 1, 0.3, 1] }
                }
                className={`w-full flex flex-col items-center min-h-0 ${
                  !modoDetalhe
                    ? "lg:flex-1 lg:justify-center"
                    : "justify-center"
                }`}
              >
                <h1 className="sr-only">
                  Norteia MEI — Seu MEI com rumo, sem complicação
                </h1>

                {/* Desktop (lg+): Cruz Cardeal simétrica em torno da Bússola ou Modo Detalhe */}
                <LayoutGroup id="compass-stage-desktop">
                  {!modoDetalhe ? (
                    <div className="hidden lg:flex flex-col items-center justify-center gap-3 xl:gap-4 w-full flex-1">
                      {/* NORTE (N) */}
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, scale: 0.96, y: -10 }
                        }
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0.15 : 0.34,
                          ease,
                        }}
                        style={{ y: cardsParallaxY }}
                        className="w-full max-w-[420px] z-30"
                      >
                        <CardinalPillarCard
                          direction="north"
                          active={direcaoAtiva === "north"}
                          onActivate={ativarDirecao}
                          onExplore={abrirDetalheCardeal}
                          onTestarPrecoCerto={() => irParaSimulador("preco")}
                          showProgress={
                            !prefersReducedMotion && faseHero === "bussola"
                          }
                          isPaused={rotacaoPausada}
                          onProgressEnd={isDesktop ? avancarDirecao : undefined}
                        />
                      </motion.div>

                      {/* LINHA CENTRAL: OESTE (O) — BÚSSOLA 3D — LESTE (L) */}
                      <div className="flex items-center justify-center gap-4 xl:gap-8 w-full">
                        <motion.div
                          ref={westCardRef}
                          initial={
                            prefersReducedMotion
                              ? false
                              : { opacity: 0, scale: 0.96, x: -12 }
                          }
                          animate={{ opacity: 1, scale: 1, x: 0 }}
                          transition={{
                            duration: prefersReducedMotion ? 0.15 : 0.34,
                            ease,
                          }}
                          style={{ y: cardsParallaxY }}
                          className="flex-1 min-w-0 z-30"
                        >
                          <CardinalPillarCard
                            direction="west"
                            active={direcaoAtiva === "west"}
                            onActivate={ativarDirecao}
                            onExplore={abrirDetalheCardeal}
                            onTestarPrecoCerto={() => irParaSimulador("preco")}
                            showProgress={
                              !prefersReducedMotion && faseHero === "bussola"
                            }
                            isPaused={rotacaoPausada}
                            onProgressEnd={
                              isDesktop ? avancarDirecao : undefined
                            }
                          />
                        </motion.div>

                        {/* Bússola 3D Tátil (Desktop) */}
                        <motion.div
                          layoutId="compass-orb-desktop"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.15 }
                              : { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
                          }
                          className="shrink-0 z-20"
                        >
                          <motion.div
                            style={{
                              y: compassParallaxY,
                              scale: compassParallaxScale,
                              opacity: compassParallaxOpacity,
                            }}
                          >
                            <CompassStage
                              wrapperRef={compassWrapperRef}
                              direcaoAtiva={direcaoAtiva}
                              activeConfig={activeConfig}
                              activeTilt={activeTilt}
                              isInteracting={Boolean(tiltOverride)}
                              onActivate={ativarDirecao}
                              onMouseEnter={() => setHoveringCompass(true)}
                              onMouseMove={handleCompassMouseMove}
                              onMouseLeave={handleCompassMouseLeave}
                              sizeClass="w-[clamp(245px,33dvh,380px)] h-[clamp(245px,33dvh,380px)]"
                            />
                          </motion.div>
                        </motion.div>

                        <motion.div
                          ref={eastCardRef}
                          initial={
                            prefersReducedMotion
                              ? false
                              : { opacity: 0, scale: 0.96, x: 12 }
                          }
                          animate={{ opacity: 1, scale: 1, x: 0 }}
                          transition={{
                            duration: prefersReducedMotion ? 0.15 : 0.34,
                            ease,
                          }}
                          style={{ y: cardsParallaxY }}
                          className="flex-1 min-w-0 z-30"
                        >
                          <CardinalPillarCard
                            direction="east"
                            active={direcaoAtiva === "east"}
                            onActivate={ativarDirecao}
                            onExplore={abrirDetalheCardeal}
                            onTestarPrecoCerto={() => irParaSimulador("preco")}
                            showProgress={
                              !prefersReducedMotion && faseHero === "bussola"
                            }
                            isPaused={rotacaoPausada}
                            onProgressEnd={
                              isDesktop ? avancarDirecao : undefined
                            }
                          />
                        </motion.div>
                      </div>

                      {/* SUL (S) */}
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, scale: 0.96, y: 10 }
                        }
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0.15 : 0.34,
                          ease,
                        }}
                        style={{ y: cardsParallaxY }}
                        className="w-full max-w-[420px] z-30"
                      >
                        <CardinalPillarCard
                          direction="south"
                          active={direcaoAtiva === "south"}
                          onActivate={ativarDirecao}
                          onExplore={abrirDetalheCardeal}
                          onTestarPrecoCerto={() => irParaSimulador("preco")}
                          showProgress={
                            !prefersReducedMotion && faseHero === "bussola"
                          }
                          isPaused={rotacaoPausada}
                          onProgressEnd={isDesktop ? avancarDirecao : undefined}
                        />
                      </motion.div>
                    </div>
                  ) : (
                    <div
                      className={`hidden lg:flex items-center justify-center w-full max-w-6xl mx-auto ${
                        isDetailVertical ? "gap-5 xl:gap-6" : "gap-8 xl:gap-12"
                      } ${detailFlexDir}`}
                    >
                      {/* Painel de Detalhes posicionado conforme a direção cardeal */}
                      <motion.div
                        key="detail-panel-desktop"
                        layout={!prefersReducedMotion}
                        initial={
                          prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }
                        }
                        animate={{ opacity: 1 }}
                        transition={{
                          duration: prefersReducedMotion ? 0.15 : 0.42,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={{ y: cardsParallaxY }}
                        className={
                          isDetailVertical
                            ? "w-full max-w-2xl z-30"
                            : "flex-1 min-w-0 max-w-[640px] z-30"
                        }
                      >
                        <CardinalDetailPanel
                          direction={direcaoAtiva}
                          onClose={fecharDetalheCardeal}
                          onIrParaSimulador={irParaSimulador}
                          prefersReducedMotion={prefersReducedMotion}
                          compact={isDetailVertical}
                        />
                      </motion.div>

                      {/* Bússola Interativa posicionada no polo oposto ao painel */}
                      <motion.div
                        layout={!prefersReducedMotion}
                        layoutId="compass-orb-desktop"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.15 }
                            : { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
                        }
                        className="shrink-0 z-20 flex justify-center"
                      >
                        <motion.div
                          style={{
                            y: compassParallaxY,
                            scale: compassParallaxScale,
                            opacity: compassParallaxOpacity,
                          }}
                        >
                          <CompassStage
                            wrapperRef={compassWrapperRef}
                            direcaoAtiva={direcaoAtiva}
                            activeConfig={activeConfig}
                            activeTilt={activeTilt}
                            isInteracting={Boolean(tiltOverride)}
                            modoDetalhe
                            onActivate={ativarDirecao}
                            onMouseEnter={() => setHoveringCompass(true)}
                            onMouseMove={handleCompassMouseMove}
                            onMouseLeave={handleCompassMouseLeave}
                            sizeClass={
                              isDetailVertical
                                ? "w-[clamp(210px,27dvh,280px)] h-[clamp(210px,27dvh,280px)]"
                                : "w-[clamp(270px,36dvh,390px)] h-[clamp(270px,36dvh,390px)]"
                            }
                          />
                        </motion.div>
                      </motion.div>
                    </div>
                  )}
                </LayoutGroup>

                {/* Mobile & Tablet (< lg): Bússola sempre visível + seletor cardeal + card ativo ou detalhe */}
                <div className="flex lg:hidden flex-col items-center gap-3 w-full max-w-lg mx-auto">
                  <CompassStage
                    wrapperRef={mobileCompassRef}
                    direcaoAtiva={direcaoAtiva}
                    activeConfig={activeConfig}
                    activeTilt={activeTilt}
                    isInteracting={gyroAtivo}
                    modoDetalhe={modoDetalhe}
                    onActivate={ativarDirecao}
                    sizeClass={
                      modoDetalhe
                        ? "w-[210px] h-[210px] sm:w-[250px] sm:h-[250px]"
                        : "w-[280px] h-[280px] sm:w-[330px] sm:h-[330px]"
                    }
                  />

                  {precisaPermissaoGyro && !gyroAtivo && (
                    <button
                      type="button"
                      onClick={ativarGiroscopio}
                      className="btn btn-secondary btn-sm hero-cta-glow inline-flex items-center gap-1.5 mt-1"
                    >
                      <Compass
                        className="w-3.5 h-3.5 text-accent"
                        aria-hidden="true"
                      />
                      <span>Ativar bússola do aparelho</span>
                    </button>
                  )}

                  {/* Seletor rápido dos 4 pontos cardeais */}
                  <div
                    role="tablist"
                    aria-label="Pontos cardeais do Norteia MEI"
                    className="grid grid-cols-4 gap-1.5 w-full mt-2 sm:mt-3"
                  >
                    {[
                      { dir: "north", sigla: "N", label: "Teto" },
                      { dir: "east", sigla: "L", label: "DAS" },
                      { dir: "south", sigla: "S", label: "Preço" },
                      { dir: "west", sigla: "O", label: "Caixa" },
                    ].map(({ dir, sigla, label }, idx) => {
                      const ativo = direcaoAtiva === dir;
                      const isAccent =
                        CARDINAL_CONFIGS[dir].accentTone === "accent";
                      return (
                        <button
                          key={dir}
                          id={`tab-cardeal-${dir}`}
                          type="button"
                          role="tab"
                          aria-selected={ativo}
                          aria-controls="painel-cardeal-ativo"
                          tabIndex={ativo ? 0 : -1}
                          onClick={() => ativarDirecao(dir)}
                          onKeyDown={(e) => {
                            let next = null;
                            if (e.key === "ArrowRight")
                              next =
                                CARDINAL_ORDER[
                                  (idx + 1) % CARDINAL_ORDER.length
                                ];
                            else if (e.key === "ArrowLeft")
                              next =
                                CARDINAL_ORDER[
                                  (idx - 1 + CARDINAL_ORDER.length) %
                                    CARDINAL_ORDER.length
                                ];
                            else if (e.key === "Home") next = CARDINAL_ORDER[0];
                            else if (e.key === "End")
                              next = CARDINAL_ORDER[CARDINAL_ORDER.length - 1];
                            if (next) {
                              e.preventDefault();
                              ativarDirecao(next);
                              document
                                .getElementById(`tab-cardeal-${next}`)
                                ?.focus();
                            }
                          }}
                          className={`min-h-[40px] px-2 py-1.5 rounded-ctl border text-aux font-medium transition-all flex items-center justify-center gap-1.5 ${
                            ativo
                              ? isAccent
                                ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                                : "bg-pos-soft border-pos/50 text-pos font-semibold"
                              : "bg-surface/75 border-line text-ink2 hover:text-ink"
                          }`}
                        >
                          <span className="font-bold">{sigla}</span>
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Card ativo ou Painel de Detalhes sincronizado com a bússola (suporta deslize lateral no toque) */}
                  <div
                    id="painel-cardeal-ativo"
                    role="tabpanel"
                    aria-labelledby={`tab-cardeal-${direcaoAtiva}`}
                    className="w-full min-h-[220px] sm:min-h-[224px] touch-pan-y"
                    onTouchStart={handleMobileTouchStart}
                    onTouchEnd={handleMobileTouchEnd}
                    onTouchCancel={handleMobileTouchCancel}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {modoDetalhe ? (
                        <motion.div
                          key={`mobile-detail-${direcaoAtiva}`}
                          initial={
                            prefersReducedMotion ? false : { opacity: 0, y: 8 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            prefersReducedMotion
                              ? undefined
                              : { opacity: 0, y: -4 }
                          }
                          transition={{ duration: dur.fast, ease }}
                        >
                          <CardinalDetailPanel
                            direction={direcaoAtiva}
                            onClose={fecharDetalheCardeal}
                            onIrParaSimulador={irParaSimulador}
                            prefersReducedMotion={prefersReducedMotion}
                            compact
                          />
                        </motion.div>
                      ) : (
                        <motion.div
                          key={`mobile-card-${direcaoAtiva}`}
                          initial={
                            prefersReducedMotion ? false : { opacity: 0, y: 6 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            prefersReducedMotion
                              ? undefined
                              : { opacity: 0, y: -4 }
                          }
                          transition={{ duration: dur.fast, ease }}
                        >
                          <CardinalPillarCard
                            direction={direcaoAtiva}
                            active
                            onActivate={ativarDirecao}
                            onExplore={abrirDetalheCardeal}
                            onTestarPrecoCerto={() => irParaSimulador("preco")}
                            compact
                            showProgress={
                              !prefersReducedMotion && faseHero === "bussola"
                            }
                            isPaused={rotacaoPausada}
                            onProgressEnd={
                              !isDesktop ? avancarDirecao : undefined
                            }
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Indicador de rolagem "Role para explorar mais" — oculto na introdução, surge ao virar para a bússola */}
        <AnimatePresence>
          {faseHero === "bussola" && (
            <motion.a
              key="hero-scroll-cue"
              href="#conteudo-principal"
              onClick={rolarParaConteudo}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 36, scale: 0.94 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0.16 } }
                  : {
                      opacity: 0,
                      y: 20,
                      transition: { duration: 0.24, ease },
                    }
              }
              transition={{
                duration: prefersReducedMotion ? 0.2 : 0.72,
                delay: prefersReducedMotion ? 0 : 0.62,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="relative z-30 group inline-flex flex-col items-center gap-1 mt-4 lg:mt-1 pt-2 text-ink3 hover:text-accent transition-colors shrink-0"
            >
              <span className="text-[11px] font-medium tracking-widest uppercase">
                Role para explorar mais
              </span>
              <ArrowDown
                className="w-4 h-4 text-accent transition-transform group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </motion.a>
          )}
        </AnimatePresence>

        {/* Transição gradual na base do Hero para fundir com o fundo neutro do meio */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-page via-page/55 to-transparent z-[5]"
        />
      </section>

      {/* =====================================================================
          DOBRA 2: CONTEÚDO EDITORIAL E BANCADA AO VIVO
         ===================================================================== */}
      <LandingDetails
        onAbrirDemo={abrirDemo}
        prefersReducedMotion={prefersReducedMotion}
        abaBancada={abaSimulador}
        onChangeAbaBancada={setAbaSimulador}
        compassRotation={compassRotation}
      />

      {/* HUD de Navegação da Bússola após sair da Dobra 1 */}
      <CompassScrollHud
        heroScrollProgress={smoothHeroScroll}
        prefersReducedMotion={prefersReducedMotion}
      />
    </div>
  );
}

/** Painel expandido de detalhes do ponto cardeal ativo na Bússola Interativa. */
function CardinalDetailPanel({
  direction,
  onClose,
  onIrParaSimulador,
  prefersReducedMotion = false,
  compact = false,
}) {
  const cfg = CARDINAL_CONFIGS[direction] || CARDINAL_CONFIGS.north;
  const isAccent = cfg.accentTone === "accent";
  const Icon = cfg.Icon || Compass;

  return (
    <section
      aria-label={`Detalhes de ${cfg.nome}: ${cfg.titulo}`}
      className={`rounded-card bg-surface/85 dark:bg-surface/80 backdrop-blur-md border text-left ${
        compact ? "p-4 sm:p-5 space-y-4" : "p-6 xl:p-8 space-y-5"
      }`}
      style={{
        borderColor: isAccent
          ? "rgb(var(--accent) / 0.38)"
          : "rgb(var(--pos) / 0.38)",
        boxShadow: "var(--card-highlight), 0 18px 42px rgba(0, 0, 0, 0.22)",
      }}
    >
      {/* Barra superior discreta com retorno ao mapa completo e azimute */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-line/70">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 min-h-[32px] text-aux font-medium text-ink2 hover:text-ink transition-colors rounded px-1 -ml-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ver mapa completo</span>
        </button>

        <span
          className={`text-aux font-semibold num ${
            isAccent ? "text-accent" : "text-pos"
          }`}
        >
          {cfg.nome} · {String(cfg.angulo).padStart(3, "0")}°
        </span>
      </div>

      {/* Conteúdo animado por direção sem desmontar o painel inteiro */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={direction}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease }}
          className={compact ? "space-y-4" : "space-y-5"}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`icon-tile shrink-0 ${
                compact ? "w-9 h-9" : "w-11 h-11"
              } ${
                isAccent ? "bg-accent-soft text-accent" : "bg-pos-soft text-pos"
              }`}
            >
              <Icon
                className={compact ? "w-4 h-4" : "w-5 h-5"}
                aria-hidden="true"
              />
            </div>
            <h2
              className={`${
                compact
                  ? "text-[19px] sm:text-[22px]"
                  : "text-[24px] xl:text-[28px]"
              } leading-tight font-semibold text-ink tracking-tight pt-0.5`}
            >
              {cfg.titulo}
            </h2>
          </div>

          <p className="text-body sm:text-[15px] text-ink2 leading-relaxed">
            {cfg.explicacao}
          </p>

          <ul className="space-y-2.5">
            {cfg.bullets.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-aux sm:text-body text-ink leading-relaxed"
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    isAccent ? "text-accent" : "text-pos"
                  }`}
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onIrParaSimulador(cfg.abaSimulador)}
              className="btn btn-secondary hero-cta-glow min-h-[44px] inline-flex items-center gap-2"
            >
              <span>{cfg.ctaSimulador}</span>
              <ArrowRight className="w-4 h-4 text-accent" aria-hidden="true" />
            </button>

            <span className="hidden lg:inline text-aux text-ink3">
              Clique em N · L · S · O na bússola ou ESC para voltar
            </span>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

/** Disco central da Bússola 3D Tátil com anéis, marcadores cardeais e resposta ao mouse ou giroscópio. */
function CompassStage({
  wrapperRef = null,
  direcaoAtiva,
  activeConfig,
  activeTilt,
  isInteracting = false,
  modoDetalhe = false,
  onActivate,
  onMouseEnter,
  onMouseMove,
  onMouseLeave,
  sizeClass = "w-[320px] h-[320px] xl:w-[370px] xl:h-[370px]",
}) {
  return (
    <div
      ref={wrapperRef}
      onMouseEnter={onMouseEnter}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className={`relative flex items-center justify-center select-none ${sizeClass} ${
        onMouseMove ? "cursor-grab active:cursor-grabbing" : ""
      }`}
      style={{
        perspective: "1400px",
        transformStyle: "preserve-3d",
      }}
    >
      {/* Aura radial suave ao redor da bússola */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-5 rounded-full blur-2xl opacity-75"
        style={{
          background: `radial-gradient(circle at center, ${activeConfig.glowVar} 0%, transparent 70%)`,
        }}
      />

      {/* Anel externo e retículos concêntricos */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full border border-accent/25 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-5 sm:inset-6 rounded-full border border-ink/10 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-11 sm:inset-14 rounded-full border border-accent/20 pointer-events-none"
      />

      {/* Linhas de mira em cruz */}
      <div
        aria-hidden="true"
        className="absolute w-[82%] h-px bg-ink/[0.06] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute h-[82%] w-px bg-ink/[0.06] pointer-events-none"
      />

      {/* Marcador NORTE (N) */}
      <button
        type="button"
        onMouseEnter={() => {
          if (!modoDetalhe) onActivate("north");
        }}
        onClick={() => onActivate("north")}
        aria-pressed={direcaoAtiva === "north"}
        aria-label="Focar Norte: Termômetro do Teto Anual"
        className="absolute -top-1 left-1/2 -translate-x-1/2 z-30 min-w-[40px] min-h-[40px] flex flex-col items-center justify-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-pos rounded"
      >
        <span
          className={`text-sm sm:text-base font-bold transition-all ${
            direcaoAtiva === "north"
              ? "text-pos drop-shadow-[0_0_8px_rgb(var(--pos)/0.6)]"
              : "text-ink3 group-hover:text-pos"
          }`}
        >
          N
        </span>
        <span
          className={`w-1.5 h-1.5 rounded-full mt-0.5 transition-all ${
            direcaoAtiva === "north"
              ? "bg-pos shadow-[0_0_8px_rgb(var(--pos))]"
              : "bg-pos/40"
          }`}
        />
      </button>

      {/* Marcador LESTE (L) */}
      <button
        type="button"
        onMouseEnter={() => {
          if (!modoDetalhe) onActivate("east");
        }}
        onClick={() => onActivate("east")}
        aria-pressed={direcaoAtiva === "east"}
        aria-label="Focar Leste: Guia DAS do mês"
        className="absolute -right-1 top-1/2 -translate-y-1/2 z-30 min-w-[40px] min-h-[40px] flex items-center justify-center gap-1 group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
      >
        <span
          className={`w-1.5 h-1.5 rounded-full transition-all ${
            direcaoAtiva === "east"
              ? "bg-accent shadow-[0_0_8px_rgb(var(--accent))]"
              : "bg-accent/40"
          }`}
        />
        <span
          className={`text-sm sm:text-base font-bold transition-all ${
            direcaoAtiva === "east"
              ? "text-accent drop-shadow-[0_0_8px_rgb(var(--accent)/0.6)]"
              : "text-ink3 group-hover:text-accent"
          }`}
        >
          L
        </span>
      </button>

      {/* Marcador SUL (S) */}
      <button
        type="button"
        onMouseEnter={() => {
          if (!modoDetalhe) onActivate("south");
        }}
        onClick={() => onActivate("south")}
        aria-pressed={direcaoAtiva === "south"}
        aria-label="Focar Sul: Preço certo, sem prejuízo"
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-30 min-w-[40px] min-h-[40px] flex flex-col items-center justify-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-pos rounded"
      >
        <span
          className={`w-1.5 h-1.5 rounded-full mb-0.5 transition-all ${
            direcaoAtiva === "south"
              ? "bg-pos shadow-[0_0_8px_rgb(var(--pos))]"
              : "bg-pos/40"
          }`}
        />
        <span
          className={`text-sm sm:text-base font-bold transition-all ${
            direcaoAtiva === "south"
              ? "text-pos drop-shadow-[0_0_8px_rgb(var(--pos)/0.6)]"
              : "text-ink3 group-hover:text-pos"
          }`}
        >
          S
        </span>
      </button>

      {/* Marcador OESTE (O) */}
      <button
        type="button"
        onMouseEnter={() => {
          if (!modoDetalhe) onActivate("west");
        }}
        onClick={() => onActivate("west")}
        aria-pressed={direcaoAtiva === "west"}
        aria-label="Focar Oeste: Resultado do mês"
        className="absolute -left-1 top-1/2 -translate-y-1/2 z-30 min-w-[40px] min-h-[40px] flex items-center justify-center gap-1 group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
      >
        <span
          className={`text-sm sm:text-base font-bold transition-all ${
            direcaoAtiva === "west"
              ? "text-accent drop-shadow-[0_0_8px_rgb(var(--accent)/0.6)]"
              : "text-ink3 group-hover:text-accent"
          }`}
        >
          O
        </span>
        <span
          className={`w-1.5 h-1.5 rounded-full transition-all ${
            direcaoAtiva === "west"
              ? "bg-accent shadow-[0_0_8px_rgb(var(--accent))]"
              : "bg-accent/40"
          }`}
        />
      </button>

      {/* Prato 3D Tátil da Bússola (Alvo de inclinação) */}
      <div
        className="relative z-20 w-[78%] h-[78%] rounded-full flex items-center justify-center bg-surface/95 will-change-transform"
        style={{
          border: "1px solid var(--card-border)",
          boxShadow: `var(--card-highlight), 0 12px 36px rgba(0, 0, 0, 0.35), 0 0 24px ${activeConfig.glowVar}`,
          transition: isInteracting
            ? "transform 0.12s ease-out, box-shadow 0.3s ease"
            : "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.5s ease",
          transform: `perspective(1400px) rotateX(${activeTilt.rotateX}deg) rotateY(${activeTilt.rotateY}deg) rotateZ(${activeTilt.rotateZ}deg) scale(${activeTilt.scale})`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full border border-ink/10 opacity-70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full blur-md transition-all duration-500"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${activeConfig.glowVar} 0%, transparent 70%)`,
          }}
        />

        {/* Símbolo oficial da bússola Norteia */}
        <img
          src="/brand/logo-icon-light.png"
          alt="Bússola Norteia MEI"
          decoding="async"
          className="block dark:hidden w-[86%] h-[86%] object-contain relative z-10 pointer-events-none select-none opacity-95"
        />
        <img
          src="/brand/logo-icon-dark.png"
          alt="Bússola Norteia MEI"
          decoding="async"
          className="hidden dark:block w-[86%] h-[86%] object-contain relative z-10 pointer-events-none select-none drop-shadow-[0_2px_18px_rgb(var(--pos)/0.25)]"
        />
      </div>
    </div>
  );
}
