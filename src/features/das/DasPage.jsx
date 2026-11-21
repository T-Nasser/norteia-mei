import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  Calendar,
  Paperclip,
  Eye,
  RotateCcw,
  FileCheck2,
  ArrowRight,
  HeartPulse,
  Gauge,
  ShieldCheck,
  BookOpen,
  MessageSquare,
  CalendarCheck2,
  ChevronDown,
  X,
} from "lucide-react";
import {
  StatusChip,
  Banner,
  Modal,
  Field,
  ScreenStatus,
} from "@/components/ui";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { FixedOrientationBlock } from "@/components/FixedOrientationBlock";
import { DeclaracaoPage } from "@/features/declaracao/DeclaracaoPage";
import { SaudeMeiPage } from "@/features/orientacoes/SaudeMeiPage";
import { SimuladorPage } from "@/features/orientacoes/SimuladorPage";
import { useStore } from "@/data/store";
import { useUI } from "@/components/UIContext";
import { useToast } from "@/components/Toast";
import {
  composicaoDAS,
  guiasDoAno,
  limiteDoAno,
  receitasDoAno,
  somaValores,
  zonaDoLimite,
  DAS_STATUS,
  ZONAS,
} from "@/data/calc";
import { fiscalConfig as cfg } from "@/data/fiscalConfig";
import { repository } from "@/data/repository";
import { maskCNPJ } from "@/lib/cnpj";
import { onlyDigits, money, pct, plural, uid } from "@/lib/format";
import { copyText, downloadBlob } from "@/lib/download";
import {
  MESES,
  fmtDate,
  fmtCompetencia,
  monthKeyOf,
  relativeDays,
  todayISO,
  yearOf,
} from "@/lib/dates";
import { dur, ease } from "@/lib/motion";

const ABAS_VALIDAS = ["guia", "declaracao", "saude", "simulador", "auxilio"];
const FILTROS_HISTORICO = [
  { id: "todas", label: "Todas" },
  { id: "pendentes", label: "Pendentes" },
  { id: "pagas", label: "Pagas" },
];

const FAQ_MEI = [
  {
    id: "atraso",
    pergunta: "Esqueci de pagar o DAS no vencimento. O que muda?",
    resposta:
      "Você não perde o CNPJ por um atraso pontual, mas o boleto antigo vence e passa a ter multa diária e juros Selic. Basta emitir uma nova guia atualizada no PGMEI com a data em que você for pagar.",
  },
  {
    id: "sem-faturamento",
    pergunta: "Não faturei nada neste mês. Preciso pagar o DAS mesmo assim?",
    resposta:
      "Sim. O DAS do MEI é um valor fixo mensal independente de vendas ou serviços prestados, pois mantém o CNPJ regular e conta tempo para os benefícios do INSS.",
  },
  {
    id: "comprovante",
    pergunta: "Por que guardar o comprovante de pagamento do DAS?",
    resposta:
      "Em caso de divergência no portal do Simples Nacional ou necessidade de comprovar contribuições ao INSS no futuro, ter a data e o comprovante salvo facilita a conferência.",
  },
];

