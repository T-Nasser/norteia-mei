import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  Calculator,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  FileText,
  HardDrive,
  LogIn,
  Play,
  Receipt,
  ShieldCheck,
  Sparkles,
  Timer,
  UserPlus,
  Wallet,
} from "lucide-react";
import { StatusChip } from "@/components/ui";
import { fiscalConfig, FORMAS_PAGAMENTO_RECEITA } from "@/data/publicConfig";
import { getSampleMissionsForLanding } from "@/features/missoes/missionSteps";
import {
  EXEMPLOS_PRECO_CERTO,
  avaliarPrecoCobradoHoje,
  calcularPrecoCerto,
} from "@/features/precoCerto/calcPrecoCerto";
import { money } from "@/lib/format";
import { dur, ease } from "@/lib/motion";
import {
  NauticalChartBackdrop,
  AmbientLightSpot,
} from "./NauticalChartBackdrop";
import { AustralAuroraBackdrop } from "./AustralAuroraBackdrop";
import { LandingPanoramicFooter } from "./LandingPanoramicFooter";

function buildLandingDetailsCatalogs() {
  const PCT_INSS = Math.round(fiscalConfig.aliquotaINSS * 100);
  const PCT_ATENCAO = Math.round(fiscalConfig.zonas.atencao * 100);
  const VALOR_INSS = fiscalConfig.salarioMinimo * fiscalConfig.aliquotaINSS;

  const DIA_DASN = String(fiscalConfig.declaracao.diaPrazo).padStart(2, "0");
  const MES_DASN = String(fiscalConfig.declaracao.mesPrazo).padStart(2, "0");
  const PRAZO_DASN = `${DIA_DASN}/${MES_DASN}`;

  const SIGLAS_TRADUZIDAS = [
    {
      id: "das",
      sigla: "DAS",
      termoClaro: "Guia mensal do MEI",
      quandoLabel: `Vence dia ${fiscalConfig.diaVencimentoDAS}`,
      quandoTone: "warn",
      explicacao: `É o boleto único que reúne sua contribuição para aposentadoria e benefícios (INSS de ${PCT_INSS}%) mais o imposto fixo da atividade (${money(fiscalConfig.adicionalISS)} para serviços ou ${money(fiscalConfig.adicionalICMS)} para comércio).`,
      noNorteia:
        "Mostra o valor atualizado da sua atividade, copia seu CNPJ em um toque para colar no PGMEI e guarda o comprovante no histórico.",
      cta: "Abrir Central do DAS",
      rota: "/das",
    },
    {
      id: "dasn",
      sigla: "DASN-SIMEI",
      termoClaro: "Declaração anual de faturamento",
      quandoLabel: `Até ${PRAZO_DASN}`,
      quandoTone: "info",
      explicacao:
        "É o resumo anual em que você informa à Receita quanto o CNPJ vendeu no ano anterior — mesmo que não tenha havido faturamento em algum mês.",
      noNorteia:
        "As receitas registradas no dia a dia já chegam somadas, separando o que foi venda de serviço e comércio para conferir em minutos.",
      cta: "Ver Declaração Anual",
      rota: "/declaracao",
    },
    {
      id: "nfse",
      sigla: "NFS-e",
      termoClaro: "Nota fiscal de serviço",
      quandoLabel: "Quando o cliente pedir ou for empresa",
      quandoTone: "pos",
      explicacao: fiscalConfig.textos.obrigatoriedadeNFSe,
      noNorteia:
        "Para atendimentos do dia a dia, você gera o recibo em PDF na hora. Quando precisar emitir nota oficial, o guia leva direto ao Emissor Nacional gratuito.",
      cta: "Ver Recibos e Notas",
      rota: "/notas",
    },
    {
      id: "cnae",
      sigla: "CNAE",
      termoClaro: "Código da sua atividade",
      quandoLabel: "Define o valor do DAS",
      quandoTone: "neutral",
      explicacao: `É o código que descreve o que você faz no CNPJ (por exemplo, confeitaria, salão ou manutenção) e define se você paga adicional de ISS (${money(fiscalConfig.adicionalISS)}), ICMS (${money(fiscalConfig.adicionalICMS)}) ou ambos.`,
      noNorteia:
        "Você escolhe sua atividade por nome comum em linguagem clara — o sistema ajusta o cálculo do DAS e as dicas de preço automaticamente.",
      cta: "Ver catálogo de atividades",
      rota: "/configuracoes",
    },
  ];

  const REGIMES_DAS = [
    {
      id: "servicos",
      nome: "Serviços",
      valor: VALOR_INSS + fiscalConfig.adicionalISS,
      detalhe: `INSS ${PCT_INSS}% (${money(VALOR_INSS)}) + ISS (${money(fiscalConfig.adicionalISS)})`,
    },
    {
      id: "comercio",
      nome: "Comércio ou Indústria",
      valor: VALOR_INSS + fiscalConfig.adicionalICMS,
      detalhe: `INSS ${PCT_INSS}% (${money(VALOR_INSS)}) + ICMS (${money(fiscalConfig.adicionalICMS)})`,
    },
    {
      id: "ambos",
      nome: "Comércio e Serviços",
      valor: VALOR_INSS + fiscalConfig.adicionalICMS + fiscalConfig.adicionalISS,
      detalhe: `INSS ${PCT_INSS}% + ICMS (${money(fiscalConfig.adicionalICMS)}) + ISS (${money(fiscalConfig.adicionalISS)})`,
    },
  ];

  const EXEMPLOS_LISTA = Object.entries(EXEMPLOS_PRECO_CERTO).map(([key, item]) => ({
    key,
    short: item.nome,
  }));

  const MISSOES_AMOSTRA = getSampleMissionsForLanding();

  return {
    PCT_INSS,
    PCT_ATENCAO,
    VALOR_INSS,
    DIA_DASN,
    MES_DASN,
    PRAZO_DASN,
    SIGLAS_TRADUZIDAS,
    REGIMES_DAS,
    EXEMPLOS_LISTA,
    MISSOES_AMOSTRA,
  };
}

const MESES_ABERTURA = [
  { mes: 1, nome: "Janeiro" },
  { mes: 2, nome: "Fevereiro" },
  { mes: 3, nome: "Março" },
  { mes: 4, nome: "Abril" },
  { mes: 5, nome: "Maio" },
  { mes: 6, nome: "Junho" },
  { mes: 7, nome: "Julho" },
  { mes: 8, nome: "Agosto" },
  { mes: 9, nome: "Setembro" },
  { mes: 10, nome: "Outubro" },
  { mes: 11, nome: "Novembro" },
  { mes: 12, nome: "Dezembro" },
];

const MARGENS_LUCRO = [10, 20, 30, 40];

const FORMATOS_IMPORTACAO = [
  {
    id: "OFX",
    titulo: "Extrato bancário (.OFX)",
    descricao:
      "Lê entradas e saídas direto do arquivo exportado pelo seu banco, evitando digitação manual no fim do dia.",
    origemExemplo: "Transferência PIX recebida — Cliente Paula",
    valorExemplo: 420,
    tagExemplo: "Conta do CNPJ",
  },
  {
    id: "CSV",
    titulo: "Planilha do banco ou maquininha (.CSV)",
    descricao:
      "Reconhece data, descrição e valores de vendas no crédito/débito ou movimentações exportadas em tabela.",
    origemExemplo: "Vendas maquininha — lote semana",
    valorExemplo: 1180,
    tagExemplo: "Conta do CNPJ",
  },
  {
    id: "XML",
    titulo: "Nota fiscal eletrônica (.XML)",
    descricao:
      "Extrai fornecedor, CNPJ, data de emissão e total para abater ou registrar compras de material corretamente.",
    origemExemplo: "Compra de embalagens — Fornecedor Sul",
    valorExemplo: -185,
    tagExemplo: "Material de trabalho",
  },
  {
    id: "PDF",
    titulo: "Notas e comprovantes (.PDF)",
    descricao:
      "Processado 100% no seu próprio navegador via leitura local, sem enviar documentos para servidores externos.",
    origemExemplo: "Fatura internet comercial — venc. mês",
    valorExemplo: -119.9,
    tagExemplo: "Despesa fixa",
  },
];

const BANCADA_TABS = [
  { id: "preco", label: "Preço Certo", Icon: Calculator },
  { id: "das", label: "DAS & Teto", Icon: CalendarCheck2 },
  { id: "balcao", label: "Recibo & Extrato", Icon: Receipt },
];

function getInitialPriceForExample(key, lucro = 20) {
  const ex = EXEMPLOS_PRECO_CERTO[key] || Object.values(EXEMPLOS_PRECO_CERTO)[0];
  if (!ex) return 10;
  const calc = calcularPrecoCerto({ ...ex, lucro });
  return Math.max(1, Math.floor(calc.precoMinimo * 0.9 * 2) / 2);
}

const PARALLAX_SPRING = { stiffness: 92, damping: 24, mass: 0.32 };

