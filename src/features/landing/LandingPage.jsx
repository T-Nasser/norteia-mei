import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
import { fiscalConfig } from "@/data/publicConfig";
import {
  EXEMPLOS_PRECO_CERTO,
  calcularPrecoCerto,
} from "@/features/precoCerto/calcPrecoCerto";
import { money } from "@/lib/format";
import { dur, ease } from "@/lib/motion";
import { buildAuthUrl, sanitizeRedirectPath } from "@/lib/redirect";
import { HeroAuroraBackdrop } from "./HeroAuroraBackdrop";
import { CompassScrollHud } from "./CompassScrollHud";

const LandingDetails = lazy(() =>
  import("./LandingDetails").then((m) => ({ default: m.LandingDetails })),
);

const COMPASS_FLIGHT_TRANSITION = {
  duration: 0.82,
  ease: [0.22, 1, 0.36, 1],
};
const COMPASS_DETAIL_TRANSITION = {
  duration: 0.56,
  ease: [0.22, 1, 0.36, 1],
};
function getLandingHeroCatalogs() {
  const exA = EXEMPLOS_PRECO_CERTO.A || Object.values(EXEMPLOS_PRECO_CERTO)[0] || {
    nome: "",
    lucro: 20,
    itensMaterial: [],
    rendimento: 1,
    horas: 1,
    minutos: 0,
    valorHora: 20,
    ajusteEsforco: 0,
    taxas: 0,
    taxaFixa: 0,
  };
  const EXEMPLO_SLIDE_PRECO = calcularPrecoCerto(exA);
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

  return {
    exA,
    EXEMPLO_SLIDE_PRECO,
    VALOR_DAS_SERVICOS,
    PCT_EXEMPLO_LIMITE,
    FATURADO_EXEMPLO,
    LIVRE_EXEMPLO,
    PCT_LIVRE_EXEMPLO,
    PCT_ZONA_ATENCAO,
    PCT_INSS,
    RITMO_SEGURO_EXEMPLO,
    CARDINAL_CONFIGS,
  };
}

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
  const {
    exA,
    EXEMPLO_SLIDE_PRECO,
    VALOR_DAS_SERVICOS,
    PCT_EXEMPLO_LIMITE,
    FATURADO_EXEMPLO,
    LIVRE_EXEMPLO,
    PCT_LIVRE_EXEMPLO,
    PCT_ZONA_ATENCAO,
    PCT_INSS,
    RITMO_SEGURO_EXEMPLO,
    CARDINAL_CONFIGS,
  } = getLandingHeroCatalogs();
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
                  {exA.nome} · Material + mão de obra + lucro
                </p>
              </div>
            </div>
            <StatusChip tone="pos" className="num shrink-0">
              Lucro de {exA.lucro}%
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

      <div className="mt-0.5 flex items-center justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            abrirDetalhes();
          }}
          className={`inline-flex items-center gap-1 min-h-[40px] px-2 -mr-1 -mb-2 text-[11px] font-semibold transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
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
const TEMPO_INTRO_MS = 7500;
const TEMPO_TROCA_CARDEAL_MS = 11000;

const COMPASS_DIAL_TICKS = Array.from({ length: 24 }, (_, idx) => idx * 15);
const INTRO_FINE_TICKS = Array.from({ length: 72 }, (_, idx) => idx * 5);

const CARDINAL_ORDER = ["north", "east", "south", "west"];

export function LandingPage() {
  const { CARDINAL_CONFIGS } = useMemo(() => getLandingHeroCatalogs(), []);
  const { sessao } = useStore();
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
  const jaAbriuDetalheRef = useRef(false);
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

  const mountedAtRef = useRef(
    typeof performance !== "undefined" ? performance.now() : 0,
  );

  // No mobile, garante que recarregamentos sempre iniciem no topo exibindo a Intro
  useLayoutEffect(() => {
    if (typeof window === "undefined") return undefined;
    const isMobile = window.matchMedia("(max-width: 1023px)").matches;
    if (!isMobile) return undefined;

    const prevRestoration =
      "scrollRestoration" in window.history
        ? window.history.scrollRestoration
        : null;
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    window.scrollTo(0, 0);
    setFaseHero("intro");
    jaAbriuDetalheRef.current = false;

    const rafId = requestAnimationFrame(() => {
      if (window.scrollY > 0) {
        window.scrollTo(0, 0);
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (prevRestoration && "scrollRestoration" in window.history) {
        window.history.scrollRestoration = prevRestoration;
      }
    };
  }, []);

  useEffect(() => {
    if (faseHero !== "intro") return undefined;

    const isMobile =
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 1023px)").matches;

    if (typeof window !== "undefined" && window.scrollY > 40 && !isMobile) {
      setFaseHero("bussola");
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setFaseHero("bussola");
    }, TEMPO_INTRO_MS);

    const handleScrollPastIntro = () => {
      if (window.scrollY > 40) {
        // Ignora restauração tardia de scroll do navegador mobile logo após reload
        if (isMobile && performance.now() - mountedAtRef.current < 260) {
          window.scrollTo(0, 0);
          return;
        }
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
  const activeCompassTargetRef = useRef(null);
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

  const [footerExpandido, setFooterExpandido] = useState(false);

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
      jaAbriuDetalheRef.current = true;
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

    activeCompassTargetRef.current = targetEl;
    const maxTilt = 20;
    const rx = `${(-deltaY * maxTilt).toFixed(2)}deg`;
    const ry = `${(deltaX * maxTilt).toFixed(2)}deg`;
    const rz = `${(deltaX * 3).toFixed(2)}deg`;

    if (!tiltRafRef.current) {
      tiltRafRef.current = requestAnimationFrame(() => {
        tiltRafRef.current = null;
        const el = activeCompassTargetRef.current;
        if (!el) return;
        el.style.setProperty("--compass-rx", rx);
        el.style.setProperty("--compass-ry", ry);
        el.style.setProperty("--compass-rz", rz);
        el.style.setProperty("--compass-sc", "1.05");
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

  const handleCompassMouseLeave = (e) => {
    if (tiltRafRef.current) {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = null;
    }
    const el = activeCompassTargetRef.current || e?.currentTarget;
    if (el) {
      el.style.removeProperty("--compass-rx");
      el.style.removeProperty("--compass-ry");
      el.style.removeProperty("--compass-rz");
      el.style.removeProperty("--compass-sc");
    }
    activeCompassTargetRef.current = null;
    setHoveringCompass(false);
    setPausado(false);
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
    if (sessao?.logado && sessao?.onboardingConcluido) {
      navigate(sanitizeRedirectPath(destino));
      return;
    }
    navigate(buildAuthUrl(destino));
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
    : gyroAtivo && gyroTilt
      ? gyroTilt
      : {
          rotateX: activeConfig.rotateX,
          rotateY: activeConfig.rotateY,
          rotateZ: activeConfig.rotateZ,
          scale: 1.03,
        };

  const isDetailVertical = direcaoAtiva === "north" || direcaoAtiva === "south";
  const cardBaseDelay = prefersReducedMotion
    ? 0
    : jaAbriuDetalheRef.current
      ? 0.06
      : 0.58;
  const cardStagger = prefersReducedMotion
    ? 0
    : jaAbriuDetalheRef.current
      ? 0.05
      : 0.14;
  const cardEntranceDuration = prefersReducedMotion
    ? 0.16
    : jaAbriuDetalheRef.current
      ? 0.34
      : 0.48;
  const compassFlightTransition = prefersReducedMotion
    ? { duration: 0.15 }
    : jaAbriuDetalheRef.current
      ? COMPASS_DETAIL_TRANSITION
      : COMPASS_FLIGHT_TRANSITION;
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

        {/* Header superior — entra por último junto com o Sol/Lua (1280ms–1880ms) */}
        <AnimatePresence>
          {faseHero === "bussola" && (
            <motion.header
              key="hero-header"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -32 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0.14 } }
                  : {
                      opacity: 0,
                      y: -24,
                      transition: { duration: 0.24, ease: [0.4, 0, 1, 1] },
                    }
              }
              transition={{
                duration: prefersReducedMotion ? 0.16 : 0.6,
                delay: prefersReducedMotion ? 0 : 1.28,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative z-30 w-full max-w-7xl mx-auto flex items-center justify-between gap-3 py-0.5 shrink-0"
            >
              <Link
                to="/"
                onClick={(e) => {
                  if (faseHero === "bussola" && window.scrollY < 40) {
                    e.preventDefault();
                    jaAbriuDetalheRef.current = false;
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

        {/* Palco Central em 2 fases com voo compartilhado da bússola (layoutId): Introdução -> Bússola */}
        <LayoutGroup id="norteia-hero-stage">
        <div
          className={`relative z-20 w-full max-w-7xl mx-auto flex-1 flex flex-col items-center justify-center min-h-0 ${
            faseHero === "bussola" ? "py-0" : "py-2"
          }`}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {faseHero === "intro" ? (
              <motion.div
                key="hero-intro"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0, transition: { duration: 0.16 } }
                    : { opacity: 1, transition: { duration: 0.36 } }
                }
                transition={{ duration: prefersReducedMotion ? 0 : 0.32, ease }}
                style={{ pointerEvents: faseHero === "intro" ? "auto" : "none" }}
                className="w-full max-w-6xl xl:max-w-7xl mx-auto px-2 sm:px-6 lg:px-10 pt-6 sm:pt-8 lg:pt-0 pb-4 lg:pb-0"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-12 sm:gap-14 lg:gap-6 xl:gap-10">
                  {/* Coluna Esquerda (~55%): Assinatura da Marca, Headline, Subtítulo, Progresso e CTA */}
                  <motion.div
                    initial={false}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0, transition: { duration: 0.16 } }
                        : {
                            opacity: 0,
                            x: isDesktop ? -28 : 0,
                            y: isDesktop ? 0 : -18,
                            transition: { duration: 0.36, ease: [0.4, 0, 1, 1] },
                          }
                    }
                    className="lg:col-span-7 flex flex-col items-start text-left max-w-xl mx-auto lg:mx-0 w-full"
                  >
                    <img
                      src="/brand/norteia-mei-nome.png"
                      alt="Norteia MEI"
                      decoding="async"
                      className="block dark:hidden h-10 sm:h-12 lg:h-[54px] xl:h-[60px] w-auto object-contain select-none opacity-[0.88] mb-5 sm:mb-6 lg:mb-7"
                    />
                    <img
                      src="/brand/norteia-mei-nome-branco.png"
                      alt="Norteia MEI"
                      decoding="async"
                      className="hidden dark:block h-10 sm:h-12 lg:h-[54px] xl:h-[60px] w-auto object-contain select-none opacity-95 mb-5 sm:mb-6 lg:mb-7"
                    />

                    <h1 className="text-[32px] sm:text-[44px] lg:text-[48px] xl:text-[56px] leading-[1.08] font-semibold text-ink tracking-[-0.028em]">
                      A Bússola que
                      <br />
                      faltava pro seu MEI.
                    </h1>

                    <p className="mt-4 sm:mt-5 text-[15px] sm:text-[17px] lg:text-[18px] leading-[1.55] text-ink2 max-w-[43ch]">
                      Controle vendas, acerte no preço e mantenha o CNPJ em dia. Sem se perder na burocracia.
                    </p>

                    <div className="mt-7 sm:mt-8 w-full lg:w-auto flex flex-col items-start gap-3">
                      {!prefersReducedMotion && (
                        <div
                          aria-hidden="true"
                          className="w-full lg:w-52 h-[2.5px] rounded-full bg-slate-300/75 dark:bg-sunken overflow-hidden"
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
                        className="btn btn-secondary hero-cta-glow w-full lg:w-auto justify-center min-h-[46px] px-5 rounded-[12px] text-[15px] font-medium inline-flex items-center gap-2.5 bg-white/95 dark:bg-[#142033]/75 dark:backdrop-blur-md"
                      >
                        <Compass
                          className="w-[18px] h-[18px] text-accent relative z-10 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="relative z-10">
                          Explorar a bússola agora
                        </span>
                      </motion.button>
                    </div>
                  </motion.div>

                  {/* Coluna Direita (~45%): Bússola em destaque ampliado com anéis orbitais e halos */}
                  <div className="lg:col-span-5 flex items-center justify-center">
                    <IntroHeroCompass
                      compassRef={introCompassRef}
                      prefersReducedMotion={prefersReducedMotion}
                    />
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="hero-compass"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 1 }
                }
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.18 } }}
                transition={{ duration: prefersReducedMotion ? 0.16 : 0.25 }}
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
                  {!modoDetalhe ? (
                    <div className="hidden lg:flex flex-col items-center justify-center gap-3 xl:gap-4 w-full flex-1">
                      {/* NORTE (N) */}
                      <motion.div
                        style={{ y: cardsParallaxY }}
                        className="w-full max-w-[420px] z-30"
                      >
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, scale: 0.95, y: 18 }
                          }
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{
                            duration: cardEntranceDuration,
                            delay: cardBaseDelay,
                            ease: [0.22, 1, 0.36, 1],
                          }}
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
                      </motion.div>

                      {/* LINHA CENTRAL: OESTE (O) — BÚSSOLA 3D — LESTE (L) */}
                      <div className="flex items-center justify-center gap-4 xl:gap-8 w-full">
                        <motion.div
                          ref={westCardRef}
                          style={{ y: cardsParallaxY }}
                          className="flex-1 min-w-0 z-30"
                        >
                          <motion.div
                            initial={
                              prefersReducedMotion
                                ? { opacity: 0 }
                                : { opacity: 0, scale: 0.95, x: 18 }
                            }
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            transition={{
                              duration: cardEntranceDuration,
                              delay: cardBaseDelay + cardStagger * 3,
                              ease: [0.22, 1, 0.36, 1],
                            }}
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
                        </motion.div>

                        {/* Bússola 3D Tátil (Desktop) */}
                        <motion.div
                          layout={!prefersReducedMotion}
                          layoutId={
                            !prefersReducedMotion && isDesktop
                              ? "norteia-compass-hero"
                              : undefined
                          }
                          transition={compassFlightTransition}
                          className="aspect-square shrink-0 z-10"
                        >
                          <motion.div
                            className="w-full h-full"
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
                              prefersReducedMotion={prefersReducedMotion}
                              isInteracting={hoveringCompass}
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
                          style={{ y: cardsParallaxY }}
                          className="flex-1 min-w-0 z-30"
                        >
                          <motion.div
                            initial={
                              prefersReducedMotion
                                ? { opacity: 0 }
                                : { opacity: 0, scale: 0.95, x: -18 }
                            }
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            transition={{
                              duration: cardEntranceDuration,
                              delay: cardBaseDelay + cardStagger,
                              ease: [0.22, 1, 0.36, 1],
                            }}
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
                        </motion.div>
                      </div>

                      {/* SUL (S) */}
                      <motion.div
                        style={{ y: cardsParallaxY }}
                        className="w-full max-w-[420px] z-30"
                      >
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, scale: 0.95, y: -18 }
                          }
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{
                            duration: cardEntranceDuration,
                            delay: cardBaseDelay + cardStagger * 2,
                            ease: [0.22, 1, 0.36, 1],
                          }}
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
                        initial={{ opacity: 0 }}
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
                        layoutId={
                          !prefersReducedMotion && isDesktop
                            ? "norteia-compass-hero"
                            : undefined
                        }
                        transition={compassFlightTransition}
                        className="aspect-square shrink-0 z-10 flex justify-center"
                      >
                        <motion.div
                          className="w-full h-full"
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
                            prefersReducedMotion={prefersReducedMotion}
                            isInteracting={hoveringCompass}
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

                {/* Mobile & Tablet (< lg): Bússola sempre visível + seletor cardeal + card ativo ou detalhe */}
                <div className="flex lg:hidden flex-col items-center gap-3 w-full max-w-lg mx-auto">
                  <motion.div
                    layout={!prefersReducedMotion}
                    layoutId={
                      !prefersReducedMotion && !isDesktop
                        ? "norteia-compass-hero"
                        : undefined
                    }
                    transition={compassFlightTransition}
                    className="aspect-square shrink-0 z-10"
                  >
                    <CompassStage
                      wrapperRef={mobileCompassRef}
                      direcaoAtiva={direcaoAtiva}
                      activeConfig={activeConfig}
                      activeTilt={activeTilt}
                      prefersReducedMotion={prefersReducedMotion}
                      isInteracting={gyroAtivo}
                      modoDetalhe={modoDetalhe}
                      onActivate={ativarDirecao}
                      sizeClass={
                        modoDetalhe
                          ? "w-[210px] h-[210px] sm:w-[250px] sm:h-[250px]"
                          : "w-[280px] h-[280px] sm:w-[330px] sm:h-[330px]"
                      }
                    />
                  </motion.div>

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
                  <motion.div
                    role="tablist"
                    aria-label="Pontos cardeais do Norteia MEI"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 14 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.16 : 0.3,
                      delay: cardBaseDelay,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative z-20 grid grid-cols-4 gap-1.5 w-full mt-2 sm:mt-3"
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
                  </motion.div>

                  {/* Card ativo ou Painel de Detalhes sincronizado com a bússola (suporta deslize lateral no toque) */}
                  <motion.div
                    id="painel-cardeal-ativo"
                    role="tabpanel"
                    aria-labelledby={`tab-cardeal-${direcaoAtiva}`}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 14 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.16 : 0.32,
                      delay: cardBaseDelay + cardStagger,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative z-20 w-full min-h-[220px] sm:min-h-[224px] touch-pan-y"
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
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </LayoutGroup>

        {/* Indicador de rolagem "Role para explorar mais" — surge após o Header (1620ms–2000ms) */}
        <AnimatePresence>
          {faseHero === "bussola" && (
            <motion.a
              key="hero-scroll-cue"
              href="#conteudo-principal"
              onClick={rolarParaConteudo}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 10 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0.14 } }
                  : {
                      opacity: 0,
                      y: 8,
                      transition: { duration: 0.18, ease },
                    }
              }
              transition={{
                duration: prefersReducedMotion ? 0.16 : 0.38,
                delay: prefersReducedMotion ? 0 : 1.62,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative z-30 group inline-flex flex-col items-center justify-center gap-1 mt-5 lg:mt-3.5 min-h-[44px] px-3 py-1 text-ink3 hover:text-accent transition-colors shrink-0"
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
          DOBRA 2: CONTEÚDO EDITORIAL E BANCADA AO VIVO (lazy-loaded abaixo da dobra)
         ===================================================================== */}
      <Suspense fallback={<div className="min-h-[60vh]" aria-hidden="true" />}>
        <LandingDetails
          onAbrirDemo={abrirDemo}
          prefersReducedMotion={prefersReducedMotion}
          abaBancada={abaSimulador}
          onChangeAbaBancada={setAbaSimulador}
          compassRotation={compassRotation}
          onFooterExpandChange={setFooterExpandido}
        />
      </Suspense>

      {/* HUD de Navegação da Bússola após sair da Dobra 1 */}
      <CompassScrollHud
        heroScrollProgress={smoothHeroScroll}
        prefersReducedMotion={prefersReducedMotion}
        ocultoPeloFooter={footerExpandido}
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
  const { CARDINAL_CONFIGS } = getLandingHeroCatalogs();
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
          className="inline-flex items-center gap-1.5 min-h-[40px] text-aux font-medium text-ink2 hover:text-ink transition-colors rounded px-2 -ml-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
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

/** Mostrador orbital SVG compartilhado entre a bússola da Intro e a bússola principal da Landing Page. */
function CompassOrbitalDialSvg({
  prefersReducedMotion = false,
  showLetters = true,
  extendedHairlines = false,
  activeDirection = null,
}) {
  const uid = useId();
  const dotLightId = `${uid}-dot-light`;
  const dotDarkId = `${uid}-dot-dark`;
  const diagonalDots = [
    { cx: 321.8, cy: 118.2 },
    { cx: 321.8, cy: 321.8 },
    { cx: 118.2, cy: 321.8 },
    { cx: 118.2, cy: 118.2 },
  ];
  const radialHairlines = [30, 60, 120, 150, 210, 240, 300, 330];
  const cardinalNeedles = [
    { deg: 0, dir: "north", tone: "pos" },
    { deg: 90, dir: "east", tone: "accent" },
    { deg: 180, dir: "south", tone: "pos" },
    { deg: 270, dir: "west", tone: "accent" },
  ];

  return (
    <svg
      viewBox="0 0 440 440"
      className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
      fill="none"
    >
      <defs>
        <radialGradient id={dotLightId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#F59E0B" stopOpacity="0.65" />
          <stop offset="70%" stopColor="#FBBF24" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={dotDarkId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#BAE6FD" stopOpacity="0.65" />
          <stop offset="70%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Linhas radiais estendidas sutis */}
      {radialHairlines.map((deg) => (
        <line
          key={`hair-${deg}`}
          x1="220"
          y1={extendedHairlines ? "0" : "14"}
          x2="220"
          y2="34"
          transform={`rotate(${deg} 220 220)`}
          className="stroke-slate-400/25 dark:stroke-sky-300/20"
          strokeWidth="0.7"
        />
      ))}
      {[45, 135, 225, 315].map((deg) => (
        <line
          key={`diag-hair-${deg}`}
          x1="220"
          y1={extendedHairlines ? "-24" : "10"}
          x2="220"
          y2={extendedHairlines ? "24" : "30"}
          transform={`rotate(${deg} 220 220)`}
          className="stroke-slate-400/20 dark:stroke-sky-300/15"
          strokeWidth="0.7"
        />
      ))}

      {/* Anéis orbitais concêntricos */}
      <circle
        cx="220"
        cy="220"
        r="196"
        className="stroke-slate-400/35 dark:stroke-sky-300/30"
        strokeWidth="0.9"
      />
      <circle
        cx="220"
        cy="220"
        r="186"
        className="stroke-slate-500/40 dark:stroke-slate-200/35"
        strokeWidth="1"
      />
      <circle
        cx="220"
        cy="220"
        r="174"
        className="stroke-slate-400/30 dark:stroke-slate-300/25"
        strokeWidth="0.75"
      />
      <circle
        cx="220"
        cy="220"
        r="150"
        className="stroke-amber-600/25 dark:stroke-sky-300/25"
        strokeWidth="0.8"
      />
      <circle
        cx="220"
        cy="220"
        r="138"
        className="stroke-slate-400/30 dark:stroke-slate-300/20"
        strokeWidth="0.75"
        strokeDasharray="3 5"
      />

      {/* Escala fina de graus com rotação orbital contínua sutil */}
      <motion.g
        style={{ transformOrigin: "220px 220px" }}
        animate={prefersReducedMotion ? undefined : { rotate: 360 }}
        transition={
          prefersReducedMotion
            ? undefined
            : { duration: 240, repeat: Infinity, ease: "linear" }
        }
      >
        {INTRO_FINE_TICKS.map((deg) => {
          const major = deg % 30 === 0;
          const mid = deg % 15 === 0;
          return (
            <line
              key={deg}
              x1="220"
              y1={major ? "34" : mid ? "37" : "39"}
              x2="220"
              y2="45"
              transform={`rotate(${deg} 220 220)`}
              className={
                major
                  ? "stroke-slate-500/55 dark:stroke-slate-200/50"
                  : "stroke-slate-400/35 dark:stroke-sky-200/25"
              }
              strokeWidth={major ? "1.1" : "0.7"}
            />
          );
        })}
      </motion.g>

      {/* Pontas externas e triângulos indicadores nos 4 eixos cardeais */}
      {cardinalNeedles.map(({ deg, dir, tone }) => {
        const isActive = activeDirection === dir;
        const outerCls = isActive
          ? tone === "pos"
            ? "fill-pos/30 stroke-pos"
            : "fill-accent/30 stroke-accent"
          : "fill-slate-500/25 stroke-slate-600/50 dark:fill-sky-200/20 dark:stroke-slate-200/55";
        const innerCls = isActive
          ? tone === "pos"
            ? "fill-pos"
            : "fill-accent"
          : "fill-slate-600/65 dark:fill-slate-200/70";
        return (
          <g key={`card-needle-${deg}`} transform={`rotate(${deg} 220 220)`}>
            <polygon
              points="220,10 214.5,26 225.5,26"
              className={`${outerCls} transition-colors duration-300`}
              strokeWidth="0.85"
            />
            <polygon
              points="220,47 217,52.5 223,52.5"
              className={`${innerCls} transition-colors duration-300`}
            />
          </g>
        );
      })}

      {/* Letras cardeais estacionárias N · L · S · O (usadas na Intro; na Landing são botões interativos) */}
      {showLetters && (
        <>
          <text
            x="220"
            y="62"
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-700/85 dark:fill-slate-200/85 text-[13px] font-semibold tracking-wider"
          >
            N
          </text>
          <text
            x="378"
            y="220"
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-700/85 dark:fill-slate-200/85 text-[13px] font-semibold tracking-wider"
          >
            L
          </text>
          <text
            x="220"
            y="378"
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-700/85 dark:fill-slate-200/85 text-[13px] font-semibold tracking-wider"
          >
            S
          </text>
          <text
            x="62"
            y="220"
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-700/85 dark:fill-slate-200/85 text-[13px] font-semibold tracking-wider"
          >
            O
          </text>
        </>
      )}

      {/* 4 pontos luminosos sutis nas diagonais (NE, SE, SO, NO) */}
      <g className="opacity-95 dark:opacity-0">
        {diagonalDots.map((dot, idx) => (
          <g key={`dot-light-${idx}`}>
            <circle cx={dot.cx} cy={dot.cy} r="13" fill={`url(#${dotLightId})`} />
            <circle cx={dot.cx} cy={dot.cy} r="3" fill="#F59E0B" />
            <circle cx={dot.cx} cy={dot.cy} r="1.4" fill="#FFFBEB" />
          </g>
        ))}
      </g>
      <g className="opacity-0 dark:opacity-95">
        {diagonalDots.map((dot, idx) => (
          <g key={`dot-dark-${idx}`}>
            <circle cx={dot.cx} cy={dot.cy} r="13" fill={`url(#${dotDarkId})`} />
            <circle cx={dot.cx} cy={dot.cy} r="3" fill="#E0F2FE" />
            <circle cx={dot.cx} cy={dot.cy} r="1.4" fill="#FFFFFF" />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Bússola orbital em destaque na coluna direita da tela introdutória (Split Hero). */
function IntroHeroCompass({ compassRef, prefersReducedMotion }) {
  return (
    <motion.div
      ref={compassRef}
      layoutId={prefersReducedMotion ? undefined : "norteia-compass-hero"}
      transition={
        prefersReducedMotion
          ? { duration: 0.15 }
          : COMPASS_FLIGHT_TRANSITION
      }
      aria-hidden="true"
      className="relative aspect-square w-[256px] h-[256px] sm:w-[320px] sm:h-[320px] lg:w-[390px] lg:h-[390px] xl:w-[436px] xl:h-[436px] flex items-center justify-center select-none shrink-0"
    >
      {/* Atmosfera ao redor da bússola — Modo Claro (Halo Solar difuso) */}
      <div className="block dark:hidden pointer-events-none absolute inset-0">
        <div
          className="absolute -inset-[8%] rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(254, 243, 199, 0.86) 0%, rgba(253, 230, 138, 0.42) 44%, rgba(186, 230, 253, 0.18) 64%, transparent 76%)",
          }}
        />
        <div
          className="absolute -inset-[22%] rounded-full blur-[6px]"
          style={{
            background:
              "radial-gradient(circle, transparent 44%, rgba(253, 230, 138, 0.24) 52%, rgba(186, 230, 253, 0.34) 59%, rgba(252, 211, 77, 0.26) 65%, transparent 73%)",
          }}
        />
      </div>

      {/* Atmosfera ao redor da bússola — Modo Escuro (Brilho orbital integrado à Aurora) */}
      <div className="hidden dark:block pointer-events-none absolute inset-0">
        <div
          className="absolute -inset-[10%] rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(14, 116, 144, 0.28) 0%, rgba(61, 190, 139, 0.14) 46%, rgba(125, 211, 252, 0.10) 62%, transparent 76%)",
          }}
        />
        <div
          className="absolute -inset-[18%] rounded-full blur-[4px]"
          style={{
            background:
              "radial-gradient(circle, transparent 48%, rgba(56, 189, 248, 0.14) 56%, rgba(226, 232, 240, 0.24) 60.5%, rgba(61, 190, 139, 0.15) 65%, transparent 72%)",
          }}
        />
      </div>

      {/* Anéis orbitais, escala de graus, cardeais N/L/S/O e 4 pontos diagonais luminosos */}
      <CompassOrbitalDialSvg
        prefersReducedMotion={prefersReducedMotion}
        showLetters
        extendedHairlines
      />

      {/* Miolo da Bússola fiel ao logo oficial */}
      <div className="relative z-10 w-[53%] h-[53%] rounded-full flex items-center justify-center bg-gradient-to-b from-white via-[#F8FAFC] to-[#EAEFF5] dark:from-[#16243B]/95 dark:via-[#0D1728]/96 dark:to-[#08101E]/98 dark:backdrop-blur-md border border-white/95 dark:border-sky-300/30 shadow-[0_18px_38px_rgba(15,23,42,0.13),0_4px_12px_rgba(217,119,6,0.09),inset_0_2px_3px_rgba(255,255,255,1),inset_0_-4px_10px_rgba(148,163,184,0.24)] dark:shadow-[0_22px_48px_rgba(2,6,18,0.78),0_0_28px_rgba(56,189,248,0.15),inset_0_1.5px_1px_rgba(226,232,240,0.28),inset_0_-4px_12px_rgba(2,6,23,0.75)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[6.5%] rounded-full border border-slate-200/85 dark:border-sky-200/15 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)] dark:shadow-none"
        />
        <img
          src="/brand/logo-icon-light.png"
          alt=""
          decoding="async"
          className="block dark:hidden relative z-10 w-[76%] h-[76%] object-contain opacity-90"
        />
        <img
          src="/brand/logo-icon-dark.png"
          alt=""
          decoding="async"
          className="hidden dark:block relative z-10 w-[76%] h-[76%] object-contain drop-shadow-[0_2px_14px_rgba(125,211,252,0.22)]"
        />
      </div>
    </motion.div>
  );
}

