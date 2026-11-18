import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Calculator,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  FileText,
  Gauge,
  LogIn,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { StatusChip, ThemeToggle } from '@/components/ui';
import { useStore } from '@/data/store';
import { useToast } from '@/components/Toast';
import { fiscalConfig } from '@/data/fiscalConfig';
import {
  EXEMPLOS_PRECO_CERTO,
  calcularPrecoCerto,
} from '@/features/precoCerto/calcPrecoCerto';
import { money } from '@/lib/format';
import { dur, ease } from '@/lib/motion';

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

const TEMPO_TROCA_CARDEAL_MS = 7500;

const CARDINAL_ORDER = ['north', 'east', 'south', 'west'];

const CARDINAL_CONFIGS = {
  north: {
    id: 'limite',
    sigla: 'N',
    nome: 'Norte (N)',
    titulo: 'Termômetro do Teto Anual',
    rotateX: 18,
    rotateY: 0,
    rotateZ: 0,
    glowVar: 'rgb(var(--pos) / 0.16)',
    accentTone: 'pos',
  },
  east: {
    id: 'das',
    sigla: 'L',
    nome: 'Leste (L)',
    titulo: 'Guia DAS do mês',
    rotateX: 0,
    rotateY: 18,
    rotateZ: 3,
    glowVar: 'rgb(var(--accent) / 0.16)',
    accentTone: 'accent',
  },
  south: {
    id: 'preco-certo',
    sigla: 'S',
    nome: 'Sul (S)',
    titulo: 'Preço certo, sem prejuízo',
    rotateX: -18,
    rotateY: 0,
    rotateZ: 0,
    glowVar: 'rgb(var(--pos) / 0.15)',
    accentTone: 'pos',
  },
  west: {
    id: 'caixa',
    sigla: 'O',
    nome: 'Oeste (O)',
    titulo: 'Resultado do mês',
    rotateX: 0,
    rotateY: -18,
    rotateZ: -3,
    glowVar: 'rgb(var(--accent) / 0.16)',
    accentTone: 'accent',
  },
};

const SERIES_CAIXA_EXEMPLO = [
  { mes: 'Mai', h: 42 },
  { mes: 'Jun', h: 65 },
  { mes: 'Jul', h: 52 },
  { mes: 'Ago', h: 78 },
  { mes: 'Set', h: 64 },
  { mes: 'Out', h: 92 },
];

const MODULOS_SISTEMA = [
  {
    id: 'central-das',
    Icon: CalendarCheck2,
    titulo: 'Central do DAS & Apoio ao MEI',
    subtitulo: 'Obrigações e tranquilidade em um só lugar',
    descricao:
      'Acompanhe a guia mensal com vencimento no dia 20, prepare a Declaração Anual (DASN-SIMEI até 31 de maio), simule o teto anual e siga o checklist de Saúde do MEI.',
    cta: 'Explorar Central do DAS',
    rota: '/das',
  },
  {
    id: 'preco-certo',
    Icon: Calculator,
    titulo: 'Calculadora Preço Certo',
    badge: 'Novo',
    subtitulo: 'Formação de preço em 4 passos',
    descricao:
      'Some materiais, mão de obra e custos do mês para descobrir o preço mínimo sem prejuízo e quanto realmente sobra de lucro por serviço ou produto.',
    cta: 'Testar Preço Certo',
    rota: '/preco-certo',
  },
  {
    id: 'recibos-nfse',
    Icon: FileText,
    titulo: 'Recibos em PDF & Guia de NFS-e',
    subtitulo: 'Documente vendas com rapidez',
    descricao:
      'Gere recibos completos ("RECEBI" ou "RECEBEMOS") com envio fácil para WhatsApp e e-mail, além do passo a passo para emitir NFS-e gratuita no Emissor Nacional.',
    cta: 'Ver Recibos e Notas',
    rota: '/notas',
  },
  {
    id: 'caixa-diario',
    Icon: Wallet,
    titulo: 'Caixa Diário & Importação Local',
    subtitulo: 'Entradas e saídas sem termos contábeis',
    descricao:
      'Registre vendas em PIX, dinheiro, débito ou crédito em poucos toques e importe extratos (OFX/CSV) ou notas (XML/PDF) direto no seu navegador.',
    cta: 'Ver Faturamento',
    rota: '/financeiro',
  },
];

const PILARES_PRODUTO = [
  {
    Icon: Compass,
    titulo: 'Orienta sem nunca obrigar',
    texto:
      'Traduzimos termos como DAS, DASN-SIMEI, NFS-e e CNAE para a linguagem do dia a dia, avisando o próximo passo com clareza e sem bloqueios.',
  },
  {
    Icon: Smartphone,
    titulo: 'Agilidade no celular e computador',
    texto:
      'Instalável como aplicativo (PWA) para registrar vendas entre atendimentos, com processamento local que mantém seus arquivos e dados no navegador.',
  },
  {
    Icon: ShieldCheck,
    titulo: 'Regras centralizadas e transparência',
    texto:
      'Limites, alíquotas e prazos fiscais atualizados em uma fonte única, acompanhados de diretório opcional caso queira consultar um contador.',
  },
];