function formatarTamanhoArquivo(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

const ROTA_POR_ABA = {
  guia: "/das",
  declaracao: "/das?aba=declaracao",
  saude: "/das?aba=saude",
  simulador: "/das?aba=simulador",
  auxilio: "/das?aba=auxilio",
};

export function DasPage({ abaInicial = null }) {
  const { data, derived, marcarDasPago, desmarcarDasPago } = useStore();
  const { baixarCalendario, abrirAssistente } = useUI();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [abaAtiva, setAbaAtiva] = useState(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get("aba");
    if (ABAS_VALIDAS.includes(q)) return q;
    if (ABAS_VALIDAS.includes(abaInicial)) return abaInicial;
    return "guia";
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get("aba");
    if (ABAS_VALIDAS.includes(q)) {
      setAbaAtiva(q);
    } else if (ABAS_VALIDAS.includes(abaInicial)) {
      setAbaAtiva(abaInicial);
    } else if (location.pathname === "/das") {
      setAbaAtiva("guia");
    }
  }, [abaInicial, location.search, location.pathname]);

  const hoje = derived?.hoje || todayISO();
  const anoAtual = yearOf(hoje);
  const [anoSelecionado, setAnoSelecionado] = useState(null);
  const anoAtivo = anoSelecionado ?? anoAtual;

  const guias = useMemo(
    () =>
      data ? guiasDoAno(anoAtivo, data.dasPagamentos, data.company, hoje) : [],
    [data, anoAtivo, hoje],
  );

  const [competenciaKey, setCompetenciaKey] = useState(null);
  const competenciaAtiva =
    competenciaKey ?? derived?.guia?.key ?? derived?.mk ?? monthKeyOf(hoje);

  const guiaSelecionada = useMemo(
    () =>
      guias.find((g) => g.key === competenciaAtiva) ||
      guias.find((g) => g.status === "atrasada") ||
      guias.find((g) => g.status === "aberta") ||
      guias[guias.length - 1] ||
      null,
    [guias, competenciaAtiva],
  );

  const [filtroHistorico, setFiltroHistorico] = useState("todas");
  const [mostrarTodosMobile, setMostrarTodosMobile] = useState(false);
  const [copiadoCnpj, setCopiadoCnpj] = useState(null);
  const [cnpjCopiadoUmaVez, setCnpjCopiadoUmaVez] = useState(false);
  const [abriuPgmei, setAbriuPgmei] = useState(false);
  const [ultimoDesmarcado, setUltimoDesmarcado] = useState(null);
  const [faqAberto, setFaqAberto] = useState("atraso");
  const copyTimerRef = useRef(null);
  const guiaDetalheRef = useRef(null);
  const tabScrollRef = useRef(null);
  const mountedTabsRef = useRef(false);

  useEffect(() => {
    const container = tabScrollRef.current;
    const activeBtn = document.getElementById(`das-tab-${abaAtiva}`);
    if (!container || !activeBtn) return;
    const targetLeft =
      activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.offsetWidth / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior:
        mountedTabsRef.current && !prefersReducedMotion ? "smooth" : "auto",
    });
    mountedTabsRef.current = true;
  }, [abaAtiva, prefersReducedMotion]);

  const selecionarAba = useCallback(
    (novaAba, { focusPanel = false, scrollTop = false } = {}) => {
      if (!ABAS_VALIDAS.includes(novaAba)) return;
      setAbaAtiva(novaAba);
      const destino = ROTA_POR_ABA[novaAba] || "/das";
      if (`${location.pathname}${location.search}` !== destino) {
        navigate(destino, { replace: true });
      }
      if (scrollTop) {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      }
      if (focusPanel) {
        requestAnimationFrame(() => {
          document.getElementById(`das-panel-${novaAba}`)?.focus();
        });
      }
    },
    [location.pathname, location.search, navigate, prefersReducedMotion],
  );

  // Modal "Já paguei"
  const [modalGuia, setModalGuia] = useState(null);
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const [arquivo, setArquivo] = useState(null);
  const [erroModal, setErroModal] = useState("");

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const guiasFiltradas = useMemo(() => {
    if (filtroHistorico === "pagas") return guias.filter((g) => g.pago);
    if (filtroHistorico === "pendentes") {
      return guias.filter(
        (g) => g.status === "aberta" || g.status === "atrasada",
      );
    }
    return guias;
  }, [guias, filtroHistorico]);

  const {
    pagasAno,
    atrasadasAno,
    abertasAno,
    pendentesAno,
    totalPagoAno,
    totalPendenteAno,
  } = useMemo(() => {
    const pagas = guias.filter((g) => g.pago);
    const atrasadas = guias.filter((g) => g.status === "atrasada");
    const abertas = guias.filter((g) => g.status === "aberta");
    const pendentes = [...atrasadas, ...abertas];
    return {
      pagasAno: pagas,
      atrasadasAno: atrasadas,
      abertasAno: abertas,
      pendentesAno: pendentes,
      totalPagoAno: pagas.reduce((acc, g) => acc + (g.valor || 0), 0),
      totalPendenteAno: pendentes.reduce((acc, g) => acc + (g.valor || 0), 0),
    };
  }, [guias]);

  const handleTabKeyDown = useCallback(
    (e, items, currentId, onSelect, idPrefix) => {
      const idx = items.indexOf(currentId);
      if (idx === -1) return;
      let nextIdx = null;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % items.length;
      else if (e.key === "ArrowLeft")
        nextIdx = (idx - 1 + items.length) % items.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = items.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        const targetId = items[nextIdx];
        onSelect(targetId);
        document.getElementById(`${idPrefix}-${targetId}`)?.focus();
      }
    },
    [],
  );

  if (!data || !derived) return <ScreenStatus loading />;

  const comp = composicaoDAS(
    data.company?.atividade,
    data.company?.atividadesSecundarias,
  );
  const cnpjMascara = maskCNPJ(data.company?.cnpj || "");
  const cnpjNumeros = onlyDigits(data.company?.cnpj || "");

  const copiarCnpj = async (comPontuacao = false) => {
    await copyText(comPontuacao ? cnpjMascara : cnpjNumeros);
    setCnpjCopiadoUmaVez(true);
    setCopiadoCnpj(comPontuacao ? "mascara" : "limpo");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiadoCnpj(null), 2200);
    toast("CNPJ copiado.");
  };

  const trocarAno = (novoAno) => {
    const guiasNovoAno = guiasDoAno(
      novoAno,
      data.dasPagamentos,
      data.company,
      hoje,
    );
    const alvo =
      guiasNovoAno.find((g) => g.status === "atrasada") ||
      guiasNovoAno.find((g) => g.status === "aberta") ||
      guiasNovoAno[guiasNovoAno.length - 1];
    setAnoSelecionado(novoAno);
    setCompetenciaKey(alvo?.key || `${novoAno}-01`);
  };

  const abrirModalPagamento = (g) => {
    setModalGuia(g);
    setDataPagamento(hoje);
    setArquivo(null);
    setErroModal("");
  };

  const selecionarArquivoModal = (e) => {
    const file = e.target.files?.[0] || null;
    e.target.value = "";
    if (!file) return;
    if (file.size > cfg.tamanhoMaxComprovanteMB * 1024 * 1024) {
      setErroModal(
        `O arquivo deve ter no máximo ${cfg.tamanhoMaxComprovanteMB} MB.`,
      );
      setArquivo(null);
      return;
    }
    setErroModal("");
    setArquivo(file);
  };

  const confirmarPagamento = async (e) => {
    e.preventDefault();
    if (!dataPagamento) {
      setErroModal("Informe a data em que o pagamento foi feito.");
      return;
    }
    let comprovanteId = modalGuia?.comprovanteId || null;
    if (arquivo) {
      if (arquivo.size > cfg.tamanhoMaxComprovanteMB * 1024 * 1024) {
        setErroModal(
          `O arquivo deve ter no máximo ${cfg.tamanhoMaxComprovanteMB} MB.`,
        );
        return;
      }
      comprovanteId = uid("comp");
      await repository.salvarArquivo(comprovanteId, arquivo);
    }
    marcarDasPago(modalGuia.key, { dataPagamento, comprovanteId });
    setUltimoDesmarcado((prev) => (prev?.key === modalGuia.key ? null : prev));
    toast(`DAS de ${fmtCompetencia(modalGuia.key)} marcado como pago.`);
    setModalGuia(null);
  };

  const handleDesmarcarGuia = (g) => {
    if (!g) return;
    setUltimoDesmarcado({
      key: g.key,
      dataPagamento: g.dataPagamento || hoje,
      comprovanteId: g.comprovanteId || null,
    });
    desmarcarDasPago(g.key);
    toast(`DAS de ${fmtCompetencia(g.key)} desmarcado.`, "info");
  };

  const handleDesfazerDesmarque = () => {
    if (!ultimoDesmarcado) return;
    marcarDasPago(ultimoDesmarcado.key, {
      dataPagamento: ultimoDesmarcado.dataPagamento,
      comprovanteId: ultimoDesmarcado.comprovanteId,
    });
    toast(`Pagamento de ${fmtCompetencia(ultimoDesmarcado.key)} restaurado.`);
    setUltimoDesmarcado(null);
  };

  const verComprovante = async (comprovanteId) => {
    const arq = await repository.obterArquivo(comprovanteId);
    if (!arq?.blob) {
      toast(
        "Comprovante não encontrado neste navegador. Você pode anexar novamente marcando a guia.",
        "warn",
      );
      return;
    }
    downloadBlob(
      arq.blob,
      arq.nome || "comprovante-das",
      arq.tipo || "application/octet-stream",
    );
  };

  const statusInfo = guiaSelecionada
    ? DAS_STATUS[guiaSelecionada.status] || DAS_STATUS.aberta
    : DAS_STATUS.aberta;
  const {
    dec,
    decEnviada,
    acumulado,
    limite,
    mk,
    guiasAbertas = [],
    guiasAtrasadas = [],
    orientacoes = [],
  } = derived;
  const limiteAnoAtivo =
    anoAtivo === anoAtual ? limite : limiteDoAno(data.company, anoAtivo);
  const acumuladoAnoAtivo =
    anoAtivo === anoAtual
      ? acumulado
      : somaValores(receitasDoAno(data.receitas, anoAtivo));
  const usadoAnoAtivo = limiteAnoAtivo.valor
    ? acumuladoAnoAtivo / limiteAnoAtivo.valor
    : 0;
  const zonaAnoAtivo = zonaDoLimite(usadoAnoAtivo);
  const zonaInfo = ZONAS[zonaAnoAtivo] || ZONAS.segura;
  const temPrioritariaSaude = orientacoes.some(
    (o) => o.gravidade === "risco" || o.gravidade === "atencao",
  );

  const ABAS_CENTRAL = [
    {
      id: "guia",
      label: "Guia DAS",
      Icon: CalendarCheck2,
      badge: guiasAbertas.length,
      tone: guiasAtrasadas.length > 0 ? "risk" : "warn",
    },
    {
      id: "declaracao",
      label: "Declaração (DASN)",
      Icon: FileCheck2,
      badgeText: !decEnviada && dec?.periodoAberto ? "Aberta" : null,
      tone: "warn",
    },
    {
      id: "saude",
      label: "Saúde do MEI",
      Icon: HeartPulse,
      badge: orientacoes.length,
      tone: temPrioritariaSaude ? "warn" : "info",
    },
    { id: "simulador", label: "Simulador", Icon: Gauge },
    { id: "auxilio", label: "Auxílio MEI", Icon: BookOpen },
  ];

  const badgeToneClass = {
    risk: "bg-risk-soft text-risk",
    warn: "bg-warn-soft text-warn",
    info: "bg-accent-soft text-accent",
  };

  const progressoPagas = guias.length ? pagasAno.length / guias.length : 0;
  const mesPrazoNome = MESES[(cfg.declaracao.mesPrazo || 5) - 1] || "maio";

  const guiasMobileVisiveis = useMemo(() => {
    if (mostrarTodosMobile || filtroHistorico !== "todas") {
      return guiasFiltradas;
    }
    const relevantes = guiasFiltradas.filter(
      (g) =>
        g.status === "atrasada" ||
        g.status === "aberta" ||
        g.key === guiaSelecionada?.key ||
        g.key === mk,
    );
    if (relevantes.length > 0) return relevantes;
    return guiasFiltradas.slice(-3);
  }, [
    guiasFiltradas,
    mostrarTodosMobile,
    filtroHistorico,
    guiaSelecionada?.key,
    mk,
  ]);

  const selecionarCompetenciaMobile = (key) => {
    setCompetenciaKey(key);
    requestAnimationFrame(() => {
      guiaDetalheRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho unificado da Central DAS & MEI */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-page font-semibold text-ink mt-0.5">
            Faturamento, DAS & Central do MEI
          </h1>
          <p className="text-body text-ink2 mt-0.5">
            Suas guias mensais, declaração anual, saúde do negócio, simulador de
            limite e orientações em um único lugar.
          </p>
        </div>

        {abaAtiva === "guia" && (
          <div className="flex flex-wrap items-center justify-start sm:justify-end gap-2.5 w-full sm:w-auto shrink-0">
            <label htmlFor="das-ano" className="sr-only">
              Ano
            </label>
            <select
              id="das-ano"
              value={anoAtivo}
              onChange={(e) => trocarAno(Number(e.target.value))}
              className="input w-24 sm:w-28 min-h-[44px] num"
            >
              {[anoAtual, anoAtual - 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <label htmlFor="das-comp" className="sr-only">
              Competência
            </label>
            <select
              id="das-comp"
              value={guiaSelecionada?.key || ""}
              onChange={(e) => setCompetenciaKey(e.target.value)}
              className="input flex-1 min-w-[140px] sm:flex-none sm:w-48 min-h-[44px]"
            >
              {guias.map((g) => (
                <option key={g.key} value={g.key}>
                  {fmtCompetencia(g.key)}
                </option>
              ))}
            </select>

            {guiaSelecionada && (
              <StatusChip tone={statusInfo.tone}>{statusInfo.label}</StatusChip>
            )}
          </div>
        )}
      </div>

      {/* Navegação por abas internas com trilha tátil e pílula animada */}
      <div
        ref={tabScrollRef}
        className="overflow-x-auto scroll-thin pb-1 -mx-1 px-1"
      >
        <div
          className="inline-flex p-1 rounded-ctl page-neu-inset gap-1 min-w-max"
          role="tablist"
          aria-label="Central do DAS e Apoio ao MEI"
        >
          {ABAS_CENTRAL.map(({ id, label, Icon, badge, badgeText, tone }) => {
            const ativo = abaAtiva === id;
            const chipCls = badgeToneClass[tone] || badgeToneClass.info;
            return (
              <button
                key={id}
                id={`das-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={ativo}
                aria-controls={`das-panel-${id}`}
                tabIndex={ativo ? 0 : -1}
                onClick={() => selecionarAba(id)}
                onKeyDown={(e) =>
                  handleTabKeyDown(
                    e,
                    ABAS_VALIDAS,
                    id,
                    (next) => selecionarAba(next),
                    "das-tab",
                  )
                }
                className={`relative px-3.5 min-h-[40px] py-1.5 rounded-ctl text-body font-medium transition-colors duration-150 inline-flex items-center gap-2 whitespace-nowrap ${
                  ativo ? "text-ink font-semibold" : "text-ink2 hover:text-ink"
                }`}
              >
                {ativo && (
                  <motion.span
                    layoutId={
                      prefersReducedMotion ? undefined : "das-central-tab-pill"
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${ativo ? "text-accent" : "text-ink3"}`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{label}</span>
                {badge > 0 && (
                  <span
                    className={`relative z-10 num text-[11px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${chipCls}`}
                  >
                    {badge}
                  </span>
                )}
                {!badge && badgeText && (
                  <span
                    className={`relative z-10 text-[11px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${chipCls}`}
                  >
                    {badgeText}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Painel da aba ativa com transição suave */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={abaAtiva}
          id={`das-panel-${abaAtiva}`}
          role="tabpanel"
          aria-labelledby={`das-tab-${abaAtiva}`}
          tabIndex={-1}
          className="focus:outline-none"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
        >
          {abaAtiva === "guia" && (
            <div className="space-y-6">
              {/* Banner discreto para desfazer desmarque recente */}
              <AnimatePresence initial={false}>
                {ultimoDesmarcado && (
                  <motion.div
                    initial={
                      prefersReducedMotion ? false : { opacity: 0, y: -6 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReducedMotion ? undefined : { opacity: 0, y: -6 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : dur.fast,
                      ease,
                    }}
                  >
                    <Banner
                      tone="info"
                      title={`Pagamento de ${fmtCompetencia(ultimoDesmarcado.key)} foi desmarcado.`}
                      onDismiss={() => setUltimoDesmarcado(null)}
                      action={
                        <button
                          type="button"
                          onClick={handleDesfazerDesmarque}
                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                        >
                          <RotateCcw
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          <span>Desfazer</span>
                        </button>
                      }
                    >
                      Se foi por engano, restaure agora com data e comprovante
                      anteriores.
                    </Banner>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Faixa de Resumo Anual (3 KPIs) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* KPI 1: Pagas no ano */}
                <section className="card auth-neu-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="label-caps">Pagas em {anoAtivo}</span>
                    <span className="text-aux text-ink3 num">
                      {pct(progressoPagas)}
                    </span>
                  </div>
                  <p className="text-stat font-semibold text-ink">
                    <AnimatedNumber
                      value={pagasAno.length}
                      format={(v) => `${Math.round(v)}/${guias.length}`}
                    />
                  </p>
                  <div
                    role="progressbar"
                    aria-valuenow={Math.round(progressoPagas * 100)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Progresso de guias DAS pagas em ${anoAtivo}`}
                    className="h-2 w-full rounded-full bg-sunken overflow-hidden"
                  >
                    <motion.div
                      initial={false}
                      animate={{ scaleX: progressoPagas }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.35,
                        ease,
                      }}
                      style={{ transformOrigin: "left" }}
                      className="h-full w-full bg-pos rounded-full"
                    />
                  </div>
                  <p className="text-aux text-ink2 num">
                    Total pago no ano:{" "}
                    <strong className="text-ink">{money(totalPagoAno)}</strong>
                  </p>
                </section>

                {/* KPI 2: Pendências no ano */}
                <section className="card auth-neu-card p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <span className="label-caps">Pendências de {anoAtivo}</span>
                    <p
                      className={`text-card font-semibold num ${
                        atrasadasAno.length > 0
                          ? "text-risk"
                          : abertasAno.length > 0
                            ? "text-warn"
                            : "text-pos"
                      }`}
                    >
                      {atrasadasAno.length > 0
                        ? plural(
                            atrasadasAno.length,
                            "guia atrasada",
                            "guias atrasadas",
                          )
                        : abertasAno.length > 0
                          ? plural(
                              abertasAno.length,
                              "guia em aberto",
                              "guias em aberto",
                            )
                          : "Tudo em dia"}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-aux text-ink2 num">
                      {pendentesAno.length > 0
                        ? `Total pendente: ${money(totalPendenteAno)}`
                        : "Nenhuma guia pendente neste ano"}
                    </p>
                    {pendentesAno.length > 0 &&
                      pendentesAno[0].key !== guiaSelecionada?.key && (
                        <button
                          type="button"
                          onClick={() => setCompetenciaKey(pendentesAno[0].key)}
                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                        >
                          Ver pendente
                        </button>
                      )}
                  </div>
                </section>

                {/* KPI 3: Faturamento anual contra o teto */}
                <section className="card auth-neu-card p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="label-caps">
                        Faturamento em {anoAtivo}
                      </span>
                      <StatusChip tone={zonaInfo.tone}>
                        {zonaInfo.label}
                      </StatusChip>
                    </div>
                    <p className="text-stat font-semibold text-ink">
                      <AnimatedNumber
                        value={usadoAnoAtivo * 100}
                        format={(v) => `${Math.round(v)}%`}
                      />
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-aux text-ink2 num">
                      {money(acumuladoAnoAtivo)} de {money(limiteAnoAtivo.valor)}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        selecionarAba("simulador", {
                          focusPanel: true,
                          scrollTop: true,
                        })
                      }
                      className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                    >
                      Simular limite
                    </button>
                  </div>
                </section>
              </div>

              {/* Banner de atenção quando a guia selecionada está atrasada */}
              {guiaSelecionada?.status === "atrasada" && (
                <Banner
                  tone="risk"
                  title={
                    atrasadasAno.length >= 2
                      ? `Você tem ${atrasadasAno.length} guias atrasadas em ${anoAtivo}.`
                      : "Esta guia está atrasada."
                  }
                  action={
                    atrasadasAno.length >= 2 ? (
                      <a
                        href={cfg.links.parcelamento}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                      >
                        <span>Ver opções de parcelamento</span>
                        <ExternalLink
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <a
                        href={cfg.links.pgmei}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                      >
                        <span>Emitir atualizada no PGMEI</span>
                        <ExternalLink
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      </a>
                    )
                  }
                >
                  Atraso pontual não cancela o CNPJ — basta gerar a guia atualizada no PGMEI com a data de pagamento.
                </Banner>
              )}

              {/* Cartão "Guia do mês" + Cartão "Passo a passo para gerar sua guia" */}
              {guiaSelecionada && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  {/* Guia do mês (5 colunas) */}
                  <section
                    ref={guiaDetalheRef}
                    id="das-guia-detalhe"
                    className={`lg:col-span-5 scroll-mt-24 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-5 ${
                      guiaSelecionada.status === "atrasada"
                        ? "ring-1 ring-risk/40"
                        : guiaSelecionada.status === "aberta"
                          ? "ring-1 ring-warn/35"
                          : ""
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="label-caps">
                          Guia do mês · {fmtCompetencia(guiaSelecionada.key)}
                        </span>
                        <StatusChip tone={statusInfo.tone}>
                          {statusInfo.label}
                        </StatusChip>
                      </div>

                      <div className="space-y-2">
                        <p className="text-stat font-semibold text-ink">
                          <AnimatedNumber
                            value={guiaSelecionada.valor}
                            format={money}
                          />
                        </p>
                        <div className="flex flex-wrap gap-1.5 text-[12px] text-ink2 num">
                          <span className="rounded-full bg-sunken px-2.5 py-0.5">
                            INSS 5%: {money(comp.inss)}
                          </span>
                          {comp.icms > 0 && (
                            <span className="rounded-full bg-sunken px-2.5 py-0.5">
                              + ICMS {money(comp.icms)}
                            </span>
                          )}
                          {comp.iss > 0 && (
                            <span className="rounded-full bg-sunken px-2.5 py-0.5">
                              + ISS {money(comp.iss)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 space-y-1.5 text-aux">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink3">Vencimento</span>
                          <div className="flex items-center gap-2 num">
                            <strong className="text-ink font-semibold">
                              {fmtDate(guiaSelecionada.vencimento)}
                            </strong>
                            {!guiaSelecionada.pago &&
                              guiaSelecionada.status !== "futura" && (
                                <span
                                  className={
                                    guiaSelecionada.status === "atrasada"
                                      ? "text-risk font-medium"
                                      : "text-warn font-medium"
                                  }
                                >
                                  (
                                  {relativeDays(
                                    guiaSelecionada.vencimento,
                                    hoje,
                                  )}
                                  )
                                </span>
                              )}
                          </div>
                        </div>
                        {guiaSelecionada.pago && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-ink3">Pago em</span>
                            <strong className="text-pos font-semibold num">
                              {fmtDate(guiaSelecionada.dataPagamento)}
                            </strong>
                          </div>
                        )}
                      </div>

                      <p className="text-aux text-ink3">
                        Este é o valor previsto pela sua atividade no MEI.
                        Confira se o boleto gerado no site oficial mostra o
                        mesmo valor.
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-line">
                      {guiaSelecionada.pago ? (
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <span className="inline-flex items-center gap-1.5 text-body font-medium text-pos">
                            <CheckCircle2
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Guia marcada como paga</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {guiaSelecionada.comprovanteId && (
                              <button
                                type="button"
                                onClick={() =>
                                  verComprovante(guiaSelecionada.comprovanteId)
                                }
                                className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                              >
                                <Eye
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Comprovante</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleDesmarcarGuia(guiaSelecionada)
                              }
                              className="btn btn-ghost btn-sm text-ink3 min-h-[40px]"
                            >
                              <RotateCcw
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>Desfazer</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => abrirModalPagamento(guiaSelecionada)}
                          className="btn btn-primary auth-neu-btn w-full min-h-[44px]"
                        >
                          <CheckCircle2
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                          <span>Já paguei</span>
                        </button>
                      )}

                      <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={baixarCalendario}
                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] w-full sm:w-auto"
                        >
                          <Calendar
                            className="w-4 h-4 text-accent"
                            aria-hidden="true"
                          />
                          <span>Adicionar ao calendário</span>
                        </button>
                        <span className="text-[11px] text-ink3">
                          Arquivo .ics para sua agenda.
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* Passo a passo para gerar sua guia (7 colunas — 4 passos diretos) */}
                  <section className="lg:col-span-7 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-card font-semibold text-ink">
                          Passo a passo para gerar sua guia
                        </h2>
                        <p className="text-aux text-ink3 mt-0.5">
                          Emitida gratuitamente no portal oficial da Receita
                          Federal (PGMEI).
                        </p>
                      </div>
                      {guiaSelecionada.pago && (
                        <StatusChip tone="pos">Mês já pago</StatusChip>
                      )}
                    </div>

                    <ol className="space-y-3">
                      {/* Passo 1 */}
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full text-aux font-semibold flex items-center justify-center shrink-0 num ${
                              cnpjCopiadoUmaVez
                                ? "bg-pos-soft text-pos"
                                : "bg-accent-soft text-accent"
                            }`}
                          >
                            {cnpjCopiadoUmaVez ? (
                              <Check
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              "1"
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-body font-medium text-ink">
                              Copie o seu CNPJ{" "}
                              <span className="text-aux font-normal text-ink3">
                                (apenas números para o PGMEI)
                              </span>
                            </p>
                            <p className="text-aux text-ink3 num mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span>{cnpjMascara || "Não informado"}</span>
                              {cnpjMascara && (
                                <button
                                  type="button"
                                  onClick={() => copiarCnpj(true)}
                                  className="text-accent hover:underline font-medium min-h-[36px] px-1 inline-flex items-center gap-1"
                                >
                                  {copiadoCnpj === "mascara"
                                    ? "Copiado!"
                                    : "Com pontuação"}
                                </button>
                              )}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copiarCnpj(false)}
                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] shrink-0"
                        >
                          {copiadoCnpj === "limpo" ? (
                            <Check
                              className="w-4 h-4 text-pos"
                              aria-hidden="true"
                            />
                          ) : (
                            <Copy className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span>
                            {copiadoCnpj === "limpo"
                              ? "CNPJ copiado!"
                              : "Copiar meu CNPJ"}
                          </span>
                        </button>
                      </li>

                      {/* Passo 2 */}
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full text-aux font-semibold flex items-center justify-center shrink-0 num ${
                              abriuPgmei
                                ? "bg-pos-soft text-pos"
                                : "bg-accent-soft text-accent"
                            }`}
                          >
                            {abriuPgmei ? (
                              <Check
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              "2"
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-body font-medium text-ink">
                              Abra o PGMEI
                            </p>
                            <p className="text-aux text-ink3">
                              Você vai para o portal oficial do governo.
                            </p>
                          </div>
                        </div>
                        <a
                          href={cfg.links.pgmei}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setAbriuPgmei(true)}
                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] shrink-0"
                        >
                          <span>Abrir o PGMEI</span>
                          <ExternalLink
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                        </a>
                      </li>

                      {/* Passo 3 */}
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-aux font-semibold flex items-center justify-center shrink-0 num">
                          3
                        </span>
                        <p className="text-body text-ink">
                          No portal, cole o CNPJ, escolha{" "}
                          <strong className="font-semibold">
                            {fmtCompetencia(guiaSelecionada.key)}
                          </strong>{" "}
                          e confira se o valor bate com{" "}
                          <strong className="num">
                            {money(guiaSelecionada.valor)}
                          </strong>
                          .
                        </p>
                      </li>

                      {/* Passo 4 */}
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex items-start gap-3">
                        <span
                          className={`w-6 h-6 rounded-full text-aux font-semibold flex items-center justify-center shrink-0 num ${
                            guiaSelecionada.pago
                              ? "bg-pos-soft text-pos"
                              : "bg-accent-soft text-accent"
                          }`}
                        >
                          {guiaSelecionada.pago ? (
                            <Check
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            "4"
                          )}
                        </span>
                        <p className="text-body text-ink">
                          Pague no aplicativo do seu banco (Pix ou código de
                          barras) e clique em{" "}
                          <strong className="font-semibold">“Já paguei”</strong>{" "}
                          no cartão ao lado para guardar a data e o comprovante.
                        </p>
                      </li>
                    </ol>
                  </section>
                </div>
              )}

              {/* Histórico do ano: tabela no desktop/tablet e lista de cartões no celular */}
              <section className="card auth-neu-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-card font-semibold text-ink">
                      Histórico de {anoAtivo}
                    </h2>
                    <p className="text-aux text-ink3 num">
                      {guias.length}{" "}
                      {guias.length === 1 ? "competência" : "competências"}{" "}
                      exibidas · toque em qualquer mês para detalhar acima.
                    </p>
                  </div>

                  {/* Filtro segmentado do histórico */}
                  <div
                    className="inline-flex p-1 rounded-ctl bg-sunken/90 auth-neu-inset gap-1 self-start sm:self-auto"
                    role="group"
                    aria-label={`Filtrar histórico de ${anoAtivo}`}
                  >
                    {FILTROS_HISTORICO.map(({ id, label }) => {
                      const ativo = filtroHistorico === id;
                      const qtd =
                        id === "todas"
                          ? guias.length
                          : id === "pagas"
                            ? pagasAno.length
                            : pendentesAno.length;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => setFiltroHistorico(id)}
                          className={`relative px-3 min-h-[40px] rounded-[8px] text-aux font-medium transition-colors whitespace-nowrap num ${
                            ativo
                              ? "text-ink font-semibold"
                              : "text-ink2 hover:text-ink"
                          }`}
                        >
                          {ativo && (
                            <motion.span
                              layoutId={
                                prefersReducedMotion
                                  ? undefined
                                  : "das-hist-filter"
                              }
                              transition={{
                                duration: prefersReducedMotion ? 0 : dur.fast,
                                ease,
                              }}
                              className="absolute inset-0 rounded-[8px] bg-surface shadow-sm border border-line/70"
                            />
                          )}
                          <span className="relative z-10">
                            {label} ({qtd})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {guiasFiltradas.length === 0 ? (
                  <div className="rounded-ctl bg-sunken/45 border border-line/60 p-6 text-center space-y-2.5">
                    <p className="text-body font-medium text-ink2">
                      {guias.length === 0
                        ? `Não há guias registradas em ${anoAtivo} para a data de abertura do CNPJ.`
                        : `Nenhuma guia encontrada neste filtro para ${anoAtivo}.`}
                    </p>
                    {guias.length === 0 && anoAtivo !== anoAtual ? (
                      <button
                        type="button"
                        onClick={() => trocarAno(anoAtual)}
                        className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                      >
                        Voltar para {anoAtual}
                      </button>
                    ) : guias.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setFiltroHistorico("todas")}
                        className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                      >
                        Ver todas as guias
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <>
                    {/* Tabela para telas médias e grandes */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-line text-aux text-ink3">
                            <th className="py-2.5 pr-4 font-medium">
                              Competência
                            </th>
                            <th className="py-2.5 px-4 font-medium text-right">
                              Valor
                            </th>
                            <th className="py-2.5 px-4 font-medium">
                              Vencimento
                            </th>
                            <th className="py-2.5 px-4 font-medium">
                              Situação
                            </th>
                            <th className="py-2.5 px-4 font-medium">
                              Data de pagamento
                            </th>
                            <th className="py-2.5 pl-4 font-medium text-right">
                              Ação
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line text-body">
                          {guiasFiltradas.map((g) => {
                            const st =
                              DAS_STATUS[g.status] || DAS_STATUS.aberta;
                            const selecionada = g.key === guiaSelecionada?.key;
                            return (
                              <tr
                                key={g.key}
                                onClick={() => setCompetenciaKey(g.key)}
                                className={`cursor-pointer hover:bg-sunken/50 transition-colors ${
                                  selecionada ? "bg-accent-soft/35" : ""
                                }`}
                              >
                                <td className="py-3 pr-4 font-medium text-ink">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCompetenciaKey(g.key);
                                    }}
                                    className="text-left font-medium text-ink hover:text-accent transition-colors"
                                  >
                                    {fmtCompetencia(g.key)}
                                  </button>
                                </td>
                                <td className="py-3 px-4 text-right num text-ink">
                                  {money(g.valor)}
                                </td>
                                <td className="py-3 px-4 num text-ink2">
                                  {fmtDate(g.vencimento)}
                                </td>
                                <td className="py-3 px-4">
                                  <StatusChip tone={st.tone}>
                                    {st.label}
                                  </StatusChip>
                                </td>
                                <td className="py-3 px-4 num text-ink2">
                                  {g.pago ? fmtDate(g.dataPagamento) : "—"}
                                </td>
                                <td
                                  className="py-3 pl-4 text-right"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {g.pago ? (
                                    <div className="inline-flex items-center justify-end gap-2">
                                      {g.comprovanteId && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            verComprovante(g.comprovanteId)
                                          }
                                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                                        >
                                          <Eye
                                            className="w-3.5 h-3.5"
                                            aria-hidden="true"
                                          />
                                          <span>Comprovante</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleDesmarcarGuia(g)}
                                        className="btn btn-ghost btn-sm text-ink3 min-h-[40px]"
                                      >
                                        Desmarcar
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => abrirModalPagamento(g)}
                                      className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                                    >
                                      Marcar como paga
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Lista de cartões no celular */}
                    <div className="md:hidden space-y-2.5">
                      {guiasMobileVisiveis.map((g) => {
                        const st = DAS_STATUS[g.status] || DAS_STATUS.aberta;
                        const selecionada = g.key === guiaSelecionada?.key;
                        return (
                          <div
                            key={g.key}
                            className={`rounded-ctl p-3.5 space-y-2.5 border transition-colors ${
                              selecionada
                                ? "bg-accent-soft/25 border-accent/45 ring-1 ring-accent/35"
                                : "bg-sunken/50 border-line/60"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => selecionarCompetenciaMobile(g.key)}
                              className="w-full text-left space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-body font-semibold text-ink">
                                  {fmtCompetencia(g.key)}
                                </p>
                                <StatusChip tone={st.tone}>
                                  {st.label}
                                </StatusChip>
                              </div>
                              <div className="flex items-center justify-between text-aux text-ink2 num">
                                <span>
                                  Valor:{" "}
                                  <strong className="text-ink">
                                    {money(g.valor)}
                                  </strong>
                                </span>
                                <span>Vence: {fmtDate(g.vencimento)}</span>
                              </div>
                            </button>

                            {g.pago ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/70 text-aux">
                                <span className="text-pos font-medium num">
                                  Paga em {fmtDate(g.dataPagamento)}
                                </span>
                                <div className="flex items-center gap-2">
                                  {g.comprovanteId && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        verComprovante(g.comprovanteId)
                                      }
                                      className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                                    >
                                      <Eye
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Comprovante</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDesmarcarGuia(g)}
                                    className="btn btn-ghost btn-sm text-ink3 min-h-[40px]"
                                  >
                                    Desmarcar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => abrirModalPagamento(g)}
                                className="btn btn-secondary auth-neu-btn btn-sm w-full min-h-[42px]"
                              >
                                Marcar como paga
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {filtroHistorico === "todas" &&
                        guiasFiltradas.length > guiasMobileVisiveis.length && (
                          <button
                            type="button"
                            onClick={() => setMostrarTodosMobile(true)}
                            className="btn btn-secondary auth-neu-btn w-full min-h-[44px]"
                          >
                            Ver todos os {guiasFiltradas.length} meses de{" "}
                            {anoAtivo}
                          </button>
                        )}
                      {filtroHistorico === "todas" &&
                        mostrarTodosMobile &&
                        guiasFiltradas.length > 3 && (
                          <button
                            type="button"
                            onClick={() => setMostrarTodosMobile(false)}
                            className="btn btn-ghost w-full min-h-[40px] text-ink3"
                          >
                            Mostrar apenas foco atual e pendentes
                          </button>
                        )}
                    </div>
                  </>
                )}
              </section>

              {/* Atalho para a Declaração Anual (DASN-SIMEI) */}
              <section className="card auth-neu-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className="icon-tile w-10 h-10 shrink-0">
                    <FileCheck2
                      className="w-5 h-5 text-accent"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-card font-semibold text-ink">
                        Declaração Anual de Faturamento (DASN-SIMEI)
                      </h2>
                      <StatusChip
                        tone={
                          decEnviada
                            ? "pos"
                            : dec?.periodoAberto
                              ? "warn"
                              : "info"
                        }
                      >
                        {decEnviada
                          ? `Ano-base ${dec?.ano} enviada`
                          : dec?.periodoAberto
                            ? `Prazo aberto até ${fmtDate(dec.prazo)}`
                            : `Ano-base ${dec?.ano || anoAtual - 1}`}
                      </StatusChip>
                    </div>
                    <p className="text-body text-ink2">
                      Além do DAS mensal, todo MEI precisa entregar uma vez por
                      ano o resumo do faturamento do ano anterior.{" "}
                      <span className="num text-ink3">
                        Faturamento acumulado em {anoAtual}:{" "}
                        <strong className="text-ink font-semibold">
                          {money(acumulado)}
                        </strong>
                        .
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-end lg:self-center">
                  <button
                    type="button"
                    onClick={() =>
                      selecionarAba("declaracao", {
                        focusPanel: true,
                        scrollTop: true,
                      })
                    }
                    className="btn btn-primary auth-neu-btn min-h-[44px]"
                  >
                    <span>
                      {decEnviada
                        ? "Ver Declaração DASN"
                        : "Preparar Declaração DASN"}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </section>
            </div>
          )}

          {abaAtiva === "declaracao" && <DeclaracaoPage embedded />}

          {abaAtiva === "saude" && <SaudeMeiPage embedded />}

          {abaAtiva === "simulador" && <SimuladorPage embedded />}

          {abaAtiva === "auxilio" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                {/* Benefícios INSS garantidos pelo DAS */}
                <section className="card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-3">
                      <div className="icon-tile w-10 h-10 bg-pos-soft text-pos">
                        <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-card font-semibold text-ink">
                          Seus direitos no INSS pelo DAS
                        </h2>
                        <p className="text-aux text-ink3">
                          Manter o DAS em dia garante proteção previdenciária
                          para você e sua família.
                        </p>
                      </div>
                    </div>

                    <ul className="space-y-2.5 text-body text-ink2">
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <strong className="text-ink block">
                            Aposentadoria por idade
                          </strong>
                          <span className="text-aux text-ink2">
                            Exige idade mínima legal e contribuição mensal em
                            dia.
                          </span>
                        </div>
                        <span className="rounded-full bg-pos-soft text-pos text-[11px] font-semibold px-2.5 py-0.5 whitespace-nowrap self-start sm:self-center num">
                          180 meses
                        </span>
                      </li>
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <strong className="text-ink block">
                            Auxílio por incapacidade temporária (antigo auxílio-doença)
                          </strong>
                          <span className="text-aux text-ink2">
                            Cobertura em afastamentos por doença ou acidente.
                          </span>
                        </div>
                        <span className="rounded-full bg-accent-soft text-accent text-[11px] font-semibold px-2.5 py-0.5 whitespace-nowrap self-start sm:self-center num">
                          12 meses
                        </span>
                      </li>
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <strong className="text-ink block">
                            Salário-maternidade
                          </strong>
                          <span className="text-aux text-ink2">
                            Contribuições anteriores ao parto, adoção ou guarda.
                          </span>
                        </div>
                        <span className="rounded-full bg-accent-soft text-accent text-[11px] font-semibold px-2.5 py-0.5 whitespace-nowrap self-start sm:self-center num">
                          10 meses
                        </span>
                      </li>
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <strong className="text-ink block">
                            Pensão por morte e auxílio-reclusão
                          </strong>
                          <span className="text-aux text-ink2">
                            Proteção familiar conforme regras e tempo de
                            contribuição.
                          </span>
                        </div>
                        <span className="rounded-full bg-sunken text-ink2 text-[11px] font-semibold px-2.5 py-0.5 whitespace-nowrap self-start sm:self-center">
                          Dependentes
                        </span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => abrirAssistente("inss")}
                    className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] self-start"
                  >
                    <MessageSquare
                      className="w-4 h-4 text-accent"
                      aria-hidden="true"
                    />
                    <span>Tirar dúvida no Assistente</span>
                  </button>
                </section>

                {/* Calendário oficial e regularização de atrasos */}
                <section className="card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-3">
                      <div className="icon-tile w-10 h-10">
                        <Calendar className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-card font-semibold text-ink">
                          Calendário de obrigações & Regularização
                        </h2>
                        <p className="text-aux text-ink3">
                          Datas fixas que evitam multas e bloqueio do CNPJ.
                        </p>
                      </div>
                    </div>

                    <ul className="space-y-2.5 text-body text-ink2">
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5">
                        <strong className="text-ink num">
                          Todo dia {cfg.diaVencimentoDAS}:
                        </strong>{" "}
                        vencimento padrão do DAS mensal (mesmo sem vendas no
                        mês; quando cai em fim de semana, ajusta-se para o
                        próximo dia útil).
                      </li>
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5">
                        <strong className="text-ink num">
                          Até {cfg.declaracao.diaPrazo} de {mesPrazoNome}:
                        </strong>{" "}
                        envio obrigatório da Declaração Anual (DASN-SIMEI) com o
                        faturamento total do ano anterior.
                      </li>
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5">
                        <strong className="text-ink num">
                          Teto anual de {money(limite.valor)}:
                        </strong>{" "}
                        limite de faturamento para o ano
                        {limite.proporcional
                          ? ` (${limite.meses} meses ativos)`
                          : ""}
                        . Simule antes de aceitar um contrato grande.
                      </li>
                      <li className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5">
                        <strong className="text-ink">
                          DAS em atraso ou acumulado?
                        </strong>{" "}
                        Você pode emitir as guias atualizadas com juros direto
                        no PGMEI ou parcelar débitos no portal do Simples
                        Nacional.
                      </li>
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={baixarCalendario}
                      className="btn btn-primary auth-neu-btn btn-sm min-h-[40px]"
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                      <span>Baixar lembretes (.ics)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        selecionarAba("simulador", {
                          focusPanel: true,
                          scrollTop: true,
                        })
                      }
                      className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                    >
                      <Gauge
                        className="w-3.5 h-3.5 text-accent"
                        aria-hidden="true"
                      />
                      <span>Simular meu limite</span>
                    </button>
                    <a
                      href={cfg.links.parcelamento}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                    >
                      <span>Regularização oficial</span>
                      <ExternalLink
                        className="w-3.5 h-3.5"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </section>
              </div>

              {/* Dúvidas rápidas (FAQ expansível) */}
              <section className="card auth-neu-card p-5 sm:p-6 space-y-3">
                <div>
                  <h2 className="text-card font-semibold text-ink">
                    Dúvidas rápidas sobre o DAS
                  </h2>
                  <p className="text-aux text-ink3">
                    Respostas curtas para as situações mais comuns do dia a dia.
                  </p>
                </div>

                <div className="divide-y divide-line">
                  {FAQ_MEI.map((item) => {
                    const aberto = faqAberto === item.id;
                    return (
                      <div key={item.id} className="py-1">
                        <button
                          type="button"
                          aria-expanded={aberto}
                          aria-controls={`faq-das-${item.id}`}
                          onClick={() => setFaqAberto(aberto ? null : item.id)}
                          className="w-full min-h-[44px] py-2 flex items-center justify-between gap-3 text-left text-body font-medium text-ink hover:text-accent transition-colors"
                        >
                          <span>{item.pergunta}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-ink3 shrink-0 transition-transform duration-200 ${
                              aberto ? "rotate-180 text-accent" : ""
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {aberto && (
                            <motion.div
                              id={`faq-das-${item.id}`}
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { opacity: 0, height: 0 }
                              }
                              animate={{ opacity: 1, height: "auto" }}
                              exit={
                                prefersReducedMotion
                                  ? undefined
                                  : { opacity: 0, height: 0 }
                              }
                              transition={{
                                duration: prefersReducedMotion ? 0 : dur.fast,
                                ease,
                              }}
                              className="overflow-hidden"
                            >
                              <p className="pb-3 text-body text-ink2 leading-relaxed">
                                {item.resposta}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <FixedOrientationBlock />

      {/* Janela "Já paguei" */}
      <Modal
        open={!!modalGuia}
        onClose={() => setModalGuia(null)}
        title={
          modalGuia
            ? `Marcar DAS de ${fmtCompetencia(modalGuia.key)} como pago`
            : "Marcar como pago"
        }
        subtitle="Guarde a data e, se quiser, o comprovante de pagamento."
      >
        <form onSubmit={confirmarPagamento} className="space-y-4">
          {modalGuia && (
            <div className="rounded-ctl bg-sunken/50 border border-line/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-aux num">
              <span className="text-ink2">{fmtCompetencia(modalGuia.key)}</span>
              <strong className="text-ink font-semibold">
                Valor previsto: {money(modalGuia.valor)}
              </strong>
            </div>
          )}

          <Field
            label="Data do pagamento"
            htmlFor="das-dt-pg"
            error={erroModal}
          >
            <input
              id="das-dt-pg"
              type="date"
              required
              value={dataPagamento}
              onChange={(e) => {
                setDataPagamento(e.target.value);
                setErroModal("");
              }}
              className="input num min-h-[44px]"
            />
          </Field>

          <Field
            label="Comprovante"
            htmlFor="das-arq"
            optional
            help={`Máximo ${cfg.tamanhoMaxComprovanteMB} MB · guardado apenas neste navegador.`}
          >
            <div className="flex items-center gap-2">
              <label
                htmlFor="das-arq"
                className="btn btn-secondary auth-neu-btn flex-1 min-w-0 justify-start cursor-pointer text-ink2 font-normal min-h-[44px]"
              >
                <Paperclip
                  className="w-4 h-4 text-ink3 shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {arquivo
                    ? `${arquivo.name} (${formatarTamanhoArquivo(arquivo.size)})`
                    : "Escolher arquivo (PDF ou imagem)"}
                </span>
                <input
                  id="das-arq"
                  type="file"
                  accept=".pdf,image/*"
                  onChange={selecionarArquivoModal}
                  className="sr-only"
                />
              </label>

              {arquivo && (
                <button
                  type="button"
                  onClick={() => {
                    setArquivo(null);
                    setErroModal("");
                  }}
                  aria-label="Remover comprovante selecionado"
                  className="btn btn-secondary auth-neu-btn px-0 min-w-[44px] min-h-[44px] text-ink3 hover:text-risk shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </Field>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalGuia(null)}
              className="btn btn-secondary auth-neu-btn min-h-[44px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary auth-neu-btn min-h-[44px]"
            >
              Confirmar pagamento
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