/** Disco central da Bússola 3D Tátil com anéis, marcadores cardeais e resposta ao mouse ou giroscópio. */
function CompassStage({
  wrapperRef = null,
  direcaoAtiva,
  activeConfig,
  activeTilt,
  prefersReducedMotion = false,
  isInteracting = false,
  modoDetalhe = false,
  onActivate,
  onMouseEnter,
  onMouseMove,
  onMouseLeave,
  sizeClass = "w-[320px] h-[320px] xl:w-[370px] xl:h-[370px]",
}) {
  const haloUid = useId();
  const haloSkyId = `${haloUid}-halo-sky`;
  const haloChampagneId = `${haloUid}-halo-champagne`;

  return (
    <div
      ref={wrapperRef}
      onMouseEnter={onMouseEnter}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className={`relative z-10 aspect-square flex items-center justify-center select-none ${sizeClass} ${
        onMouseMove ? "cursor-grab active:cursor-grabbing" : ""
      }`}
      style={{
        perspective: "1400px",
        transformStyle: "preserve-3d",
      }}
    >
      {/* Halo circular acoplado 1:1 ao container de movimento da bússola (atrás dos cards em -z-10) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10 w-[124%] h-[124%]"
      >
        <div className="relative w-full h-full">
          {/* Modo Escuro: Anel oco luminoso em esmeralda, ciano e prateado */}
          <div
            className="hidden dark:block absolute inset-0 rounded-full blur-[8px]"
            style={{
              background:
                "radial-gradient(circle, transparent 0%, transparent 46%, rgba(16, 185, 129, 0.16) 54%, rgba(56, 189, 248, 0.24) 61%, rgba(226, 232, 240, 0.14) 65%, transparent 74%)",
            }}
          />
          <div
            className="hidden dark:block absolute inset-0 rounded-full blur-[2px] opacity-80"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(226, 232, 240, 0.22) 0deg, rgba(56, 189, 248, 0.26) 70deg, rgba(16, 185, 129, 0.22) 150deg, rgba(226, 232, 240, 0.24) 225deg, rgba(56, 189, 248, 0.22) 300deg, rgba(226, 232, 240, 0.22) 360deg)",
              maskImage:
                "radial-gradient(circle, transparent 56%, rgba(0,0,0,0.5) 60%, black 64.5%, rgba(0,0,0,0.45) 68.5%, transparent 71.5%)",
              WebkitMaskImage:
                "radial-gradient(circle, transparent 56%, rgba(0,0,0,0.5) 60%, black 64.5%, rgba(0,0,0,0.45) 68.5%, transparent 71.5%)",
            }}
          />

          {/* Modo Claro: Halo Solar concêntrico (azul-celeste -> dourado-champanhe + 5 anéis ópticos) */}
          <div className="block dark:hidden absolute inset-0">
            <div
              className="absolute inset-0 rounded-full blur-[2.5px]"
              style={{
                background:
                  "radial-gradient(circle, rgba(255, 255, 255, 0) 53%, rgba(186, 230, 253, 0.29) 58.5%, rgba(147, 197, 253, 0.27) 61.5%, rgba(255, 255, 255, 0.58) 64%, rgba(253, 230, 138, 0.45) 66.5%, rgba(252, 211, 77, 0.27) 69%, transparent 72.5%)",
              }}
            />
            <div
              className="absolute inset-0 rounded-full blur-[2px] opacity-70"
              style={{
                background:
                  "conic-gradient(from 0deg, rgba(253, 230, 138, 0.46) 0deg, rgba(255, 255, 255, 0.54) 50deg, rgba(186, 230, 253, 0.34) 120deg, rgba(253, 230, 138, 0.36) 185deg, rgba(255, 255, 255, 0.50) 245deg, rgba(186, 230, 253, 0.40) 310deg, rgba(253, 230, 138, 0.46) 360deg)",
                maskImage:
                  "radial-gradient(circle, transparent 56%, rgba(0,0,0,0.5) 60%, black 64.5%, rgba(0,0,0,0.5) 68.5%, transparent 71.5%)",
                WebkitMaskImage:
                  "radial-gradient(circle, transparent 56%, rgba(0,0,0,0.5) 60%, black 64.5%, rgba(0,0,0,0.5) 68.5%, transparent 71.5%)",
              }}
            />
            <svg viewBox="0 0 740 740" className="absolute inset-0 w-full h-full" fill="none">
              <defs>
                <linearGradient id={haloSkyId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(147, 197, 253, 0.30)" />
                  <stop offset="50%" stopColor="rgba(186, 230, 253, 0.36)" />
                  <stop offset="100%" stopColor="rgba(147, 197, 253, 0.24)" />
                </linearGradient>
                <linearGradient id={haloChampagneId} x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgba(252, 211, 77, 0.34)" />
                  <stop offset="50%" stopColor="rgba(253, 230, 138, 0.42)" />
                  <stop offset="100%" stopColor="rgba(245, 158, 11, 0.28)" />
                </linearGradient>
              </defs>
              <circle cx="370" cy="370" r="214" stroke={`url(#${haloSkyId})`} strokeWidth="0.95" />
              <circle cx="370" cy="370" r="224" stroke={`url(#${haloSkyId})`} strokeWidth="1.05" />
              <circle cx="370" cy="370" r="235" stroke={`url(#${haloSkyId})`} strokeWidth="0.9" />
              <circle cx="370" cy="370" r="248" stroke={`url(#${haloChampagneId})`} strokeWidth="1.1" />
              <circle cx="370" cy="370" r="258" stroke={`url(#${haloChampagneId})`} strokeWidth="0.85" strokeDasharray="4 6" />
            </svg>
          </div>
        </div>
      </div>

      {/* Aura radial suave ao redor da bússola */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-5 rounded-full blur-2xl opacity-75"
        style={{
          background: `radial-gradient(circle at center, ${activeConfig.glowVar} 0%, transparent 70%)`,
        }}
      />

      {/* Mostrador orbital unificado (anéis concêntricos, escala de graus, ponteiros cardeais e 4 pontos diagonais) */}
      <CompassOrbitalDialSvg
        prefersReducedMotion={prefersReducedMotion}
        showLetters={false}
        extendedHairlines={false}
        activeDirection={direcaoAtiva}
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
        className="absolute top-[14.1%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 min-w-[40px] min-h-[40px] flex items-center justify-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-pos rounded"
      >
        <span
          className={`text-xs sm:text-[13px] font-semibold tracking-wider leading-none transition-all ${
            direcaoAtiva === "north"
              ? "text-pos drop-shadow-[0_0_8px_rgb(var(--pos)/0.6)]"
              : "text-slate-700/85 dark:text-slate-200/85 group-hover:text-pos"
          }`}
        >
          N
        </span>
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
        className="absolute right-[14.1%] top-1/2 translate-x-1/2 -translate-y-1/2 z-30 min-w-[40px] min-h-[40px] flex items-center justify-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
      >
        <span
          className={`text-xs sm:text-[13px] font-semibold tracking-wider leading-none transition-all ${
            direcaoAtiva === "east"
              ? "text-accent drop-shadow-[0_0_8px_rgb(var(--accent)/0.6)]"
              : "text-slate-700/85 dark:text-slate-200/85 group-hover:text-accent"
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
        className="absolute bottom-[14.1%] left-1/2 -translate-x-1/2 translate-y-1/2 z-30 min-w-[40px] min-h-[40px] flex items-center justify-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-pos rounded"
      >
        <span
          className={`text-xs sm:text-[13px] font-semibold tracking-wider leading-none transition-all ${
            direcaoAtiva === "south"
              ? "text-pos drop-shadow-[0_0_8px_rgb(var(--pos)/0.6)]"
              : "text-slate-700/85 dark:text-slate-200/85 group-hover:text-pos"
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
        className="absolute left-[14.1%] top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 min-w-[40px] min-h-[40px] flex items-center justify-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
      >
        <span
          className={`text-xs sm:text-[13px] font-semibold tracking-wider leading-none transition-all ${
            direcaoAtiva === "west"
              ? "text-accent drop-shadow-[0_0_8px_rgb(var(--accent)/0.6)]"
              : "text-slate-700/85 dark:text-slate-200/85 group-hover:text-accent"
          }`}
        >
          O
        </span>
      </button>

      {/* Prato 3D Tátil da Bússola (Alvo de inclinação e sombra dinâmica preservadas) */}
      <div
        className="relative z-20 w-[55%] h-[55%] rounded-full flex items-center justify-center bg-gradient-to-b from-white via-[#F8FAFC] to-[#EAEFF5] dark:from-[#16243B]/95 dark:via-[#0D1728]/96 dark:to-[#08101E]/98 dark:backdrop-blur-md border border-white/95 dark:border-sky-300/30 will-change-transform"
        style={{
          boxShadow: `var(--card-highlight), 0 12px 36px rgba(0, 0, 0, 0.35), 0 0 24px ${activeConfig.glowVar}`,
          transition: isInteracting
            ? "transform 0.12s ease-out, box-shadow 0.3s ease"
            : "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.5s ease",
          transform: `perspective(1400px) rotateX(var(--compass-rx, ${activeTilt.rotateX}deg)) rotateY(var(--compass-ry, ${activeTilt.rotateY}deg)) rotateZ(var(--compass-rz, ${activeTilt.rotateZ}deg)) scale(var(--compass-sc, ${activeTilt.scale}))`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[6.5%] rounded-full border border-slate-200/85 dark:border-sky-200/15 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)] dark:shadow-none"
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
          className="block dark:hidden w-[76%] h-[76%] object-contain relative z-10 pointer-events-none select-none opacity-90"
        />
        <img
          src="/brand/logo-icon-dark.png"
          alt="Bússola Norteia MEI"
          decoding="async"
          className="hidden dark:block w-[76%] h-[76%] object-contain relative z-10 pointer-events-none select-none drop-shadow-[0_2px_18px_rgb(var(--pos)/0.25)]"
        />
      </div>
    </div>
  );
}