/** Cartão de um dos 4 pontos cardeais migrado da antiga vitrine de login. */
function CardinalPillarCard({
  direction,
  active,
  onActivate,
  onTestarPrecoCerto,
  compact = false,
}) {
  const cfg = CARDINAL_CONFIGS[direction];
  const isAccent = cfg.accentTone === 'accent';

  const cardHighlightStyle = active
    ? {
        borderColor: isAccent
          ? 'rgb(var(--accent) / 0.6)'
          : 'rgb(var(--pos) / 0.6)',
        boxShadow: isAccent
          ? 'var(--card-highlight), 0 0 0 1px rgb(var(--accent) / 0.25), 0 14px 30px -14px rgb(var(--accent) / 0.35)'
          : 'var(--card-highlight), 0 0 0 1px rgb(var(--pos) / 0.25), 0 14px 30px -14px rgb(var(--pos) / 0.35)',
      }
    : undefined;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={active}
      onMouseEnter={() => onActivate(direction)}
      onFocus={() => onActivate(direction)}
      onClick={() => onActivate(direction)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate(direction);
        }
      }}
      style={cardHighlightStyle}
      className={`card overflow-hidden text-left transition-all duration-300 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        compact ? 'p-3.5 sm:p-4' : 'p-3.5 xl:p-4'
      } ${
        active
          ? '-translate-y-0.5'
          : 'hover:border-accent/40 hover:-translate-y-0.5 opacity-95 hover:opacity-100'
      }`}
    >
      {direction === 'north' && (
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
                  <h3 className="text-body font-semibold text-ink truncate">
                    {cfg.titulo}
                  </h3>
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

          <div className="h-2 w-full rounded-full bg-sunken overflow-hidden relative">
            <span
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
              <Gauge className="w-3.5 h-3.5 text-pos shrink-0" aria-hidden="true" />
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

      {direction === 'east' && (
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
                <h3 className="text-body font-semibold text-ink truncate">
                  {cfg.titulo}
                </h3>
              </div>
            </div>
            <StatusChip tone="warn" className="shrink-0">
              Vence dia {fiscalConfig.diaVencimentoDAS}
            </StatusChip>
          </div>

          <p className="text-aux text-ink3 num leading-snug">
            Aposentadoria (INSS de {PCT_INSS}%) + imposto da atividade (ISS/ICMS)
          </p>

          <div className="rounded-ctl bg-sunken/70 p-2.5 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <p className="text-[11px] text-ink3">Valor esperado da guia</p>
              <p className="text-card font-semibold text-ink num">
                {money(VALOR_DAS_SERVICOS)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-ctl bg-surface px-2.5 py-1 text-aux font-medium text-ink border border-line">
              <CheckCircle2 className="w-3.5 h-3.5 text-pos" aria-hidden="true" />
              Passo a passo oficial
            </span>
          </div>

          <p className="text-aux text-ink2 leading-relaxed">
            Copie seu CNPJ com um toque e siga o passo a passo oficial sem sustos.
          </p>
        </div>
      )}

      {direction === 'south' && (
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
                  <h3 className="text-body font-semibold text-ink truncate">
                    {cfg.titulo}
                  </h3>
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
              className="btn btn-secondary btn-sm shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>Testar o Preço Certo</span>
            </button>
          </div>

          <p className="text-aux text-ink2 num leading-relaxed">
            Preço mínimo {money(EXEMPLO_SLIDE_PRECO.precoMinimo)}: descubra em 4 passos quanto cobrar sem prejuízo.
          </p>
        </div>
      )}

      {direction === 'west' && (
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
                <h3 className="text-body font-semibold text-ink truncate">
                  {cfg.titulo}
                </h3>
              </div>
            </div>
            <StatusChip tone="pos" className="num shrink-0">
              +R$ 3.620,00
            </StatusChip>
          </div>

          <p className="text-aux text-ink3 leading-snug">
            O que entrou e saiu, sem termos contábeis
          </p>

          <div className="rounded-ctl bg-sunken/60 px-2.5 py-2 space-y-1">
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
            Vendas (PIX, dinheiro ou cartão), recibos em PDF e extratos direto no navegador.
          </p>
        </div>
      )}
    </div>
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

  const [direcaoAtiva, setDirecaoAtiva] = useState('north');
  const [pausado, setPausado] = useState(false);
  const [hoveringCompass, setHoveringCompass] = useState(false);
  const [tiltOverride, setTiltOverride] = useState(null);
  const [escutarGyro, setEscutarGyro] = useState(false);
  const [gyroAtivo, setGyroAtivo] = useState(false);
  const [gyroTilt, setGyroTilt] = useState(null);
  const [precisaPermissaoGyro, setPrecisaPermissaoGyro] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function',
  );

  // Parallax no scroll para revelar o restante do site sobre a dobra da bússola
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const bgParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 120],
  );
  const compassParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 68],
  );
  const compassParallaxScale = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [1, 1] : [1, 0.92],
  );
  const compassParallaxOpacity = useTransform(
    scrollYProgress,
    [0, 0.85, 1],
    prefersReducedMotion ? [1, 1, 1] : [1, 0.72, 0.35],
  );
  const cardsParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 26],
  );
  const featureBarParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [14, -14],
  );

  // Rotação automática suave entre os pontos cardeais quando o usuário não está interagindo
  useEffect(() => {
    if (pausado || hoveringCompass || gyroAtivo || prefersReducedMotion)
      return undefined;
    const t = setInterval(() => {
      setDirecaoAtiva((prev) => {
        const idx = CARDINAL_ORDER.indexOf(prev);
        return CARDINAL_ORDER[(idx + 1) % CARDINAL_ORDER.length];
      });
    }, TEMPO_TROCA_CARDEAL_MS);
    return () => clearInterval(t);
  }, [pausado, hoveringCompass, gyroAtivo, prefersReducedMotion]);

  const processarOrientacao = useCallback(
    (e) => {
      if (prefersReducedMotion) return;
      let heading = null;
      if (
        typeof e.webkitCompassHeading === 'number' &&
        !Number.isNaN(e.webkitCompassHeading)
      ) {
        heading = e.webkitCompassHeading;
      } else if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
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

      const beta = typeof e.beta === 'number' ? e.beta : 45;
      const gamma = typeof e.gamma === 'number' ? e.gamma : 0;
      const rotateX = Math.max(-16, Math.min(16, (beta - 45) * -0.35));
      const rotateY = Math.max(-16, Math.min(16, gamma * 0.4));

      setGyroTilt({
        rotateX: Number(rotateX.toFixed(2)),
        rotateY: Number(rotateY.toFixed(2)),
        rotateZ: Number((-continuousHeadingRef.current).toFixed(2)),
        scale: 1.03,
      });

      if (lastCardinalHeadingRef.current === null) {
        lastCardinalHeadingRef.current = heading;
      } else {
        const diffFromLast = Math.abs(
          ((heading - lastCardinalHeadingRef.current + 540) % 360) - 180,
        );
        if (diffFromLast >= 18) {
          lastCardinalHeadingRef.current = heading;
          if (heading >= 315 || heading < 45) setDirecaoAtiva('north');
          else if (heading >= 45 && heading < 135) setDirecaoAtiva('east');
          else if (heading >= 135 && heading < 225) setDirecaoAtiva('south');
          else setDirecaoAtiva('west');
        }
      }
    },
    [prefersReducedMotion],
  );

  // Ativa o giroscópio automaticamente em dispositivos móveis que não exigem permissão explícita (ex.: Android)
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof DeviceOrientationEvent === 'undefined'
    )
      return;
    const isTouchDevice =
      window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window;
    if (!isTouchDevice) return;
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') {
      setEscutarGyro(true);
    }
  }, []);

  useEffect(() => {
    if (!escutarGyro || prefersReducedMotion) return undefined;
    const hasAbsolute = 'ondeviceorientationabsolute' in window;
    const eventName = hasAbsolute
      ? 'deviceorientationabsolute'
      : 'deviceorientation';
    window.addEventListener(eventName, processarOrientacao, true);
    return () => window.removeEventListener(eventName, processarOrientacao, true);
  }, [escutarGyro, prefersReducedMotion, processarOrientacao]);

  const ativarGiroscopio = async () => {
    if (typeof DeviceOrientationEvent === 'undefined') return;
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res === 'granted') {
          setPrecisaPermissaoGyro(false);
          setEscutarGyro(true);
        } else {
          toast('Permissão do sensor de movimento recusada no navegador.', 'info');
        }
      } catch {
        toast('Não foi possível acessar o giroscópio neste dispositivo.', 'info');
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
    setTiltOverride({
      rotateX: Number((-deltaY * maxTilt).toFixed(2)),
      rotateY: Number((deltaX * maxTilt).toFixed(2)),
      rotateZ: Number((deltaX * 3).toFixed(2)),
      scale: 1.05,
    });

    if (Math.abs(deltaY) > Math.abs(deltaX)) {
      if (deltaY < -0.25) ativarDirecao('north');
      else if (deltaY > 0.25) ativarDirecao('south');
    } else if (deltaX > 0.25) {
      ativarDirecao('east');
    } else if (deltaX < -0.25) {
      ativarDirecao('west');
    }
  };

  const handleCompassMouseMove = (e) => {
    atualizarInclinacaoBussola(e.clientX, e.clientY, e.currentTarget);
  };

  const handleCompassMouseLeave = () => {
    setHoveringCompass(false);
    setPausado(false);
    setTiltOverride(null);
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
          : CARDINAL_ORDER[(idx - 1 + CARDINAL_ORDER.length) % CARDINAL_ORDER.length];
      });
    }
    setPausado(false);
  };

  const handleMobileTouchCancel = () => {
    touchGestureRef.current = null;
    setPausado(false);
  };

  const abrirDemo = (destino = '/') => {
    verDemonstracao();
    toast(
      destino === '/preco-certo'
        ? 'Você está explorando o Preço Certo com dados de exemplo.'
        : 'Você está explorando o painel com dados de exemplo.',
    );
    navigate(destino);
  };

  const rolarParaConteudo = (e) => {
    e.preventDefault();
    document.getElementById('conteudo-principal')?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const activeConfig = CARDINAL_CONFIGS[direcaoAtiva] || CARDINAL_CONFIGS.north;
  const activeTilt = prefersReducedMotion
    ? { rotateX: 0, rotateY: 0, rotateZ: 0, scale: 1 }
    : tiltOverride ||
      (gyroAtivo && gyroTilt
        ? gyroTilt
        : {
            rotateX: activeConfig.rotateX,
            rotateY: activeConfig.rotateY,
            rotateZ: activeConfig.rotateZ,
            scale: 1.03,
          });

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
        className="relative w-full min-h-[100dvh] lg:h-[100dvh] lg:min-h-[640px] lg:max-h-[1040px] flex flex-col justify-between items-center overflow-hidden px-4 sm:px-6 lg:px-8 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3"
      >
        {/* Luzes atmosféricas sutis com paralaxe no scroll */}
        <motion.div
          aria-hidden="true"
          style={{ y: bgParallaxY }}
          className="pointer-events-none fixed inset-0 overflow-hidden z-0"
        >
          <div
            className="absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[380px] rounded-full opacity-55 dark:opacity-35 blur-[130px]"
            style={{
              background:
                'radial-gradient(circle, rgb(var(--pos) / 0.18), transparent 70%)',
            }}
          />
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full opacity-40 dark:opacity-25 blur-[120px]"
            style={{
              background:
                'radial-gradient(circle, rgb(var(--accent) / 0.14), transparent 70%)',
            }}
          />
          <div
            className="absolute bottom-0 right-1/4 w-[420px] h-[300px] rounded-full opacity-45 dark:opacity-25 blur-[120px]"
            style={{
              background:
                'radial-gradient(circle, rgb(var(--accent) / 0.14), transparent 70%)',
            }}
          />
        </motion.div>

        {/* Header superior com a mesma logo da Visão Geral + acesso ao Login / Demonstração */}
        <header className="relative z-30 w-full max-w-7xl mx-auto flex items-center justify-between gap-3 py-1">
          <Link
            to="/"
            aria-label="Norteia MEI — Início"
            className="inline-flex items-center select-none shrink-0"
          >
            <img
              src="/brand/logo-full-light.png"
              alt="Norteia MEI"
              className="block dark:hidden h-10 sm:h-[58px] md:h-[66px] w-auto max-w-[135px] sm:max-w-none object-contain opacity-90"
            />
            <img
              src="/brand/logo-full-dark.png"
              alt="Norteia MEI"
              className="hidden dark:block h-10 sm:h-[58px] md:h-[66px] w-auto max-w-[135px] sm:max-w-none object-contain opacity-95"
            />
          </Link>

          <nav
            aria-label="Acesso e exploração"
            className="flex items-center gap-2 sm:gap-2.5"
          >
            {/* <a
              href="#conteudo-principal"
              onClick={rolarParaConteudo}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-ctl text-aux font-medium text-ink2 hover:text-ink transition-colors"
            >
              <span>Explorar</span>
              <ArrowDown className="w-3.5 h-3.5 text-pos" aria-hidden="true" />
            </a> */}

            <button
              type="button"
              onClick={() => abrirDemo('/')}
              className="btn btn-ghost btn-sm hidden sm:inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>Testar exemplo</span>
            </button>

            <Link
              to="/entrar?aba=criar"
              className="btn btn-secondary btn-sm hidden xs:inline-flex items-center gap-1.5"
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

            <div
              className="w-9 h-9 rounded-full bg-surface flex items-center justify-center overflow-hidden shrink-0"
              style={{
                border: '1px solid var(--card-border)',
                boxShadow: 'var(--card-highlight)',
              }}
            >
              <ThemeToggle className="!min-w-0 !min-h-0 w-9 h-9 !rounded-full" />
            </div>
          </nav>
        </header>

        {/* Palco Central: Cruz Cardinal (Desktop lg+) + Grade Empilhada (< lg) */}
        <div className="relative z-20 w-full max-w-7xl mx-auto flex-1 flex flex-col items-center justify-start pt-6 pb-3 lg:justify-center lg:py-1 min-h-0">
          {/* Desktop (lg+): Cruz Cardeal simétrica em torno da Bússola */}
          <div className="hidden lg:flex flex-col items-center justify-center gap-2.5 xl:gap-5 w-full">
            {/* NORTE (N) */}
            <motion.div
              style={{ y: cardsParallaxY }}
              className="w-full max-w-[420px] z-30"
            >
              <CardinalPillarCard
                direction="north"
                active={direcaoAtiva === 'north'}
                onActivate={ativarDirecao}
                onTestarPrecoCerto={() => abrirDemo('/preco-certo')}
              />
            </motion.div>

            {/* LINHA CENTRAL: OESTE (O) — BÚSSOLA 3D — LESTE (L) */}
            <div className="flex items-center justify-center gap-5 xl:gap-12 w-full">
              <motion.div
                style={{ y: cardsParallaxY }}
                className="flex-1 min-w-0 z-30"
              >
                <CardinalPillarCard
                  direction="west"
                  active={direcaoAtiva === 'west'}
                  onActivate={ativarDirecao}
                  onTestarPrecoCerto={() => abrirDemo('/preco-certo')}
                />
              </motion.div>

              {/* Bússola 3D Tátil (Desktop) */}
              <motion.div
                style={{
                  y: compassParallaxY,
                  scale: compassParallaxScale,
                  opacity: compassParallaxOpacity,
                }}
                className="shrink-0 z-10"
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
                  sizeClass="w-[clamp(250px,36dvh,390px)] h-[clamp(250px,36dvh,390px)]"
                />
              </motion.div>

              <motion.div
                style={{ y: cardsParallaxY }}
                className="flex-1 min-w-0 z-30"
              >
                <CardinalPillarCard
                  direction="east"
                  active={direcaoAtiva === 'east'}
                  onActivate={ativarDirecao}
                  onTestarPrecoCerto={() => abrirDemo('/preco-certo')}
                />
              </motion.div>
            </div>

            {/* SUL (S) */}
            <motion.div
              style={{ y: cardsParallaxY }}
              className="w-full max-w-[420px] z-30"
            >
              <CardinalPillarCard
                direction="south"
                active={direcaoAtiva === 'south'}
                onActivate={ativarDirecao}
                onTestarPrecoCerto={() => abrirDemo('/preco-certo')}
              />
            </motion.div>
          </div>

          {/* Mobile & Tablet (< lg): Introdução clara no topo + distância até a bússola + seletor cardeal + card ativo */}
          <div className="flex lg:hidden flex-col items-center gap-2.5 w-full max-w-lg mx-auto">
            <div className="text-center space-y-1.5 px-1 mb-12 sm:mb-5">
              <h2 className="text-[21px] sm:text-[25px] leading-tight font-semibold text-ink tracking-tight">
                Painel diário e guia fiscal do seu MEI
              </h2>
              <p className="text-aux sm:text-body text-ink2 max-w-md mx-auto leading-relaxed">
                Organize vendas, recibos, preços e obrigações do CNPJ em um só lugar, sem termos contábeis.
              </p>
            </div>

            <CompassStage
              direcaoAtiva={direcaoAtiva}
              activeConfig={activeConfig}
              activeTilt={activeTilt}
              isInteracting={gyroAtivo}
              onActivate={ativarDirecao}
              sizeClass="w-[270px] h-[270px] sm:w-[320px] sm:h-[320px]"
            />

            {precisaPermissaoGyro && !gyroAtivo && (
              <button
                type="button"
                onClick={ativarGiroscopio}
                className="btn btn-secondary btn-sm inline-flex items-center gap-1.5 mt-2"
              >
                <Compass className="w-3.5 h-3.5 text-pos" aria-hidden="true" />
                <span>Ativar bússola do aparelho</span>
              </button>
            )}

            {/* Seletor rápido dos 4 pontos cardeais */}
            <div
              role="tablist"
              aria-label="Pontos cardeais do Norteia MEI"
              className="grid grid-cols-4 gap-1.5 w-full mt-4 sm:mt-5"
            >
              {[
                { dir: 'north', sigla: 'N', label: 'Teto' },
                { dir: 'east', sigla: 'L', label: 'DAS' },
                { dir: 'south', sigla: 'S', label: 'Preço' },
                { dir: 'west', sigla: 'O', label: 'Caixa' },
              ].map(({ dir, sigla, label }) => {
                const ativo = direcaoAtiva === dir;
                const isAccent = CARDINAL_CONFIGS[dir].accentTone === 'accent';
                return (
                  <button
                    key={dir}
                    type="button"
                    role="tab"
                    aria-selected={ativo}
                    onClick={() => ativarDirecao(dir)}
                    className={`min-h-[40px] px-2 py-1.5 rounded-ctl border text-aux font-medium transition-all flex items-center justify-center gap-1.5 ${
                      ativo
                        ? isAccent
                          ? 'bg-accent-soft border-accent/50 text-accent font-semibold'
                          : 'bg-pos-soft border-pos/50 text-pos font-semibold'
                        : 'bg-surface/75 border-line text-ink2 hover:text-ink'
                    }`}
                  >
                    <span className="font-bold">{sigla}</span>
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Card ativo sincronizado com a bússola (suporta deslize lateral no toque) */}
            <div
              className="w-full touch-pan-y"
              onTouchStart={handleMobileTouchStart}
              onTouchEnd={handleMobileTouchEnd}
              onTouchCancel={handleMobileTouchCancel}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={direcaoAtiva}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: dur.fast, ease }}
                >
                  <CardinalPillarCard
                    direction={direcaoAtiva}
                    active
                    onActivate={ativarDirecao}
                    onTestarPrecoCerto={() => abrirDemo('/preco-certo')}
                    compact
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Indicador de rolagem "Role para explorar mais" */}
        <a
          href="#conteudo-principal"
          onClick={rolarParaConteudo}
          className="relative z-30 group inline-flex flex-col items-center gap-1 pt-2 text-ink3 hover:text-pos transition-colors"
        >
          <span className="text-[11px] font-medium tracking-widest uppercase">
            Role para explorar mais
          </span>
          <ArrowDown
            className="w-4 h-4 text-pos transition-transform group-hover:translate-y-0.5"
            aria-hidden="true"
          />
        </a>
      </section>

      {/* =====================================================================
          DOBRA 2: INTRODUÇÃO DINÂMICA COM PARALAXE E ANIMAÇÕES AO ROLAR
         ===================================================================== */}
      <section
        id="conteudo-principal"
        className="relative z-20 w-full bg-page border-t border-line py-20 lg:py-28 px-4 sm:px-6 lg:px-10 shadow-[0_-24px_60px_rgba(0,0,0,0.18)]"
      >
        <div className="max-w-5xl mx-auto space-y-20">
          {/* Cabeçalho de abertura */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: dur.slow, ease }}
            className="space-y-4 max-w-2xl"
          >
            <h1 className="text-[28px] sm:text-[36px] leading-tight font-semibold text-ink tracking-tight">
              Seu MEI com rumo, sem complicação.
            </h1>
            <p className="text-body sm:text-[16px] sm:leading-relaxed text-ink2">
              O Norteia MEI conecta o controle comercial do dia a dia com a tranquilidade fiscal do seu CNPJ — em linguagem simples, sem termos contábeis e sem bloqueios.
            </p>
          </motion.div>

          {/* Vitrine Expandida em Paralaxe: Termômetro do Teto Anual & Simulador */}
          <motion.div
            style={{ y: featureBarParallaxY }}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: dur.slow, ease }}
            className="card overflow-hidden p-5 sm:p-7 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="icon-tile w-10 h-10 shrink-0 bg-pos-soft text-pos">
                  <TrendingUp className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-card sm:text-[18px] font-semibold text-ink">
                    Termômetro do Teto Anual & Simulador de Ritmo
                  </h2>
                  <p className="text-aux text-ink3 num">
                    Limite legal padrão: {money(fiscalConfig.limiteAnual)} / ano (com ajuste automático no ano de abertura)
                  </p>
                </div>
              </div>
              <StatusChip tone="pos" className="self-start sm:self-auto shrink-0">
                Zona segura
              </StatusChip>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 num">
              <span className="text-stat sm:text-[32px] sm:leading-[38px] font-semibold text-ink">
                {money(FATURADO_EXEMPLO)}
              </span>
              <span className="text-body font-medium text-pos">
                {PCT_LIVRE_EXEMPLO}% livre ({money(LIVRE_EXEMPLO)})
              </span>
            </div>

            <div className="relative h-3 w-full rounded-full bg-sunken overflow-hidden">
              <span
                aria-hidden="true"
                title="80% — início da faixa de atenção"
                className="absolute top-0 bottom-0 w-0.5 bg-surface z-10"
                style={{ left: `${PCT_ZONA_ATENCAO}%` }}
              />
              <motion.div
                initial={prefersReducedMotion ? false : { width: 0 }}
                whileInView={{ width: `${Math.round(PCT_EXEMPLO_LIMITE * 100)}%` }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.75, ease }}
                className="h-full rounded-full bg-pos"
              />
            </div>

            <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-aux text-ink2">
              <span className="inline-flex items-center gap-2 num">
                <Gauge className="w-4 h-4 text-pos shrink-0" aria-hidden="true" />
                <span>
                  Ritmo sugerido até dezembro:{' '}
                  <strong className="text-ink font-semibold">
                    até {money(RITMO_SEGURO_EXEMPLO)}/mês
                  </strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => abrirDemo('/simulador')}
                className="btn btn-secondary btn-sm self-start sm:self-auto"
              >
                <span>Simular vendas com exemplo</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </motion.div>

          {/* Os 4 Módulos Reais do Norteia MEI */}
          <div className="space-y-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: dur.slow, ease }}
              className="max-w-2xl space-y-2"
            >
              <h2 className="text-[22px] sm:text-[26px] font-semibold text-ink tracking-tight">
                Da venda no dia a dia à entrega anual do MEI
              </h2>
              <p className="text-body text-ink2">
                Cada ferramenta resolve uma tarefa real sem exigir conhecimento contábil.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {MODULOS_SISTEMA.map((mod, idx) => {
                const Icon = mod.Icon;
                return (
                  <motion.article
                    key={mod.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: dur.slow,
                      delay: prefersReducedMotion ? 0 : idx * 0.06,
                      ease,
                    }}
                    className="card card-hover overflow-hidden p-5 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="icon-tile w-10 h-10 shrink-0">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-card font-semibold text-ink">
                              {mod.titulo}
                            </h3>
                            {mod.badge && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                                {mod.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-aux text-ink3">{mod.subtitulo}</p>
                        </div>
                      </div>

                      <p className="text-body text-ink2 leading-relaxed">
                        {mod.descricao}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-line flex justify-end">
                      <button
                        type="button"
                        onClick={() => abrirDemo(mod.rota)}
                        className="btn btn-link text-aux inline-flex items-center gap-1"
                      >
                        <span>{mod.cta}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>

          {/* 3 Pilares de Produto (PRODUCT.md) */}
          <div className="pt-12 border-t border-line space-y-8">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: dur.slow, ease }}
              className="max-w-2xl space-y-2"
            >
              <h2 className="text-[22px] sm:text-[26px] font-semibold text-ink tracking-tight">
                Criado para quem empreende sozinho
              </h2>
              <p className="text-body text-ink2">
                Feito para prestadores de serviços, comércio e produção artesanal manterem o negócio organizado em minutos.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PILARES_PRODUTO.map(({ Icon, titulo, texto }, idx) => (
                <motion.div
                  key={titulo}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: dur.slow,
                    delay: prefersReducedMotion ? 0 : idx * 0.06,
                    ease,
                  }}
                  className="card p-5 space-y-3"
                >
                  <div className="icon-tile w-9 h-9">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-card font-semibold text-ink">{titulo}</h3>
                  <p className="text-body text-ink2 leading-relaxed">{texto}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* CTA Final para Login / Criação de Conta / Demonstração */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: dur.slow, ease }}
            className="card overflow-hidden p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-accent-soft/45 border-accent/25"
          >
            <div className="max-w-xl space-y-2">
              <h2 className="text-[22px] sm:text-[26px] font-semibold text-ink tracking-tight">
                Pronto para dar rumo ao seu MEI?
              </h2>
              <p className="text-body text-ink2 leading-relaxed">
                Crie sua conta gratuita para registrar seus próprios lançamentos ou teste agora o painel completo com dados de exemplo.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link to="/entrar?aba=criar" className="btn btn-primary">
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Criar conta gratuita</span>
              </Link>
              <Link to="/entrar" className="btn btn-secondary">
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Entrar</span>
              </Link>
              <button
                type="button"
                onClick={() => abrirDemo('/')}
                className="btn btn-ghost inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
                <span>Explorar exemplo</span>
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Rodapé transparente alinhado ao PRODUCT.md */}
      <footer className="relative z-20 w-full bg-surface/60 border-t border-line">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-line">
            <div className="inline-flex items-center select-none">
              <img
                src="/brand/logo-full-light.png"
                alt="Norteia MEI"
                className="block dark:hidden h-9 w-auto object-contain opacity-90"
              />
              <img
                src="/brand/logo-full-dark.png"
                alt="Norteia MEI"
                className="hidden dark:block h-9 w-auto object-contain opacity-95"
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 text-aux text-ink2">
              <button
                type="button"
                onClick={() => abrirDemo('/das')}
                className="hover:text-ink transition-colors"
              >
                Central do DAS
              </button>
              <button
                type="button"
                onClick={() => abrirDemo('/preco-certo')}
                className="hover:text-ink transition-colors"
              >
                Preço Certo
              </button>
              <button
                type="button"
                onClick={() => abrirDemo('/notas')}
                className="hover:text-ink transition-colors"
              >
                Recibos e Notas
              </button>
              <Link to="/entrar" className="hover:text-ink transition-colors font-medium text-accent">
                Acessar conta
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-aux text-ink3">
            <p>
              Norteia MEI — Seu MEI com rumo, sem complicação. Ferramenta independente de organização e orientação.
            </p>
            <p>
              Sem vínculo governamental · Não substitui contabilidade.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Disco central da Bússola 3D Tátil com anéis, marcadores cardeais e resposta ao mouse ou giroscópio. */