/**
 * Gera curvas bidirecionais (descida e subida) com platô central em repouso [0.22..0.78]
 * para manter alinhamento limpo sem cortes durante a leitura em mobile e desktop.
 */
function useBidirectionalLayer(
  smoothProgress,
  prefersReducedMotion,
  {
    enterY = 60,
    exitY = -40,
    enterScale = 1,
    exitScale = 1,
    minOpacity = 0.28,
  } = {},
) {
  const y = useTransform(
    smoothProgress,
    [0, 0.22, 0.78, 1],
    prefersReducedMotion ? [0, 0, 0, 0] : [enterY, 0, 0, exitY],
  );
  const scale = useTransform(
    smoothProgress,
    [0, 0.22, 0.78, 1],
    prefersReducedMotion ? [1, 1, 1, 1] : [enterScale, 1, 1, exitScale],
  );
  const opacity = useTransform(
    smoothProgress,
    [0, 0.2, 0.8, 1],
    prefersReducedMotion ? [1, 1, 1, 1] : [minOpacity, 1, 1, minOpacity],
  );
  return { y, scale, opacity };
}

/**
 * Segunda dobra da Landing Page do Norteia MEI:
 * Manifesto "sem contabilês", tradutor de siglas, bancada interativa ao vivo
 * e fechamento alinhados a DESIGN.md e PRODUCT.md.
 */
export function LandingDetails({
  onAbrirDemo,
  prefersReducedMotion,
  abaBancada: abaBancadaControlada,
  onChangeAbaBancada,
  compassRotation,
  onFooterExpandChange,
}) {
  const {
    PCT_INSS,
    PCT_ATENCAO,
    PRAZO_DASN,
    SIGLAS_TRADUZIDAS,
    REGIMES_DAS,
    EXEMPLOS_LISTA,
    MISSOES_AMOSTRA,
  } = useMemo(() => buildLandingDetailsCatalogs(), []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("landing-mobile-snap");
    return () => root.classList.remove("landing-mobile-snap");
  }, []);

  // Âncoras estáticas de medição para o sistema de paralaxe bidirecional
  const mainRef = useRef(null);
  const manifestoRef = useRef(null);
  const tradutorRef = useRef(null);
  const faixa2Ref = useRef(null);
  const missoesRef = useRef(null);
  const compromissosRef = useRef(null);
  const faixa4Ref = useRef(null);

  const { scrollYProgress: horizonRaw } = useScroll({
    target: mainRef,
    offset: ["start end", "start start"],
  });
  const horizonSmooth = useSpring(horizonRaw, PARALLAX_SPRING);
  const horizonScaleX = useTransform(
    horizonSmooth,
    [0, 1],
    prefersReducedMotion ? [1, 1] : [0.2, 1],
  );
  const horizonOpacity = useTransform(
    horizonSmooth,
    [0, 1],
    prefersReducedMotion ? [1, 1] : [0.2, 1],
  );

  const { scrollYProgress: manifestoRaw } = useScroll({
    target: manifestoRef,
    offset: ["start end", "end start"],
  });
  const manifestoSmooth = useSpring(manifestoRaw, PARALLAX_SPRING);
  const f1IntroLayer = useBidirectionalLayer(
    manifestoSmooth,
    prefersReducedMotion,
    { enterY: 54, exitY: -42, minOpacity: 0.25 },
  );
  const f1MarcosLayer = useBidirectionalLayer(
    manifestoSmooth,
    prefersReducedMotion,
    { enterY: 82, exitY: -28, minOpacity: 0.2 },
  );

  const { scrollYProgress: tradutorRaw } = useScroll({
    target: tradutorRef,
    offset: ["start end", "end start"],
  });
  const tradutorSmooth = useSpring(tradutorRaw, PARALLAX_SPRING);
  const f1TradutorLayer = useBidirectionalLayer(
    tradutorSmooth,
    prefersReducedMotion,
    {
      enterY: 104,
      exitY: -60,
      enterScale: 0.955,
      exitScale: 0.965,
      minOpacity: 0.2,
    },
  );

  const { scrollYProgress: faixa2Raw } = useScroll({
    target: faixa2Ref,
    offset: ["start end", "end start"],
  });
  const faixa2Smooth = useSpring(faixa2Raw, PARALLAX_SPRING);
  const f2HeaderLayer = useBidirectionalLayer(
    faixa2Smooth,
    prefersReducedMotion,
    { enterY: 46, exitY: -34, minOpacity: 0.3 },
  );
  const f2CardLayer = useBidirectionalLayer(
    faixa2Smooth,
    prefersReducedMotion,
    {
      enterY: 82,
      exitY: -50,
      enterScale: 0.965,
      exitScale: 0.97,
      minOpacity: 0.3,
    },
  );
  const f2ControlsY = useTransform(
    faixa2Smooth,
    [0, 0.22, 0.78, 1],
    prefersReducedMotion ? [0, 0, 0, 0] : [14, 0, 0, -10],
  );
  const f2ReadoutY = useTransform(
    faixa2Smooth,
    [0, 0.22, 0.78, 1],
    prefersReducedMotion ? [0, 0, 0, 0] : [30, 0, 0, -22],
  );

  const { scrollYProgress: missoesRaw } = useScroll({
    target: missoesRef,
    offset: ["start end", "end start"],
  });
  const missoesSmooth = useSpring(missoesRaw, PARALLAX_SPRING);
  const missoesIntroLayer = useBidirectionalLayer(
    missoesSmooth,
    prefersReducedMotion,
    { enterY: 50, exitY: -32, minOpacity: 0.28 },
  );
  const missoesCardLayer = useBidirectionalLayer(
    missoesSmooth,
    prefersReducedMotion,
    {
      enterY: 76,
      exitY: -44,
      enterScale: 0.965,
      exitScale: 0.975,
      minOpacity: 0.28,
    },
  );

  const { scrollYProgress: compromissosRaw } = useScroll({
    target: compromissosRef,
    offset: ["start end", "end start"],
  });
  const compromissosSmooth = useSpring(compromissosRaw, PARALLAX_SPRING);
  const compromissosLayer = useBidirectionalLayer(
    compromissosSmooth,
    prefersReducedMotion,
    {
      enterY: 62,
      exitY: -38,
      enterScale: 0.97,
      exitScale: 0.98,
      minOpacity: 0.35,
    },
  );

  const { scrollYProgress: faixa4Raw } = useScroll({
    target: faixa4Ref,
    offset: ["start end", "end start"],
  });
  const faixa4Smooth = useSpring(faixa4Raw, PARALLAX_SPRING);
  const f4DockLayer = useBidirectionalLayer(
    faixa4Smooth,
    prefersReducedMotion,
    {
      enterY: 68,
      exitY: -28,
      enterScale: 0.965,
      exitScale: 0.985,
      minOpacity: 0.35,
    },
  );

  const { scrollYProgress: compassSvgRaw } = useScroll({
    target: faixa4Ref,
    offset: ["start end", "end end"],
  });
  const compassSvgSmooth = useSpring(compassSvgRaw, PARALLAX_SPRING);
  const compassSvgRotate = useTransform(
    compassSvgSmooth,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [-24, 18],
  );
  const compassSvgY = useTransform(
    compassSvgSmooth,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [42, -20],
  );
  const compassSvgScale = useTransform(
    compassSvgSmooth,
    [0, 1],
    prefersReducedMotion ? [1, 1] : [0.92, 1.06],
  );

  // Faixa 1 — Tradutor de siglas
  const [siglaAtivaId, setSiglaAtivaId] = useState("das");

  // Faixa 3 — Prévia interativa do Modo de Missões
  const [missaoAmostraId, setMissaoAmostraId] = useState(
    MISSOES_AMOSTRA[0]?.id || "guia-das",
  );
  const missaoAmostraAtiva =
    MISSOES_AMOSTRA.find((m) => m.id === missaoAmostraId) ||
    MISSOES_AMOSTRA[0] || {
      id: "",
      label: "",
      titulo: "",
      tempo: "",
      categoria: "",
      passos: [],
    };

  // Faixa 2 — Aba principal da bancada ao vivo (sincronizável pela Bússola, com fallback seguro)
  const [abaBancadaInterna, setAbaBancadaInterna] = useState("preco");
  const abaBruta = abaBancadaControlada ?? abaBancadaInterna;
  const abaBancada = BANCADA_TABS.some((t) => t.id === abaBruta)
    ? abaBruta
    : "preco";
  const setAbaBancada = (novaAba) => {
    setAbaBancadaInterna(novaAba);
    if (onChangeAbaBancada) onChangeAbaBancada(novaAba);
  };

  // Aba 2.1 — Preço Certo interativo
  const [exemploKey, setExemploKey] = useState("A");
  const [lucroDesejado, setLucroDesejado] = useState(20);
  const [precoCobrado, setPrecoCobrado] = useState(() =>
    getInitialPriceForExample("A", 20),
  );

  // Aba 2.2 — DAS & Teto proporcional interativo
  const [regimeDasId, setRegimeDasId] = useState("servicos");
  const [tipoAbertura, setTipoAbertura] = useState("antes");
  const [mesAbertura, setMesAbertura] = useState(5);
  const [faturamentoSimulado, setFaturamentoSimulado] = useState(() =>
    Math.round(fiscalConfig.limiteAnual * 0.6),
  );

  // Aba 2.3 — Recibo & Importação local
  const [modoBalcao, setModoBalcao] = useState("recibo");
  const [pronomeRecibo, setPronomeRecibo] = useState("Recebi");
  const [formaPagamento, setFormaPagamento] = useState(
    FORMAS_PAGAMENTO_RECEITA[0]?.id || "PIX",
  );
  const [formatoImportacao, setFormatoImportacao] = useState("OFX");

  const siglaAtiva =
    SIGLAS_TRADUZIDAS.find((item) => item.id === siglaAtivaId) ||
    SIGLAS_TRADUZIDAS[0];

  // Cálculos reais da Calculadora Preço Certo
  const exemploBase =
    EXEMPLOS_PRECO_CERTO[exemploKey] || EXEMPLOS_PRECO_CERTO.A;
  const entradaPreco = useMemo(
    () => ({ ...exemploBase, lucro: lucroDesejado }),
    [exemploBase, lucroDesejado],
  );
  const calcPreco = useMemo(
    () => calcularPrecoCerto(entradaPreco),
    [entradaPreco],
  );

  const sliderPrecoMin = Math.max(
    1,
    Math.floor(calcPreco.precoMinimo * 0.65 * 2) / 2,
  );
  const sliderPrecoMax = Math.max(
    sliderPrecoMin + 10,
    Math.ceil(calcPreco.precoSugerido * 1.35 * 2) / 2,
  );
  const sliderPrecoStep = calcPreco.precoSugerido > 40 ? 1 : 0.5;
  const precoCobradoAjustado = Math.min(
    sliderPrecoMax,
    Math.max(sliderPrecoMin, precoCobrado),
  );

  const avaliacaoPreco = useMemo(
    () =>
      avaliarPrecoCobradoHoje(precoCobradoAjustado, calcPreco, entradaPreco),
    [precoCobradoAjustado, calcPreco, entradaPreco],
  );

  const selecionarExemplo = (key) => {
    setExemploKey(key);
    setPrecoCobrado(getInitialPriceForExample(key, lucroDesejado));
  };

  // Cálculos reais do DAS & Teto (fiscalConfig)
  const regimeDas =
    REGIMES_DAS.find((r) => r.id === regimeDasId) || REGIMES_DAS[0];
  const tetoEfetivo =
    tipoAbertura === "no_ano"
      ? Math.min(
          fiscalConfig.limiteAnual,
          (13 - mesAbertura) * fiscalConfig.limiteMensalAbertura,
        )
      : fiscalConfig.limiteAnual;
  const maxSliderTeto = Math.round(tetoEfetivo * 1.15);
  const faturamentoClamp = Math.min(maxSliderTeto, faturamentoSimulado);
  const razaoTeto = tetoEfetivo > 0 ? faturamentoClamp / tetoEfetivo : 0;
  const pctTeto = Math.round(razaoTeto * 100);
  const barraTetoLargura = Math.min(100, Math.round(razaoTeto * 100));
  const restanteTeto = Math.max(0, tetoEfetivo - faturamentoClamp);

  let statusTeto = {
    tone: "pos",
    chip: "Zona segura",
    texto: `Ainda há ${money(restanteTeto)} dentro do limite ${
      tipoAbertura === "no_ano" ? "proporcional" : "anual"
    }. Mantendo esse ritmo, seu CNPJ segue tranquilo.`,
  };
  if (razaoTeto > fiscalConfig.zonas.limite) {
    statusTeto = {
      tone: "risk",
      chip: "Acima do teto",
      texto: `Ultrapassou em ${money(
        faturamentoClamp - tetoEfetivo,
      )} o limite ${
        tipoAbertura === "no_ano" ? "proporcional" : "anual"
      }. Vale consultar um contador com calma para planejar os próximos passos.`,
    };
  } else if (razaoTeto >= fiscalConfig.zonas.atencao) {
    statusTeto = {
      tone: "warn",
      chip: "Faixa de atenção",
      texto: `Você passou de ${PCT_ATENCAO}% do teto. Restam ${money(
        restanteTeto,
      )} — acompanhe o ritmo até o fechamento do ano.`,
    };
  }

  const formatoSelecionado =
    FORMATOS_IMPORTACAO.find((f) => f.id === formatoImportacao) ||
    FORMATOS_IMPORTACAO[0];

  const handleTabKeyDown = (e, items, currentId, onSelect, idPrefix) => {
    const idx = items.findIndex((item) => item.id === currentId);
    if (idx === -1) return;
    let nextIdx = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % items.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + items.length) % items.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = items.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetId = items[nextIdx].id;
      onSelect(targetId);
      document.getElementById(`${idPrefix}-${targetId}`)?.focus();
    }
  };

  return (
    <div className="relative z-20 w-full bg-page border-t border-line overflow-x-clip shadow-[0_-24px_60px_rgba(0,0,0,0.18)]">
      {/* Fundo de Carta Náutica (grade de coordenadas + linhas topográficas sutis) */}
      <NauticalChartBackdrop />

      {/* Hemisfério Sul: Aurora Austral (escuro) / Nuvens Iridescentes (claro) surgindo a partir do meio do Simulador */}
      <AustralAuroraBackdrop
        targetRef={faixa2Ref}
        compassRotation={compassRotation}
        prefersReducedMotion={prefersReducedMotion}
      />

      <main
        ref={mainRef}
        id="conteudo-principal"
        className="relative z-10 w-full bg-transparent py-10 sm:py-20 lg:py-28 px-4 sm:px-6 lg:px-10"
      >
        {/* Linha de horizonte luminosa que se expande quando a dobra sobe sobre a bússola */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center overflow-hidden"
        >
          <motion.div
            style={{ scaleX: horizonScaleX, opacity: horizonOpacity }}
            className="h-px w-full max-w-5xl bg-gradient-to-r from-transparent via-accent/60 to-transparent origin-center will-change-transform"
          />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto space-y-12 sm:space-y-20 lg:space-y-28">
          {/* =================================================================
              FAIXA 1: MANIFESTO EDITORIAL + TRADUTOR INTERATIVO "SEM CONTABILÊS"
             ================================================================= */}
          <section
            id="secao-tradutor"
            aria-labelledby="titulo-manifesto"
            className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start"
          >
            <div
              ref={manifestoRef}
              className="mobile-snap-section lg:col-span-7 space-y-5 sm:space-y-6 pt-1 lg:pt-0"
            >
              <motion.div
                style={f1IntroLayer}
                className="space-y-5 sm:space-y-6 will-change-transform"
              >
                <h2
                  id="titulo-manifesto"
                  className="text-[26px] sm:text-[36px] lg:text-[42px] leading-[1.15] sm:leading-[1.12] font-semibold text-ink tracking-tight max-w-[20ch]"
                >
                  Você abriu o MEI para trabalhar no que sabe — não para
                  decifrar siglas.
                </h2>

                <p className="text-[15px] sm:text-[16px] leading-relaxed text-ink2 max-w-[60ch]">
                  Planilha demais trava a rotina. Portal do governo assusta. O
                  Norteia junta o balcão com o CNPJ: você anota o PIX entre um
                  atendimento e outro, envia o recibo no WhatsApp e sabe quanto
                  falta para o limite anual e quanto vence no dia{" "}
                  <span className="num font-medium text-ink">
                    {fiscalConfig.diaVencimentoDAS}
                  </span>
                  .
                </p>
              </motion.div>

              {/* Faixa factual de referência fiscal — direto de fiscalConfig */}
              <motion.dl
                style={f1MarcosLayer}
                className="pt-5 sm:pt-6 border-t border-line grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 will-change-transform"
              >
                <div className="space-y-1">
                  <dt className="text-aux font-medium text-ink3 num">
                    Teto anual ({fiscalConfig.anoReferencia})
                  </dt>
                  <dd className="text-[18px] sm:text-[20px] leading-[24px] sm:leading-[26px] font-semibold text-ink num">
                    {money(fiscalConfig.limiteAnual)}
                  </dd>
                  <dd className="text-aux text-ink3">
                    Proporcional no ano de abertura
                  </dd>
                </div>

                <div className="space-y-1">
                  <dt className="text-aux font-medium text-ink3">
                    Guia mensal (DAS)
                  </dt>
                  <dd className="text-[18px] sm:text-[20px] leading-[24px] sm:leading-[26px] font-semibold text-ink num">
                    Dia {fiscalConfig.diaVencimentoDAS}
                  </dd>
                  <dd className="text-aux text-ink3">
                    Pagamento único mensal via PGMEI
                  </dd>
                </div>

                <div className="col-span-2 sm:col-span-1 pt-3 sm:pt-0 border-t sm:border-t-0 border-line/70 space-y-1">
                  <dt className="text-aux font-medium text-ink3">
                    Declaração anual
                  </dt>
                  <dd className="text-[18px] sm:text-[20px] leading-[24px] sm:leading-[26px] font-semibold text-ink num">
                    Até {PRAZO_DASN}
                  </dd>
                  <dd className="text-aux text-ink3">
                    Resumo anual com total já somado
                  </dd>
                </div>
              </motion.dl>
            </div>

            {/* Tradutor interativo do MEI (com foco de luz ambiental atrás do vidro) */}
            <div
              ref={tradutorRef}
              className="mobile-snap-section lg:col-span-5 pt-2 lg:pt-0 relative"
            >
              <AmbientLightSpot
                tone="accent"
                className="-top-10 -right-10 w-80 h-80 opacity-90"
              />
              <AmbientLightSpot
                tone="pos"
                className="-bottom-12 -left-10 w-72 h-72 opacity-80"
              />
              <motion.div
                style={f1TradutorLayer}
                className="card relative z-10 bg-surface/85 dark:bg-surface/75 backdrop-blur-md p-5 sm:p-6 divide-y divide-line will-change-transform"
              >
                <div className="pb-4 space-y-1">
                  <h3 className="text-card font-semibold text-ink">
                    Tradutor do MEI: sem contabilês
                  </h3>
                  <p className="text-aux text-ink3">
                    Toque em uma sigla oficial para entender o que ela significa
                    na sua rotina.
                  </p>
                </div>

                <div className="py-4">
                  <div
                    role="tablist"
                    aria-label="Siglas do MEI traduzidas para linguagem simples"
                    className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2"
                  >
                    {SIGLAS_TRADUZIDAS.map((item) => {
                      const ativo = item.id === siglaAtiva.id;
                      return (
                        <button
                          key={item.id}
                          id={`tab-sigla-${item.id}`}
                          type="button"
                          role="tab"
                          aria-selected={ativo}
                          aria-controls="painel-tradutor-mei"
                          tabIndex={ativo ? 0 : -1}
                          onClick={() => setSiglaAtivaId(item.id)}
                          onKeyDown={(e) =>
                            handleTabKeyDown(
                              e,
                              SIGLAS_TRADUZIDAS,
                              siglaAtiva.id,
                              setSiglaAtivaId,
                              "tab-sigla",
                            )
                          }
                          className={`min-h-[44px] sm:min-h-[40px] px-2.5 py-2 rounded-ctl border text-aux font-semibold transition-colors whitespace-nowrap ${
                            ativo
                              ? "bg-accent-soft border-accent/50 text-accent"
                              : "bg-sunken/60 border-line text-ink2 hover:text-ink"
                          }`}
                        >
                          {item.sigla}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  id="painel-tradutor-mei"
                  role="tabpanel"
                  aria-labelledby={`tab-sigla-${siglaAtiva.id}`}
                  className="pt-4 sm:min-h-[210px] flex flex-col justify-between gap-4"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={siglaAtiva.id}
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                      }
                      transition={{ duration: dur.fast, ease }}
                      className="space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <span className="text-aux font-semibold text-accent block">
                            {siglaAtiva.sigla} significa
                          </span>
                          <h4 className="text-card font-semibold text-ink">
                            {siglaAtiva.termoClaro}
                          </h4>
                        </div>
                        <StatusChip
                          tone={siglaAtiva.quandoTone}
                          className="num"
                        >
                          {siglaAtiva.quandoLabel}
                        </StatusChip>
                      </div>

                      <p className="text-body text-ink2 leading-relaxed num">
                        {siglaAtiva.explicacao}
                      </p>

                      <p className="text-aux text-ink3 leading-relaxed pt-2 border-t border-line/70">
                        <strong className="text-ink font-medium">
                          No Norteia:
                        </strong>{" "}
                        {siglaAtiva.noNorteia}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onAbrirDemo(siglaAtiva.rota)}
                      className="btn btn-link text-aux inline-flex items-center gap-1.5"
                    >
                      <span>{siglaAtiva.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* =================================================================
              FAIXA 2: BANCADA INTERATIVA AO VIVO ("TESTE OS INSTRUMENTOS")
             ================================================================= */}
          <section
            id="secao-simulador"
            ref={faixa2Ref}
            aria-labelledby="titulo-bancada"
            className="mobile-snap-section scroll-mt-20 pt-8 sm:pt-16 lg:pt-20 border-t border-line space-y-4 sm:space-y-8"
          >
            <motion.div
              style={f2HeaderLayer}
              className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-5 will-change-transform"
            >
              <div className="space-y-1 sm:space-y-2 max-w-2xl">
                <h2
                  id="titulo-bancada"
                  className="text-[20px] sm:text-[30px] leading-tight font-semibold text-ink tracking-tight"
                >
                  Veja o Norteia trabalhar com números de verdade
                </h2>
                <p className="text-aux sm:text-body text-ink2">
                  Teste a formação de preço, o limite proporcional do MEI e a
                  emissão de recibos antes mesmo de criar uma conta.
                </p>
              </div>

              {/* Pílula segmentada de seleção da bancada (grade 3 colunas no mobile, cápsula no sm+) */}
              <div
                role="tablist"
                aria-label="Instrumentos interativos do Norteia MEI"
                className="bg-sunken/80 border border-line rounded-ctl sm:rounded-full p-1 grid grid-cols-3 sm:inline-flex gap-1 w-full sm:w-auto self-start lg:self-auto"
              >
                {BANCADA_TABS.map(({ id, label, Icon }) => {
                  const ativo = abaBancada === id;
                  return (
                    <button
                      key={id}
                      id={`tab-bancada-${id}`}
                      type="button"
                      role="tab"
                      aria-selected={ativo}
                      aria-controls="painel-bancada-ativa"
                      tabIndex={ativo ? 0 : -1}
                      onClick={() => setAbaBancada(id)}
                      onKeyDown={(e) =>
                        handleTabKeyDown(
                          e,
                          BANCADA_TABS,
                          abaBancada,
                          setAbaBancada,
                          "tab-bancada",
                        )
                      }
                      className={`min-h-[44px] sm:min-h-[40px] px-2 sm:px-4 py-1.5 rounded-[8px] sm:rounded-full text-[11px] sm:text-aux font-medium inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-center leading-tight transition-colors ${
                        ativo
                          ? "bg-surface text-ink font-semibold shadow-sm border border-line"
                          : "text-ink2 hover:text-ink border border-transparent"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${ativo ? "text-accent" : "text-ink3"}`}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>

            {/* Painel dividido da Bancada com focos ambientais atrás */}
            <div className="relative">
              <AmbientLightSpot
                tone="accent"
                className="-top-14 -left-12 w-96 h-96 opacity-95"
              />
              <AmbientLightSpot
                tone="pos"
                className="-bottom-14 -right-10 w-96 h-96 opacity-85"
              />
              <motion.div
                id="painel-bancada-ativa"
                role="tabpanel"
                aria-labelledby={`tab-bancada-${abaBancada}`}
                style={f2CardLayer}
                className="card relative z-10 overflow-hidden will-change-transform bg-surface/85 dark:bg-surface/75 backdrop-blur-md"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {abaBancada === "preco" && (
                    <motion.div
                      key="preco"
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                      }
                      transition={{ duration: dur.fast, ease }}
                      className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line"
                    >
                      {/* Controles à esquerda */}
                      <motion.div
                        style={{ y: f2ControlsY }}
                        className="lg:col-span-5 p-4 sm:p-7 space-y-3.5 sm:space-y-5 will-change-transform"
                      >
                        <div className="space-y-1.5 sm:space-y-2">
                          <span className="text-aux sm:text-body font-medium text-ink block">
                            Escolha um exemplo do dia a dia
                          </span>
                          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                            {EXEMPLOS_LISTA.map(({ key, short }) => {
                              const selecionado = exemploKey === key;
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => selecionarExemplo(key)}
                                  className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-ctl border text-aux font-medium text-left transition-colors ${
                                    selecionado
                                      ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                                      : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                                  }`}
                                >
                                  {short}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <label
                              htmlFor="slider-preco-hoje"
                              className="text-body font-medium text-ink"
                            >
                              Quanto você cobra hoje?
                            </label>
                            <span className="text-card font-semibold text-accent num">
                              {money(precoCobradoAjustado)}
                            </span>
                          </div>
                          <input
                            id="slider-preco-hoje"
                            type="range"
                            min={sliderPrecoMin}
                            max={sliderPrecoMax}
                            step={sliderPrecoStep}
                            value={precoCobradoAjustado}
                            onChange={(e) =>
                              setPrecoCobrado(Number(e.target.value))
                            }
                            className="norteia-range"
                          />
                          <div className="space-y-2 pt-0.5">
                            <div className="flex items-center justify-between gap-2 text-aux text-ink3 num">
                              <span>{money(sliderPrecoMin)}</span>
                              <span>{money(sliderPrecoMax)}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setPrecoCobrado(calcPreco.precoSugerido)
                              }
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-ctl bg-sunken/70 hover:bg-sunken border border-line text-aux font-medium text-accent transition-colors num"
                            >
                              Aplicar preço sugerido (
                              {money(calcPreco.precoSugerido)})
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <span className="text-body font-medium text-ink block">
                            Lucro desejado além da sua hora
                          </span>
                          <div className="grid grid-cols-4 gap-2">
                            {MARGENS_LUCRO.map((m) => {
                              const ativo = lucroDesejado === m;
                              return (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => setLucroDesejado(m)}
                                  className={`min-h-[40px] rounded-ctl border text-aux font-semibold num transition-colors ${
                                    ativo
                                      ? "bg-accent-soft border-accent/50 text-accent"
                                      : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                                  }`}
                                >
                                  {m}%
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <dl className="hidden sm:grid pt-4 border-t border-line grid-cols-3 gap-2 sm:gap-3 text-[11px] sm:text-aux num">
                          <div className="min-w-0">
                            <dt className="text-ink3">Material / un.</dt>
                            <dd className="font-semibold text-ink">
                              {calcPreco.semMaterial
                                ? "Sem custo"
                                : money(calcPreco.materialPorUnidade)}
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-ink3">Mão de obra</dt>
                            <dd className="font-semibold text-ink">
                              {money(calcPreco.maoDeObraPorUnidade)}
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-ink3">Taxas</dt>
                            <dd className="font-semibold text-ink">
                              {exemploBase.taxas}%
                            </dd>
                          </div>
                        </dl>
                      </motion.div>

                      {/* Leitura ao vivo à direita */}
                      <motion.div
                        style={{ y: f2ReadoutY }}
                        className="lg:col-span-7 p-4 sm:p-7 bg-sunken/25 flex flex-col justify-between gap-4 sm:gap-6 will-change-transform"
                      >
                        <div className="space-y-3.5 sm:space-y-5">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
                            <div className="space-y-0.5 sm:space-y-1">
                              <h3 className="text-[16px] sm:text-[18px] leading-[22px] sm:leading-[24px] font-semibold text-ink">
                                {exemploBase.nome}
                              </h3>
                              <p className="text-aux text-ink2">
                                {avaliacaoPreco?.frase}
                              </p>
                            </div>
                            {avaliacaoPreco && (
                              <StatusChip
                                tone={avaliacaoPreco.tone}
                                className="self-start shrink-0"
                              >
                                {avaliacaoPreco.chip}
                              </StatusChip>
                            )}
                          </div>

                          {/* Números de decisão com .num */}
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 py-3 sm:py-4 border-y border-line num">
                            <div className="col-span-2 sm:col-span-1">
                              <p className="text-aux text-ink3">
                                Preço sugerido
                              </p>
                              <p className="text-[24px] leading-[30px] sm:text-stat font-semibold text-ink mt-0.5">
                                {money(calcPreco.precoSugerido)}
                              </p>
                            </div>

                            <div>
                              <p className="text-aux text-ink3">
                                Mínimo (zera custo)
                              </p>
                              <p className="text-[18px] sm:text-[20px] leading-[26px] sm:leading-[28px] font-semibold text-ink2 mt-1">
                                {money(calcPreco.precoMinimo)}
                              </p>
                            </div>

                            <div>
                              <p className="text-aux text-ink3">
                                Sobra no preço de hoje
                              </p>
                              <p
                                className={`text-[18px] sm:text-[20px] leading-[26px] sm:leading-[28px] font-semibold mt-1 ${
                                  avaliacaoPreco?.tone === "risk"
                                    ? "text-risk"
                                    : avaliacaoPreco?.tone === "warn"
                                      ? "text-warn"
                                      : "text-pos"
                                }`}
                              >
                                {avaliacaoPreco &&
                                avaliacaoPreco.lucroOuPrejuizo >= 0
                                  ? `+${money(avaliacaoPreco.lucroOuPrejuizo)}`
                                  : money(avaliacaoPreco?.lucroOuPrejuizo || 0)}
                              </p>
                            </div>
                          </div>

                          {/* Barra de composição do preço sugerido */}
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-aux">
                              <span className="font-medium text-ink">
                                De onde vem o preço sugerido
                              </span>
                              <span className="text-ink3 num">
                                Rendimento: {calcPreco.rendimento}{" "}
                                {calcPreco.rendimento === 1
                                  ? "unidade"
                                  : "unidades"}
                              </span>
                            </div>

                            <div
                              aria-hidden="true"
                              className="h-3 w-full rounded-full bg-sunken overflow-hidden flex"
                            >
                              {calcPreco.composicao.materialPct > 0 && (
                                <div
                                  className="h-full bg-accent transition-all duration-300"
                                  style={{
                                    width: `${calcPreco.composicao.materialPct}%`,
                                  }}
                                />
                              )}
                              {calcPreco.composicao.maoDeObraPct > 0 && (
                                <div
                                  className="h-full bg-ink3/65 transition-all duration-300"
                                  style={{
                                    width: `${calcPreco.composicao.maoDeObraPct}%`,
                                  }}
                                />
                              )}
                              {calcPreco.composicao.taxasPct > 0 && (
                                <div
                                  className="h-full bg-warn transition-all duration-300"
                                  style={{
                                    width: `${calcPreco.composicao.taxasPct}%`,
                                  }}
                                />
                              )}
                              {calcPreco.composicao.lucroPct > 0 && (
                                <div
                                  className="h-full bg-pos transition-all duration-300"
                                  style={{
                                    width: `${calcPreco.composicao.lucroPct}%`,
                                  }}
                                />
                              )}
                            </div>

                            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-aux text-ink2 num">
                              {calcPreco.composicao.materialPct > 0 && (
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-accent" />
                                  Material{" "}
                                  {Math.round(calcPreco.composicao.materialPct)}
                                  %
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-ink3/65" />
                                Mão de obra{" "}
                                {Math.round(calcPreco.composicao.maoDeObraPct)}%
                              </span>
                              {calcPreco.composicao.taxasPct > 0 && (
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-warn" />
                                  Taxas{" "}
                                  {Math.round(calcPreco.composicao.taxasPct)}%
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-pos" />
                                Lucro{" "}
                                {Math.round(calcPreco.composicao.lucroPct)}%
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <p className="text-aux text-ink2 num">
                            Ganho líquido por hora neste preço:{" "}
                            <strong className="text-ink font-semibold">
                              {money(avaliacaoPreco?.ganhoPorHora || 0)}/h
                            </strong>
                          </p>
                          <button
                            type="button"
                            onClick={() => onAbrirDemo("/preco-certo")}
                            className="btn btn-primary btn-sm self-start sm:self-auto"
                          >
                            <Sparkles
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>Calcular com meus custos</span>
                          </button>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}

                  {abaBancada === "das" && (
                    <motion.div
                      key="das"
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                      }
                      transition={{ duration: dur.fast, ease }}
                      className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line"
                    >
                      {/* Controles à esquerda */}
                      <motion.div
                        style={{ y: f2ControlsY }}
                        className="lg:col-span-5 p-4 sm:p-7 space-y-3.5 sm:space-y-5 will-change-transform"
                      >
                        <div className="space-y-1.5 sm:space-y-2">
                          <span className="text-aux sm:text-body font-medium text-ink block">
                            Tipo de atividade do seu MEI
                          </span>
                          <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5 lg:gap-2">
                            {REGIMES_DAS.map((regime) => {
                              const ativo = regime.id === regimeDasId;
                              return (
                                <button
                                  key={regime.id}
                                  type="button"
                                  onClick={() => setRegimeDasId(regime.id)}
                                  className={`w-full min-h-[44px] px-2.5 lg:px-3.5 py-1.5 lg:py-2 rounded-ctl border flex flex-col lg:flex-row items-start lg:items-center justify-between gap-0.5 lg:gap-2 text-left transition-colors ${
                                    ativo
                                      ? "bg-accent-soft border-accent/50 text-accent"
                                      : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                                  }`}
                                >
                                  <span className="text-[11px] sm:text-aux font-semibold leading-tight">
                                    {regime.nome}
                                  </span>
                                  <span className="text-aux sm:text-body font-semibold num">
                                    {money(regime.valor)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5 sm:space-y-2">
                          <span className="text-aux sm:text-body font-medium text-ink block">
                            Quando você abriu o CNPJ?
                          </span>
                          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                            <button
                              type="button"
                              onClick={() => setTipoAbertura("antes")}
                              className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-ctl border text-aux font-medium num transition-colors ${
                                tipoAbertura === "antes"
                                  ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                                  : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                              }`}
                            >
                              Antes de {fiscalConfig.anoReferencia}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTipoAbertura("no_ano")}
                              className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-ctl border text-aux font-medium num transition-colors ${
                                tipoAbertura === "no_ano"
                                  ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                                  : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                              }`}
                            >
                              Abri em {fiscalConfig.anoReferencia}
                            </button>
                          </div>

                          {tipoAbertura === "no_ano" && (
                            <div className="pt-1 space-y-1">
                              <label
                                htmlFor="select-mes-abertura"
                                className="text-aux text-ink3 block"
                              >
                                Mês de abertura (limite proporcional de{" "}
                                <span className="num">
                                  {money(fiscalConfig.limiteMensalAbertura)}/mês
                                </span>
                                )
                              </label>
                              <select
                                id="select-mes-abertura"
                                value={mesAbertura}
                                onChange={(e) =>
                                  setMesAbertura(Number(e.target.value))
                                }
                                className="input"
                              >
                                {MESES_ABERTURA.map((m) => (
                                  <option key={m.mes} value={m.mes}>
                                    {m.nome} de {fiscalConfig.anoReferencia}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <label
                              htmlFor="slider-faturamento-teto"
                              className="text-body font-medium text-ink"
                            >
                              Faturamento acumulado simulado
                            </label>
                            <span className="text-card font-semibold text-accent num">
                              {money(faturamentoClamp)}
                            </span>
                          </div>
                          <input
                            id="slider-faturamento-teto"
                            type="range"
                            min={0}
                            max={maxSliderTeto}
                            step={500}
                            value={faturamentoClamp}
                            onChange={(e) =>
                              setFaturamentoSimulado(Number(e.target.value))
                            }
                            className="norteia-range"
                          />
                          <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap pt-0.5">
                            {[
                              {
                                label: "60% · Seguro",
                                val:
                                  Math.round((tetoEfetivo * 0.6) / 500) * 500,
                              },
                              {
                                label: `${PCT_ATENCAO + 5}% · Atenção`,
                                val:
                                  Math.round(
                                    (tetoEfetivo *
                                      (fiscalConfig.zonas.atencao + 0.05)) /
                                      500,
                                  ) * 500,
                              },
                              {
                                label: "105% · Acima",
                                val:
                                  Math.round((tetoEfetivo * 1.05) / 500) * 500,
                              },
                            ].map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() =>
                                  setFaturamentoSimulado(preset.val)
                                }
                                className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3 py-1 rounded-full bg-sunken text-[11px] sm:text-aux text-ink2 hover:text-ink border border-line num transition-colors truncate"
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </motion.div>

                      {/* Leitura ao vivo à direita */}
                      <motion.div
                        style={{ y: f2ReadoutY }}
                        className="lg:col-span-7 p-4 sm:p-7 bg-sunken/25 flex flex-col justify-between gap-4 sm:gap-6 will-change-transform"
                      >
                        <div className="space-y-4 sm:space-y-6">
                          {/* Bloco superior: Guia DAS mensal */}
                          <div className="pb-3.5 sm:pb-5 border-b border-line flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 flex-wrap">
                            <div className="space-y-0.5 sm:space-y-1">
                              <span className="text-aux font-medium text-ink3 block">
                                Guia mensal ({regimeDas.nome})
                              </span>
                              <p className="text-[22px] sm:text-[24px] leading-[28px] sm:leading-[30px] font-semibold text-ink num">
                                {money(regimeDas.valor)}
                              </p>
                              <p className="text-[11px] sm:text-aux text-ink3 num">
                                {regimeDas.detalhe}
                              </p>
                            </div>
                            <StatusChip tone="warn" className="shrink-0 num">
                              Vence dia {fiscalConfig.diaVencimentoDAS}
                            </StatusChip>
                          </div>

                          {/* Bloco inferior: Termômetro ao vivo */}
                          <div className="space-y-2.5 sm:space-y-3">
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                              <div>
                                <span className="text-aux font-medium text-ink3 block">
                                  Termômetro do teto{" "}
                                  {tipoAbertura === "no_ano"
                                    ? `proporcional (${13 - mesAbertura} meses)`
                                    : `anual (${fiscalConfig.anoReferencia})`}
                                </span>
                                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-1 num">
                                  <span className="text-[24px] leading-[30px] sm:text-stat font-semibold text-ink">
                                    {money(faturamentoClamp)}
                                  </span>
                                  <span className="text-body text-ink3">
                                    de {money(tetoEfetivo)} ({pctTeto}%)
                                  </span>
                                </div>
                              </div>
                              <StatusChip
                                tone={statusTeto.tone}
                                className="shrink-0"
                              >
                                {statusTeto.chip}
                              </StatusChip>
                            </div>

                            <div
                              role="progressbar"
                              aria-label="Percentual simulado do limite de faturamento do MEI"
                              aria-valuenow={Math.min(100, pctTeto)}
                              aria-valuetext={`${pctTeto}% (${money(faturamentoClamp)} de ${money(tetoEfetivo)})`}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              className="relative h-3 w-full rounded-full bg-sunken overflow-hidden"
                            >
                              <span
                                aria-hidden="true"
                                title={`Faixa de atenção em ${PCT_ATENCAO}%`}
                                className="absolute top-0 bottom-0 w-0.5 bg-surface z-10"
                                style={{ left: `${PCT_ATENCAO}%` }}
                              />
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  statusTeto.tone === "risk"
                                    ? "bg-risk"
                                    : statusTeto.tone === "warn"
                                      ? "bg-warn"
                                      : "bg-pos"
                                }`}
                                style={{ width: `${barraTetoLargura}%` }}
                              />
                            </div>

                            <p className="text-body text-ink2 leading-relaxed num">
                              {statusTeto.texto}
                            </p>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <p className="text-aux text-ink3">
                            Cópia rápida do CNPJ · Anexo de comprovante ·
                            Lembrete .ics no calendário
                          </p>
                          <button
                            type="button"
                            onClick={() => onAbrirDemo("/das")}
                            className="btn btn-primary btn-sm self-start sm:self-auto shrink-0"
                          >
                            <span>Explorar Central do DAS</span>
                            <ArrowRight
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}

                  {abaBancada === "balcao" && (
                    <motion.div
                      key="balcao"
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                      }
                      transition={{ duration: dur.fast, ease }}
                      className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line"
                    >
                      {/* Controles à esquerda */}
                      <motion.div
                        style={{ y: f2ControlsY }}
                        className="lg:col-span-5 p-4 sm:p-7 space-y-3.5 sm:space-y-5 will-change-transform"
                      >
                        <div className="space-y-1.5 sm:space-y-2">
                          <span className="text-aux sm:text-body font-medium text-ink block">
                            Escolha o fluxo para visualizar
                          </span>
                          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                            <button
                              type="button"
                              onClick={() => setModoBalcao("recibo")}
                              className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-ctl border text-aux font-medium transition-colors ${
                                modoBalcao === "recibo"
                                  ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                                  : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                              }`}
                            >
                              Recibo em PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => setModoBalcao("importacao")}
                              className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-ctl border text-aux font-medium transition-colors ${
                                modoBalcao === "importacao"
                                  ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                                  : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                              }`}
                            >
                              Importação local
                            </button>
                          </div>
                        </div>

                        {modoBalcao === "recibo" ? (
                          <>
                            <div className="space-y-1.5 sm:space-y-2">
                              <span className="text-aux sm:text-body font-medium text-ink block">
                                Redação do comprovante
                              </span>
                              <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                                {[
                                  { id: "Recebi", sub: "Você sozinho" },
                                  { id: "Recebemos", sub: "Negócio / equipe" },
                                ].map((op) => (
                                  <button
                                    key={op.id}
                                    type="button"
                                    onClick={() => setPronomeRecibo(op.id)}
                                    className={`min-h-[42px] sm:min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-ctl border text-left transition-colors ${
                                      pronomeRecibo === op.id
                                        ? "bg-accent-soft border-accent/50 text-accent"
                                        : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                                    }`}
                                  >
                                    <span className="text-aux font-semibold block">
                                      {op.id.toUpperCase()}
                                    </span>
                                    <span className="text-[11px] opacity-85">
                                      {op.sub}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5 sm:space-y-2">
                              <span className="text-aux sm:text-body font-medium text-ink block">
                                Forma de pagamento recebida
                              </span>
                              <div className="grid grid-cols-4 lg:grid-cols-2 gap-1.5 sm:gap-2">
                                {FORMAS_PAGAMENTO_RECEITA.map((forma) => {
                                  const ativa = forma.id === formaPagamento;
                                  return (
                                    <button
                                      key={forma.id}
                                      type="button"
                                      onClick={() =>
                                        setFormaPagamento(forma.id)
                                      }
                                      className={`min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-ctl border text-[11px] sm:text-aux font-medium transition-colors ${
                                        ativa
                                          ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                                          : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                                      }`}
                                    >
                                      {forma.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <p className="hidden sm:block text-aux text-ink3 leading-relaxed pt-2 border-t border-line">
                              <strong className="text-ink font-medium">
                                Recibo ou NFS-e?
                              </strong>{" "}
                              {fiscalConfig.textos.obrigatoriedadeNFSe}
                            </p>
                          </>
                        ) : (
                          <>
                            <div className="space-y-2">
                              <span className="text-body font-medium text-ink block">
                                Formatos aceitos no navegador
                              </span>
                              <div className="grid grid-cols-4 gap-2">
                                {FORMATOS_IMPORTACAO.map((fmt) => {
                                  const ativo = fmt.id === formatoImportacao;
                                  return (
                                    <button
                                      key={fmt.id}
                                      type="button"
                                      onClick={() =>
                                        setFormatoImportacao(fmt.id)
                                      }
                                      className={`min-h-[40px] rounded-ctl border text-aux font-semibold transition-colors ${
                                        ativo
                                          ? "bg-accent-soft border-accent/50 text-accent"
                                          : "bg-sunken/50 border-line text-ink2 hover:text-ink"
                                      }`}
                                    >
                                      .{fmt.id}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="space-y-1.5 pt-2 border-t border-line">
                              <p className="text-body font-semibold text-ink">
                                {formatoSelecionado.titulo}
                              </p>
                              <p className="text-aux text-ink2 leading-relaxed">
                                {formatoSelecionado.descricao}
                              </p>
                            </div>
                          </>
                        )}
                      </motion.div>

                      {/* Artefato visual à direita */}
                      <motion.div
                        style={{ y: f2ReadoutY }}
                        className="lg:col-span-7 p-4 sm:p-7 bg-sunken/25 flex flex-col justify-between gap-4 sm:gap-6 will-change-transform"
                      >
                        {modoBalcao === "recibo" ? (
                          <>
                            <div className="rounded-ctl bg-surface border border-line p-4 sm:p-5 space-y-3 sm:space-y-4">
                              <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-line">
                                <div>
                                  <p className="text-aux font-semibold uppercase tracking-wider text-ink3 num">
                                    Recibo nº 042 · Exemplo ilustrativo
                                  </p>
                                  <h3 className="text-card font-semibold text-ink mt-0.5">
                                    Ateliê & Serviços do Bairro MEI
                                  </h3>
                                </div>
                                <StatusChip tone="pos">
                                  Pago via {formaPagamento}
                                </StatusChip>
                              </div>

                              <div className="flex items-baseline justify-between gap-3 flex-wrap">
                                <span className="text-aux text-ink3">
                                  Valor recebido
                                </span>
                                <span className="text-stat font-semibold text-ink num">
                                  {money(380)}
                                </span>
                              </div>

                              <p className="text-body text-ink2 leading-relaxed">
                                <strong className="text-ink font-semibold">
                                  {pronomeRecibo}
                                </strong>{" "}
                                de{" "}
                                <strong className="text-ink font-medium">
                                  Padaria Central Ltda (Exemplo)
                                </strong>{" "}
                                a quantia de{" "}
                                <span className="num font-medium text-ink">
                                  {money(380)}
                                </span>{" "}
                                (trezentos e oitenta reais) referente à
                                manutenção preventiva de vitrine refrigerada.
                              </p>

                              <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-aux text-ink3">
                                <span>
                                  Saídas prontas: PDF formatado · WhatsApp ·
                                  E-mail
                                </span>
                                <span className="num">Emitido no celular</span>
                              </div>
                            </div>

                            <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <p className="text-aux text-ink3">
                                Inclui guia passo a passo para emissão gratuita
                                no Emissor Nacional de NFS-e.
                              </p>
                              <button
                                type="button"
                                onClick={() => onAbrirDemo("/notas")}
                                className="btn btn-primary btn-sm self-start sm:self-auto shrink-0"
                              >
                                <FileText
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Ver Recibos e Notas</span>
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-aux">
                                {[
                                  {
                                    passo: "1. Arquivo local",
                                    detalhe: `Você seleciona o .${formatoSelecionado.id}`,
                                  },
                                  {
                                    passo: "2. Leitura no navegador",
                                    detalhe: "Zero envio a servidores externos",
                                  },
                                  {
                                    passo: "3. Classificação rápida",
                                    detalhe: "Separa conta do CNPJ da pessoal",
                                  },
                                ].map((etapa) => (
                                  <div
                                    key={etapa.passo}
                                    className="rounded-ctl bg-surface border border-line p-3 space-y-0.5"
                                  >
                                    <p className="font-semibold text-ink num">
                                      {etapa.passo}
                                    </p>
                                    <p className="text-ink3">{etapa.detalhe}</p>
                                  </div>
                                ))}
                              </div>

                              <div className="rounded-ctl bg-surface border border-line divide-y divide-line">
                                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                                  <div className="min-w-0">
                                    <p className="text-body font-medium text-ink leading-snug">
                                      {formatoSelecionado.origemExemplo}
                                    </p>
                                    <p className="text-aux text-ink3">
                                      {formatoSelecionado.tagExemplo}
                                    </p>
                                  </div>
                                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                                    <StatusChip tone="pos">
                                      Identificado
                                    </StatusChip>
                                    <span
                                      className={`text-body font-semibold num ${
                                        formatoSelecionado.valorExemplo >= 0
                                          ? "text-pos"
                                          : "text-ink"
                                      }`}
                                    >
                                      {formatoSelecionado.valorExemplo >= 0
                                        ? `+${money(formatoSelecionado.valorExemplo)}`
                                        : money(
                                            formatoSelecionado.valorExemplo,
                                          )}
                                    </span>
                                  </div>
                                </div>

                                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                                  <div className="min-w-0">
                                    <p className="text-body font-medium text-ink leading-snug">
                                      Compra supermercado família (Exemplo)
                                    </p>
                                    <p className="text-aux text-ink3">
                                      Sugestão: manter fora do caixa do CNPJ
                                    </p>
                                  </div>
                                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                                    <StatusChip tone="warn">
                                      Conta pessoal?
                                    </StatusChip>
                                    <span className="text-body font-semibold text-ink2 num">
                                      {money(-148.5)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <p className="text-aux text-ink3">
                                Seus arquivos são processados localmente e os
                                registros ficam salvos no navegador.
                              </p>
                              <button
                                type="button"
                                onClick={() => onAbrirDemo("/financeiro")}
                                className="btn btn-primary btn-sm self-start sm:self-auto shrink-0"
                              >
                                <Wallet
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Ver Faturamento e Extratos</span>
                              </button>
                            </div>
                          </>
                        )}
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          </section>

          {/* =================================================================
              FAIXA 3: MODO DE MISSÕES (APRENDIZADO GUIADO SOB DEMANDA)
             ================================================================= */}
          <section
            id="secao-missoes"
            ref={missoesRef}
            aria-labelledby="titulo-missoes"
            className="mobile-snap-section scroll-mt-20 pt-8 sm:pt-16 lg:pt-20 border-t border-line grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
          >
            <motion.div
              style={missoesIntroLayer}
              className="lg:col-span-5 space-y-5 will-change-transform"
            >
              <div className="space-y-3">
                <StatusChip tone="info" icon={Compass}>
                  Modo de Missões
                </StatusChip>
                <h2
                  id="titulo-missoes"
                  className="text-[24px] sm:text-[32px] leading-[1.16] font-semibold text-ink tracking-tight"
                >
                  Novo no CNPJ? Aprenda fazendo, uma missão por vez.
                </h2>
                <p className="text-body sm:text-[15.5px] leading-relaxed text-ink2">
                  Quem nunca mexeu com Receita Federal ou sistema financeiro não
                  precisa adivinhar onde clicar. Você escolhe o que quer aprender
                  e a tela destaca cada botão na prática, traduzindo o porquê de
                  cada obrigação.
                </p>
              </div>

              <ul className="space-y-3 pt-2 border-t border-line/80 text-aux sm:text-body text-ink2">
                <li className="flex items-start gap-2.5">
                  <Timer
                    className="w-4 h-4 text-accent shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-ink font-semibold num">
                      7 missões curtas (1 a 2 min):
                    </strong>{" "}
                    sem tutoriais intermináveis logo na entrada.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="w-4 h-4 text-pos shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-ink font-semibold">
                      Zero risco de errar:
                    </strong>{" "}
                    usa seus dados reais apenas como leitura (ou valores de
                    exemplo se ainda estiver começando).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Compass
                    className="w-4 h-4 text-accent shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-ink font-semibold">
                      Sempre à mão:
                    </strong>{" "}
                    reabra quando quiser pelo painel ou continue de onde parou.
                  </span>
                </li>
              </ul>
            </motion.div>

            <div className="lg:col-span-7 relative">
              <AmbientLightSpot
                tone="accent"
                className="-top-10 -right-10 w-80 h-80 opacity-85"
              />
              <AmbientLightSpot
                tone="pos"
                className="-bottom-10 -left-10 w-72 h-72 opacity-75"
              />
              <motion.div
                style={missoesCardLayer}
                className="card relative z-10 bg-surface/85 dark:bg-surface/75 backdrop-blur-md p-5 sm:p-6 space-y-5 will-change-transform"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-line">
                  <div>
                    <h3 className="text-card font-semibold text-ink">
                      Espie como funciona na tela
                    </h3>
                    <p className="text-aux text-ink3">
                      Toque em uma missão de amostra para ver os passos guiados.
                    </p>
                  </div>
                  <span className="num text-[11px] font-semibold px-2.5 py-1 rounded-full bg-accent-soft text-accent self-start sm:self-center">
                    Trilha guiada · 7 missões
                  </span>
                </div>

                {/* Seletor de missões de amostra */}
                <div
                  role="tablist"
                  aria-label="Amostras do Modo de Missões"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  {MISSOES_AMOSTRA.map((m) => {
                    const ativo = m.id === missaoAmostraAtiva.id;
                    return (
                      <button
                        key={m.id}
                        id={`tab-missao-landing-${m.id}`}
                        type="button"
                        role="tab"
                        aria-selected={ativo}
                        aria-controls="painel-missao-landing"
                        tabIndex={ativo ? 0 : -1}
                        onClick={() => setMissaoAmostraId(m.id)}
                        onKeyDown={(e) =>
                          handleTabKeyDown(
                            e,
                            MISSOES_AMOSTRA,
                            missaoAmostraAtiva.id,
                            setMissaoAmostraId,
                            "tab-missao-landing",
                          )
                        }
                        className={`min-h-[44px] px-3 py-2 rounded-ctl border text-aux font-medium text-left sm:text-center transition-colors ${
                          ativo
                            ? "bg-accent-soft border-accent/50 text-accent font-semibold"
                            : "bg-sunken/60 border-line text-ink2 hover:text-ink"
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* Painel da missão selecionada */}
                <div
                  id="painel-missao-landing"
                  role="tabpanel"
                  aria-labelledby={`tab-missao-landing-${missaoAmostraAtiva.id}`}
                  className="rounded-ctl bg-sunken/45 border border-line p-4 sm:p-5 space-y-4"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={missaoAmostraAtiva.id}
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                      }
                      transition={{ duration: dur.fast, ease }}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-medium text-ink3 num">
                            {missaoAmostraAtiva.categoria} ·{" "}
                            {missaoAmostraAtiva.tempo}
                          </span>
                          <h4 className="text-body sm:text-card font-semibold text-ink">
                            {missaoAmostraAtiva.titulo}
                          </h4>
                        </div>
                        <StatusChip tone="pos" icon={CheckCircle2}>
                          Passo a passo visual
                        </StatusChip>
                      </div>

                      <ol className="space-y-2.5">
                        {missaoAmostraAtiva.passos.map((passoTexto, idx) => (
                          <li
                            key={passoTexto}
                            className="rounded-ctl bg-surface border border-line/80 px-3.5 py-2.5 flex items-start gap-3 text-aux sm:text-body text-ink2"
                          >
                            <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-aux font-semibold inline-flex items-center justify-center shrink-0 num mt-0.5">
                              {idx + 1}
                            </span>
                            <span className="leading-snug">{passoTexto}</span>
                          </li>
                        ))}
                      </ol>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="pt-2 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-aux text-ink3">
                    Abra o modo demonstração com o Menu de Missões já pronto
                    para testar.
                  </p>
                  <button
                    type="button"
                    onClick={() => onAbrirDemo("/?missoes=1")}
                    className="btn btn-primary min-h-[44px] self-start sm:self-auto shrink-0"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Experimentar Missões</span>
                  </button>
                </div>
              </motion.div>
            </div>
          </section>

          {/* =================================================================
              FAIXA DE COMPROMISSOS (fatos reais de arquitetura e postura do produto)
             ================================================================= */}
          <section
            ref={compromissosRef}
            aria-label="Compromissos do Norteia MEI"
            className="mobile-snap-section pt-8 sm:pt-12 lg:pt-16 border-t border-line"
          >
            <motion.div
              style={compromissosLayer}
              className="rounded-card bg-white/90 dark:bg-sunken/45 backdrop-blur-md border border-slate-200/90 dark:border-line shadow-[0_8px_28px_rgba(15,23,42,0.06)] dark:shadow-none p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 will-change-transform"
            >
              <div className="flex items-start gap-3">
                <div className="icon-tile w-9 h-9 mt-0.5">
                  <HardDrive className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-body font-semibold text-ink">
                    Dados salvos no seu dispositivo
                  </h3>
                  <p className="text-aux text-ink2 leading-relaxed">
                    Funciona como aplicativo instalável (PWA) e guarda seus
                    lançamentos e arquivos importados localmente no navegador.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="icon-tile w-9 h-9 mt-0.5">
                  <Compass className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-body font-semibold text-ink">
                    Orienta sem nunca obrigar
                  </h3>
                  <p className="text-aux text-ink2 leading-relaxed">
                    Avisos preventivos explicam o próximo passo em linguagem
                    simples — sem bloquear sua rotina nem usar tom punitivo.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="icon-tile w-9 h-9 mt-0.5">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-body font-semibold text-ink">
                    Regras centrais e apoio opcional
                  </h3>
                  <p className="text-aux text-ink2 leading-relaxed num">
                    Limites e prazos de {fiscalConfig.anoReferencia} reunidos
                    em uma fonte única, com diretório opcional para consultar um
                    contador.
                  </p>
                </div>
              </div>
            </motion.div>
          </section>

          {/* =================================================================
              FAIXA 4: FECHAMENTO DE COMANDO (CLOSING DOCK ASSIMÉTRICO)
             ================================================================= */}
          <section
            ref={faixa4Ref}
            aria-labelledby="titulo-cta-final"
            className="mobile-snap-section"
          >
            <motion.div
              style={f4DockLayer}
              className="rounded-card relative overflow-hidden bg-white/90 dark:bg-sunken/45 border border-slate-200/90 dark:border-line shadow-[0_12px_36px_rgba(15,23,42,0.08)] dark:shadow-none backdrop-blur-md p-5 sm:p-10 lg:p-12 will-change-transform"
            >
              {/* Rosa dos ventos geométrica vinculada ao scroll nos dois sentidos */}
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 320 320"
                style={{
                  rotate: compassSvgRotate,
                  y: compassSvgY,
                  scale: compassSvgScale,
                }}
                className="pointer-events-none absolute -right-14 -bottom-16 w-56 h-56 sm:w-72 sm:h-72 text-ink opacity-[0.04] sm:opacity-[0.05] dark:opacity-[0.06] will-change-transform"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              >
                <circle cx="160" cy="160" r="140" />
                <circle cx="160" cy="160" r="98" />
                <circle cx="160" cy="160" r="52" />
                <line x1="160" y1="8" x2="160" y2="312" />
                <line x1="8" y1="160" x2="312" y2="160" />
                <polygon points="160,36 172,148 160,160 148,148" />
                <polygon points="160,284 172,172 160,160 148,172" />
              </motion.svg>

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <h2
                    id="titulo-cta-final"
                    className="text-[22px] sm:text-[30px] leading-tight font-semibold text-ink tracking-tight"
                  >
                    Troque as anotações soltas por um painel que fala a sua
                    língua.
                  </h2>
                  <p className="text-body sm:text-[15px] text-ink2 leading-relaxed max-w-[58ch]">
                    Crie sua conta para organizar suas próprias vendas, preços e
                    guias DAS — ou abra agora o modo demonstração com dados de
                    exemplo antes de cadastrar qualquer coisa.
                  </p>
                </div>

                <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row flex-wrap items-stretch sm:items-center lg:items-stretch xl:items-center justify-end gap-3">
                  <Link to="/entrar?aba=criar" className="btn btn-primary">
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Criar conta gratuita</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onAbrirDemo("/")}
                    className="btn btn-secondary hero-cta-glow min-h-[44px]"
                  >
                    <Sparkles
                      className="w-4 h-4 text-accent"
                      aria-hidden="true"
                    />
                    <span>Explorar com exemplo</span>
                  </button>
                  <Link
                    to="/entrar"
                    className="btn btn-ghost btn-sm inline-flex items-center justify-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Já tenho conta — Entrar</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          </section>
        </div>
      </main>

      {/* =====================================================================
          FOOTER PANORÂMICO INTERATIVO EXCLUSIVO DA LANDING PAGE
         ===================================================================== */}
      <LandingPanoramicFooter
        onAbrirDemo={onAbrirDemo}
        onSelectBancada={setAbaBancada}
        compassRotation={compassRotation}
        onExpandChange={onFooterExpandChange}
        prefersReducedMotion={prefersReducedMotion}
      />
    </div>
  );
}