function CompassStage({
  wrapperRef = null,
  direcaoAtiva,
  activeConfig,
  activeTilt,
  isInteracting = false,
  onActivate,
  onMouseEnter,
  onMouseMove,
  onMouseLeave,
  sizeClass = 'w-[520px] h-[320px] xl:w-[370px] xl:h-[370px]',
}) {
  return (
    <div
      ref={wrapperRef}
      onMouseEnter={onMouseEnter}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className={`relative flex items-center justify-center select-none ${sizeClass} ${
        onMouseMove ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
      style={{
        perspective: '1400px',
        transformStyle: 'preserve-3d',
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
        className="absolute inset-0 rounded-full border border-pos/25 pointer-events-none"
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
        onMouseEnter={() => onActivate('north')}
        onClick={() => onActivate('north')}
        aria-label="Focar Norte: Termômetro do Teto Anual"
        className="absolute top-1 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-pos rounded"
      >
        <span
          className={`text-sm sm:text-base font-bold transition-colors ${
            direcaoAtiva === 'north' ? 'text-pos' : 'text-ink3 group-hover:text-pos'
          }`}
        >
          N
        </span>
        <span
          className={`w-1.5 h-1.5 rounded-full mt-0.5 transition-all ${
            direcaoAtiva === 'north'
              ? 'bg-pos shadow-[0_0_8px_rgb(var(--pos))]'
              : 'bg-pos/40'
          }`}
        />
      </button>

      {/* Marcador LESTE (L) */}
      <button
        type="button"
        onMouseEnter={() => onActivate('east')}
        onClick={() => onActivate('east')}
        aria-label="Focar Leste: Guia DAS do mês"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 z-30 flex items-center gap-1 group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
      >
        <span
          className={`w-1.5 h-1.5 rounded-full transition-all ${
            direcaoAtiva === 'east'
              ? 'bg-accent shadow-[0_0_8px_rgb(var(--accent))]'
              : 'bg-accent/40'
          }`}
        />
        <span
          className={`text-sm sm:text-base font-bold transition-colors ${
            direcaoAtiva === 'east'
              ? 'text-accent'
              : 'text-ink3 group-hover:text-accent'
          }`}
        >
          L
        </span>
      </button>

      {/* Marcador SUL (S) */}
      <button
        type="button"
        onMouseEnter={() => onActivate('south')}
        onClick={() => onActivate('south')}
        aria-label="Focar Sul: Preço certo, sem prejuízo"
        className="absolute bottom-1 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-pos rounded"
      >
        <span
          className={`w-1.5 h-1.5 rounded-full mb-0.5 transition-all ${
            direcaoAtiva === 'south'
              ? 'bg-pos shadow-[0_0_8px_rgb(var(--pos))]'
              : 'bg-pos/40'
          }`}
        />
        <span
          className={`text-sm sm:text-base font-bold transition-colors ${
            direcaoAtiva === 'south' ? 'text-pos' : 'text-ink3 group-hover:text-pos'
          }`}
        >
          S
        </span>
      </button>

      {/* Marcador OESTE (O) */}
      <button
        type="button"
        onMouseEnter={() => onActivate('west')}
        onClick={() => onActivate('west')}
        aria-label="Focar Oeste: Resultado do mês"
        className="absolute left-1.5 top-1/2 -translate-y-1/2 z-30 flex items-center gap-1 group cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
      >
        <span
          className={`text-sm sm:text-base font-bold transition-colors ${
            direcaoAtiva === 'west'
              ? 'text-accent'
              : 'text-ink3 group-hover:text-accent'
          }`}
        >
          O
        </span>
        <span
          className={`w-1.5 h-1.5 rounded-full transition-all ${
            direcaoAtiva === 'west'
              ? 'bg-accent shadow-[0_0_8px_rgb(var(--accent))]'
              : 'bg-accent/40'
          }`}
        />
      </button>

      {/* Prato 3D Tátil da Bússola (Alvo de inclinação) */}
      <div
        className="relative z-20 w-[78%] h-[78%] rounded-full flex items-center justify-center bg-surface/85 backdrop-blur-sm will-change-transform"
        style={{
          border: '1px solid var(--card-border)',
          boxShadow: `var(--card-highlight), 0 12px 36px rgba(0, 0, 0, 0.35), 0 0 24px ${activeConfig.glowVar}`,
          transition: isInteracting
            ? 'transform 0.12s ease-out, box-shadow 0.3s ease'
            : 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.5s ease',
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
          className="block dark:hidden w-[86%] h-[86%] object-contain relative z-10 pointer-events-none select-none opacity-95"
        />
        <img
          src="/brand/logo-icon-dark.png"
          alt="Bússola Norteia MEI"
          className="hidden dark:block w-[86%] h-[86%] object-contain relative z-10 pointer-events-none select-none drop-shadow-[0_2px_18px_rgb(var(--pos)/0.25)]"
        />
      </div>
    </div>
  );
}
