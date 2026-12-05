import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Briefcase,
  Calculator,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Circle,
  FileCheck2,
  FileText,
  HeartPulse,
  Lightbulb,
  Plus,
  RotateCcw,
  TrendingUp,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { ScreenStatus, StatusChip } from "@/components/ui";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { MiniInOutBars } from "@/components/Charts";
import { FixedOrientationBlock } from "@/components/FixedOrientationBlock";
import { useStore } from "@/data/store";
import { useUI } from "@/components/UIContext";
import {
  DAS_STATUS,
  ZONAS,
  composicaoDAS,
  resultadoMes,
  ultimosMeses,
} from "@/data/calc";
import { fiscalConfig } from "@/data/publicConfig";
import { STATUS_SERVICO } from "@/data/calc";
import { money, pct, plural } from "@/lib/format";
import {
  MESES,
  MESES_CURTOS,
  fmtDayMonth,
  fmtLong,
  fromISO,
  relativeDays,
  saudacao,
} from "@/lib/dates";
import { dur, ease } from "@/lib/motion";

const TERMOMETRO_TABS = ["acumulado", "projecao"];
const OPERACAO_TABS = ["servicos", "precos"];

export function InicioPage() {
  const { data, derived, sessao, dispensarPasso, restaurarPasso } = useStore();
  const { abrirRegistrar, setServicoModal, baixarCalendario } = useUI();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();

  const [modoTermometro, setModoTermometro] = useState("acumulado"); // acumulado | projecao
  const [mesInspecionado, setMesInspecionado] = useState(null);
  const [abaOperacao, setAbaOperacao] = useState("servicos"); // servicos | precos
  const [ultimoDispensado, setUltimoDispensado] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const reg = params.get("registrar");
    if (reg === "receita" || reg === "despesa") {
      abrirRegistrar(reg);
      navigate("/", { replace: true });
    }
  }, [location.search, abrirRegistrar, navigate]);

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

  const executarAcaoPasso = useCallback(
    (acao) => {
      if (acao.acaoId === "baixar-calendario") {
        baixarCalendario();
      } else if (acao.to?.includes("registrar=despesa")) {
        abrirRegistrar("despesa");
      } else if (acao.to) {
        navigate(acao.to);
      }
    },
    [baixarCalendario, abrirRegistrar, navigate],
  );

  const handleDispensarPasso = useCallback(
    (passo) => {
      dispensarPasso(passo.id);
      setUltimoDispensado({ id: passo.id, texto: passo.texto });
    },
    [dispensarPasso],
  );

  const handleDesfazerDispensa = useCallback(() => {
    if (!ultimoDispensado) return;
    restaurarPasso(ultimoDispensado.id);
    setUltimoDispensado(null);
  }, [ultimoDispensado, restaurarPasso]);

  const handleSelecionarMesResultado = useCallback(
    (m) => {
      if (!m?.key) return;
      navigate(`/financeiro?aba=resumo&mes=${m.key}`);
    },
    [navigate],
  );

  const hojeVal = derived?.hoje;
  const receitasList = data?.receitas;
  const despesasList = data?.despesas;

  const serieMeses = useMemo(() => {
    if (!hojeVal || !receitasList || !despesasList) return [];
    return ultimosMeses(6, hojeVal).map((m) => ({
      ...m,
      ...resultadoMes(receitasList, despesasList, m.key),
    }));
  }, [hojeVal, receitasList, despesasList]);

  const aReceberList = derived?.aReceber;
  const { clientesAReceberCount, valorAReceber } = useMemo(() => {
    if (!aReceberList) return { clientesAReceberCount: 0, valorAReceber: 0 };
    const count =
      new Set(aReceberList.map((r) => r.clienteId).filter(Boolean)).size ||
      aReceberList.length;
    const total = aReceberList.reduce((a, r) => a + (Number(r.valor) || 0), 0);
    return { clientesAReceberCount: count, valorAReceber: total };
  }, [aReceberList]);

  const checklistArr = derived?.checklist;
  const { checklistFeitos, checklistTotal, checklistPct, proximoItemSaude } =
    useMemo(() => {
      const list = checklistArr || [];
      const total = list.length;
      const feitos = list.filter((i) => i.feito).length;
      return {
        checklistFeitos: feitos,
        checklistTotal: total,
        checklistPct: total > 0 ? Math.round((feitos / total) * 100) : 0,
        proximoItemSaude: list.find((item) => !item.feito) || null,
      };
    }, [checklistArr]);

  const servicosAtivosArr = derived?.servicosAtivos;
  const orcamentosPendentes = useMemo(() => {
    if (!servicosAtivosArr) return 0;
    return servicosAtivosArr.filter(
      (s) => s.situacao === "orcamento" || s.situacao === "aguardando",
    ).length;
  }, [servicosAtivosArr]);

  const limiteValor = derived?.limite?.valor;
  const projecaoSerie = derived?.projecao?.serie;
  const projecaoMaxM = useMemo(() => {
    if (!limiteValor || !projecaoSerie) return 1;
    return Math.max(limiteValor / 12, ...projecaoSerie, 1);
  }, [limiteValor, projecaoSerie]);

  // Nunca exibir tela em branco durante carregamento ou ausência de estado derivado
  if (!data || !derived) {
    return <ScreenStatus loading />;
  }

  const precosSalvos = data.precosSalvos || [];
  const jaSalvouPreco = Boolean(
    data.preferencias?.jaSalvouPrecoCerto ||
      precosSalvos.some((p) => !p?.isExemplo),
  );

  const {
    hoje,
    ano,
    limite,
    acumulado,
    usado,
    zona,
    projecao,
    mes,
    servicosConcluidosMes,
    servicosAtivos,
    guia,
    proximosPassos,
    clienteById,
    orientacoes = [],
    dec,
    decEnviada,
  } = derived;

  const dataHoje = fromISO(hoje);
  const nome = data.company?.nome || "Empreendedor";
  const nomeFantasia = data.company?.nomeFantasia || "Meu MEI";
  const zonaInfo = ZONAS[zona];

  const pctAtencao = Math.round(fiscalConfig.zonas.atencao * 100);
  const limiteAtencao = limite.valor * fiscalConfig.zonas.atencao;

  const mesAnterior =
    serieMeses.length >= 2 ? serieMeses[serieMeses.length - 2].resultado : 0;
  const variacaoResultado = mes.resultado - mesAnterior;

  const restanteLimite = Math.max(0, limite.valor - acumulado);
  const livrePct = Math.max(0, 1 - usado);
  const barraPct = Math.min(100, Math.round(usado * 100));

  const dasInfo = composicaoDAS(data.company?.atividade);
  const dasValor = guia?.valor || dasInfo.total;

  const mesSelecionadoIdx =
    mesInspecionado !== null ? mesInspecionado : dataHoje.getMonth();
  const valorMesSelecionado = projecao.serie[mesSelecionadoIdx] || 0;
  const mesSelecionadoProjetado = mesSelecionadoIdx > dataHoje.getMonth();

  return (
    <div className="space-y-6">
      {/* =====================================================================
          CABEÇALHO DE COMANDO (saudação contextual + ações rápidas táteis)
         ===================================================================== */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-aux text-ink3">
            <span className="font-medium text-ink2">{nomeFantasia}</span>
            <span aria-hidden="true">·</span>
            <span className="num">{fmtLong(dataHoje)}</span>
          </div>
          <h1 className="text-page font-semibold text-ink tracking-tight break-words">
            {saudacao()}, {nome}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => abrirRegistrar("receita")}
            className="btn btn-primary auth-neu-btn group"
          >
            <Plus
              className="w-4 h-4 transition-transform duration-200 ease-out group-hover:rotate-90"
              aria-hidden="true"
            />
            <span>Registrar venda</span>
          </button>
          <button
            type="button"
            onClick={() => abrirRegistrar("despesa")}
            className="btn btn-secondary auth-neu-btn group"
          >
            <Wallet
              className="w-4 h-4 text-ink2 transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-110"
              aria-hidden="true"
            />
            <span>Despesa</span>
          </button>
          <Link
            to="/notas?novo=1"
            className="btn btn-secondary auth-neu-btn group"
          >
            <FileText
              className="w-4 h-4 text-accent transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:scale-105"
              aria-hidden="true"
            />
            <span>Novo recibo</span>
          </Link>
        </div>
      </header>

      {/* =====================================================================
          FAIXA 1: TERMÔMETRO DO TETO ANUAL (7 col, protagonista) | PULSO DO MÊS (5 col)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Termômetro do Teto Anual */}
        <section className="xl:col-span-7 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="icon-tile w-10 h-10 shrink-0">
                <TrendingUp className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-card font-semibold text-ink">
                    Termômetro do teto anual
                  </h2>
                  <StatusChip tone={zonaInfo.tone}>{zonaInfo.label}</StatusChip>
                </div>
                <p className="text-aux text-ink3 num mt-0.5">
                  Limite em {ano}: {money(limite.valor)}
                  {limite.proporcional
                    ? ` (proporcional a ${limite.meses} meses)`
                    : ""}
                </p>
              </div>
            </div>

            {/* Seletor segmentado tátil */}
            <div
              className="grid grid-cols-2 p-1 rounded-ctl bg-sunken auth-neu-inset w-full sm:w-auto shrink-0"
              role="tablist"
              aria-label="Modo de visualização do teto anual"
            >
              <button
                id="tab-termometro-acumulado"
                type="button"
                role="tab"
                aria-selected={modoTermometro === "acumulado"}
                aria-controls="painel-termometro"
                tabIndex={modoTermometro === "acumulado" ? 0 : -1}
                onClick={() => setModoTermometro("acumulado")}
                onKeyDown={(e) =>
                  handleTabKeyDown(
                    e,
                    TERMOMETRO_TABS,
                    modoTermometro,
                    setModoTermometro,
                    "tab-termometro",
                  )
                }
                className={`relative min-h-[36px] px-2.5 sm:px-3 py-1 rounded-ctl text-aux font-medium whitespace-nowrap transition-colors duration-150 ${
                  modoTermometro === "acumulado"
                    ? "text-ink font-semibold"
                    : "text-ink2 hover:text-ink"
                }`}
              >
                {modoTermometro === "acumulado" && (
                  <motion.span
                    layoutId="termometro-tab-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">Acumulado</span>
              </button>
              <button
                id="tab-termometro-projecao"
                type="button"
                role="tab"
                aria-selected={modoTermometro === "projecao"}
                aria-controls="painel-termometro"
                tabIndex={modoTermometro === "projecao" ? 0 : -1}
                onClick={() => setModoTermometro("projecao")}
                onKeyDown={(e) =>
                  handleTabKeyDown(
                    e,
                    TERMOMETRO_TABS,
                    modoTermometro,
                    setModoTermometro,
                    "tab-termometro",
                  )
                }
                className={`relative min-h-[36px] px-2.5 sm:px-3 py-1 rounded-ctl text-aux font-medium whitespace-nowrap transition-colors duration-150 ${
                  modoTermometro === "projecao"
                    ? "text-ink font-semibold"
                    : "text-ink2 hover:text-ink"
                }`}
              >
                {modoTermometro === "projecao" && (
                  <motion.span
                    layoutId="termometro-tab-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">Projeção</span>
              </button>
            </div>
          </div>

          <div
            id="painel-termometro"
            role="tabpanel"
            aria-labelledby={`tab-termometro-${modoTermometro}`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {modoTermometro === "acumulado" ? (
                <motion.div
                  key="termometro-acumulado"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                  }
                  transition={{ duration: dur.fast, ease }}
                  className="space-y-3.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="text-stat font-semibold text-ink num">
                        <AnimatedNumber value={acumulado} format={money} />
                      </span>
                      <span className="text-aux text-ink3 num">
                        acumulado ({pct(usado)})
                      </span>
                    </div>
                    <p className="text-aux text-ink2 num">
                      Restam {money(restanteLimite)}{" "}
                      <strong
                        className={
                          zona === "segura"
                            ? "text-pos"
                            : zona === "atencao"
                              ? "text-warn"
                              : "text-risk"
                        }
                      >
                        ({pct(livrePct)} livre)
                      </strong>
                    </p>
                  </div>

                  {/* Trilha limpa do termômetro */}
                  <div
                    role="progressbar"
                    aria-label="Faturamento acumulado em relação ao limite anual do MEI"
                    aria-valuenow={barraPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="relative h-3.5 w-full rounded-full bg-sunken overflow-hidden"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-0.5 bg-surface/90 z-10"
                      style={{ left: `${pctAtencao}%` }}
                      title={`${pctAtencao}% do limite (faixa de atenção)`}
                    />
                    <motion.div
                      initial={prefersReducedMotion ? false : { scaleX: 0 }}
                      animate={{ scaleX: barraPct / 100 }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.55,
                        ease,
                      }}
                      style={{ transformOrigin: "left" }}
                      className={`h-full w-full rounded-full ${
                        zona === "segura"
                          ? "bg-pos"
                          : zona === "atencao"
                            ? "bg-warn"
                            : "bg-risk"
                      }`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-aux text-ink2 num">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-pos" />
                      Segura (0 a {money(limiteAtencao)})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-warn" />
                      Atenção ({pctAtencao}%–100%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-risk" />
                      Teto ({money(limite.valor)})
                    </span>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="termometro-projecao"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                  }
                  transition={{ duration: dur.fast, ease }}
                  className="space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-aux num">
                    <span className="text-ink2">
                      {MESES[mesSelecionadoIdx]}:{" "}
                      <strong className="text-ink font-semibold">
                        {money(valorMesSelecionado)}
                      </strong>{" "}
                      <span className="text-ink3">
                        ({mesSelecionadoProjetado ? "projeção" : "realizado"})
                      </span>
                    </span>
                    <span className="text-ink3">
                      Toque em um mês para inspecionar
                    </span>
                  </div>

                  <div className="rounded-ctl bg-sunken/45 border border-line/70 px-2 py-3 overflow-x-auto scroll-thin">
                    <div className="grid grid-cols-12 gap-1 min-w-[290px] items-end h-24">
                      {projecao.serie.map((val, i) => {
                        const h = Math.max(
                          6,
                          Math.round((val / projecaoMaxM) * 72),
                        );
                        const projetado = i > dataHoje.getMonth();
                        const selecionado = mesSelecionadoIdx === i;
                        return (
                          <button
                            key={MESES_CURTOS[i]}
                            type="button"
                            onMouseEnter={() => setMesInspecionado(i)}
                            onFocus={() => setMesInspecionado(i)}
                            onClick={() => setMesInspecionado(i)}
                            className="flex flex-col items-center gap-1 group rounded-ctl py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                            aria-label={`${MESES[i]}: ${money(val)}${projetado ? " (projeção)" : ""}`}
                          >
                            <div className="w-full h-20 flex items-end justify-center">
                              <motion.div
                                initial={
                                  prefersReducedMotion ? false : { scaleY: 0 }
                                }
                                animate={{ scaleY: 1 }}
                                transition={{
                                  duration: prefersReducedMotion ? 0 : 0.28,
                                  ease,
                                }}
                                style={{ height: h, transformOrigin: "bottom" }}
                                className={`w-full max-w-[18px] rounded-t-[4px] transition-opacity ${
                                  selecionado
                                    ? "opacity-100 ring-2 ring-accent/60"
                                    : "opacity-80 group-hover:opacity-100"
                                } ${
                                  projetado
                                    ? "bg-accent/45 border border-dashed border-accent"
                                    : "bg-pos"
                                }`}
                              />
                            </div>
                            <span
                              className={`text-[10px] sm:text-[11px] num ${
                                selecionado
                                  ? "text-accent font-semibold"
                                  : "text-ink3"
                              }`}
                            >
                              {MESES_CURTOS[i]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Faixa de insight na base do termômetro */}
          <div className="rounded-ctl bg-sunken/50 border border-line/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Lightbulb
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  projecao.mesEstouro === null ? "text-pos" : "text-warn"
                }`}
                aria-hidden="true"
              />
              <p className="text-aux sm:text-body text-ink2 leading-snug">
                Média de{" "}
                <strong className="text-ink font-semibold num">
                  {money(projecao.media)}/mês
                </strong>{" "}
                · Projeção anual de{" "}
                <strong className="text-ink font-semibold num">
                  {money(projecao.total)}
                </strong>
                .{" "}
                {projecao.mesEstouro === null
                  ? "Ritmo dentro do limite."
                  : `Pode atingir o teto em ${MESES[projecao.mesEstouro]} — simule cenários antes de decidir.`}
              </p>
            </div>
            <Link
              to="/simulador"
              className="btn btn-secondary auth-neu-btn btn-sm self-start sm:self-auto shrink-0 group"
            >
              <span>Simular vendas</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-200 ease-out group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </section>

        {/* Pulso do Mês (hierarquia secundária abaixo do Termômetro) */}
        <section className="xl:col-span-5 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="inline-flex items-center gap-2 text-card font-semibold text-ink truncate">
              <Wallet
                className="w-4 h-4 text-accent shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                Resultado de {MESES[dataHoje.getMonth()]}
              </span>
            </span>
            <Link
              to="/financeiro?aba=resumo"
              className="text-aux text-accent hover:text-accent-hover inline-flex items-center gap-0.5 shrink-0 font-medium"
            >
              <span>Ver caixa</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex items-baseline flex-wrap gap-2.5">
            <p className="text-[22px] leading-[28px] font-semibold text-ink num">
              <AnimatedNumber value={mes.resultado} format={money} />
            </p>
            <StatusChip
              tone={variacaoResultado >= 0 ? "pos" : "neutral"}
              className="num"
            >
              {variacaoResultado >= 0 ? "+" : ""}
              {money(variacaoResultado)} vs. mês ant.
            </StatusChip>
          </div>

          {/* 3 números essenciais (Signal Triad: despesas normais em tom neutro) */}
          <dl className="rounded-ctl bg-sunken/50 border border-line/70 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-2 num">
            <div className="min-w-0 flex sm:block items-baseline justify-between gap-2">
              <dt className="text-[11px] text-ink3">Entradas</dt>
              <dd className="text-body font-semibold text-pos sm:mt-0.5">
                {money(mes.entradas)}
              </dd>
            </div>
            <div className="min-w-0 border-t sm:border-t-0 sm:border-l border-line/70 pt-2 sm:pt-0 sm:pl-2 flex sm:block items-baseline justify-between gap-2">
              <dt className="text-[11px] text-ink3">Saídas</dt>
              <dd className="text-body font-semibold text-ink2 sm:mt-0.5">
                {money(mes.saidas)}
              </dd>
            </div>
            <div className="min-w-0 border-t sm:border-t-0 sm:border-l border-line/70 pt-2 sm:pt-0 sm:pl-2 flex sm:block items-baseline justify-between gap-2">
              <dt className="text-[11px] text-ink3">
                A receber ({clientesAReceberCount})
              </dt>
              <dd className="text-body font-semibold text-ink sm:mt-0.5">
                {money(valorAReceber)}
              </dd>
            </div>
          </dl>

          <div className="rounded-ctl bg-sunken/35 border border-line/60 px-3 py-2.5">
            <MiniInOutBars
              series={serieMeses}
              onSelectMonth={handleSelecionarMesResultado}
            />
          </div>
        </section>
      </div>

      {/* =====================================================================
          FAIXA 2: RADAR FISCAL & PRÓXIMOS PASSOS (7 col) | SERVIÇOS & PREÇO CERTO (5 col)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Radar Fiscal & Próximos Passos */}
        <section className="xl:col-span-7 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="space-y-0.5">
            <h2 className="text-card font-semibold text-ink">
              Obrigações e próximos passos
            </h2>
            <p className="text-aux text-ink3">
              Acompanhe a guia mensal (DAS), a Declaração Anual e sugestões práticas
            </p>
          </div>

          {/* 2 blocos fiscais imediatos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-ctl bg-sunken/45 border border-line/70 p-3.5 flex flex-col justify-between gap-3 min-w-0">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CalendarCheck2
                      className="w-4 h-4 text-accent shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-body font-semibold text-ink truncate">
                      Guia DAS do mês
                    </span>
                  </div>
                  {guia && (
                    <StatusChip
                      tone={DAS_STATUS[guia.status]?.tone || "warn"}
                      className="shrink-0 num"
                    >
                      {guia.status === "paga"
                        ? "Pago"
                        : guia.status === "atrasada"
                          ? "Atrasada"
                          : `Dia ${fromISO(guia.vencimento).getDate()}`}
                    </StatusChip>
                  )}
                </div>

                <div className="flex items-baseline justify-between gap-2 num">
                  <span className="text-[20px] leading-[26px] font-semibold text-ink">
                    {money(dasValor)}
                  </span>
                  <span className="text-aux text-ink3">
                    Ativ.: {dasInfo.sigla}
                  </span>
                </div>

                {guia?.status === "atrasada" && (
                  <p className="text-[11px] text-ink2 leading-snug">
                    Você pode gerar a 2ª via atualizada direto no portal oficial
                    (PGMEI), sem bloqueios por aqui.
                  </p>
                )}
              </div>

              <Link
                to="/das?aba=guia"
                className="btn btn-secondary auth-neu-btn btn-sm w-full justify-between group"
              >
                <span>Abrir passo a passo</span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-200 ease-out group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div className="rounded-ctl bg-sunken/45 border border-line/70 p-3.5 flex flex-col justify-between gap-3 min-w-0">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCheck2
                      className="w-4 h-4 text-accent shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-body font-semibold text-ink truncate">
                      Declaração (DASN)
                    </span>
                  </div>
                  <StatusChip
                    tone={
                      decEnviada
                        ? "pos"
                        : dec?.periodoAberto
                          ? "warn"
                          : "neutral"
                    }
                    className="shrink-0 num"
                  >
                    {decEnviada
                      ? "Entregue"
                      : dec?.periodoAberto
                        ? `Até ${fmtDayMonth(dec.prazo)}`
                        : `Ano ${dec?.ano || ano - 1}`}
                  </StatusChip>
                </div>

                <div className="flex items-baseline justify-between gap-2 num">
                  <span className="text-[20px] leading-[26px] font-semibold text-ink">
                    {money(acumulado)}
                  </span>
                  <span className="text-aux text-ink3">Acumulado {ano}</span>
                </div>
              </div>

              <Link
                to="/declaracao"
                className="btn btn-secondary auth-neu-btn btn-sm w-full justify-between group"
              >
                <span>Conferir resumo anual</span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-200 ease-out group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Próximos passos acionáveis com opção de Desfazer */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="label-caps text-ink3">Sugestões para agora</p>
              {ultimoDispensado && (
                <button
                  type="button"
                  onClick={handleDesfazerDispensa}
                  className="inline-flex items-center gap-1.5 text-aux font-medium text-accent hover:text-accent-hover min-h-[32px] px-2 rounded-ctl group transition-colors"
                >
                  <RotateCcw
                    className="w-3.5 h-3.5 transition-transform duration-200 ease-out group-hover:-rotate-90"
                    aria-hidden="true"
                  />
                  <span>Desfazer dispensa</span>
                </button>
              )}
            </div>

            {proximosPassos.length === 0 ? (
              <div className="rounded-ctl bg-pos-soft/75 border border-pos/25 px-4 py-3 flex items-center gap-2.5 text-body text-ink">
                <CheckCircle2
                  className="w-4 h-4 text-pos shrink-0"
                  aria-hidden="true"
                />
                <span>Tudo em dia por agora. Bom trabalho!</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <AnimatePresence mode="popLayout" initial={false}>
                  {proximosPassos.map((p) => {
                    const Icon =
                      p.icone === "das"
                        ? CalendarCheck2
                        : p.icone === "nota"
                          ? FileText
                          : p.icone === "extrato"
                            ? Upload
                            : p.icone === "calendario"
                              ? Calendar
                              : Wallet;
                    return (
                      <motion.div
                        key={p.id}
                        layout={!prefersReducedMotion}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, scale: 0.96, y: 6 }
                        }
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { opacity: 0, scale: 0.94, y: -4 }
                        }
                        transition={{ duration: dur.fast, ease }}
                        className="min-w-0 rounded-ctl bg-sunken/45 border border-line/70 p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-1 min-w-0">
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            <div className="icon-tile w-7 h-7 shrink-0 mt-0.5">
                              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-aux font-semibold text-ink leading-snug break-words">
                                {p.texto}
                              </p>
                              <p className="text-[11px] text-ink3 mt-0.5 break-words">
                                {p.apoio}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDispensarPasso(p)}
                            aria-label={`Dispensar sugestão: ${p.texto}`}
                            title="Dispensar"
                            className="text-ink3 hover:text-ink hover:bg-sunken/70 active:scale-90 transition-all min-w-[40px] min-h-[40px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-ctl shrink-0"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => executarAcaoPasso(p.acao)}
                          className="btn btn-secondary auth-neu-btn btn-sm w-full truncate"
                        >
                          <span className="truncate">{p.acao.label}</span>
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </section>

        {/* Painel Operacional com Alternância: Serviços & Orçamentos | Preço Certo */}
        <section className="xl:col-span-5 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              className="grid grid-cols-2 p-1 rounded-ctl bg-sunken auth-neu-inset w-full sm:w-auto"
              role="tablist"
              aria-label="Alternar entre Serviços e Preço Certo"
            >
              <button
                id="tab-operacao-servicos"
                type="button"
                role="tab"
                aria-selected={abaOperacao === "servicos"}
                aria-controls="painel-operacao-ativa"
                tabIndex={abaOperacao === "servicos" ? 0 : -1}
                onClick={() => setAbaOperacao("servicos")}
                onKeyDown={(e) =>
                  handleTabKeyDown(
                    e,
                    OPERACAO_TABS,
                    abaOperacao,
                    setAbaOperacao,
                    "tab-operacao",
                  )
                }
                className={`relative min-h-[36px] px-2 sm:px-3 py-1 rounded-ctl text-aux font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors duration-150 ${
                  abaOperacao === "servicos"
                    ? "text-ink font-semibold"
                    : "text-ink2 hover:text-ink"
                }`}
              >
                {abaOperacao === "servicos" && (
                  <motion.span
                    layoutId="operacao-tab-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <Briefcase
                  className="relative z-10 w-3.5 h-3.5 text-accent shrink-0"
                  aria-hidden="true"
                />
                <span className="relative z-10 num">
                  Serviços ({servicosAtivos.length})
                </span>
              </button>
              <button
                id="tab-operacao-precos"
                type="button"
                role="tab"
                aria-selected={abaOperacao === "precos"}
                aria-controls="painel-operacao-ativa"
                tabIndex={abaOperacao === "precos" ? 0 : -1}
                onClick={() => setAbaOperacao("precos")}
                onKeyDown={(e) =>
                  handleTabKeyDown(
                    e,
                    OPERACAO_TABS,
                    abaOperacao,
                    setAbaOperacao,
                    "tab-operacao",
                  )
                }
                className={`relative min-h-[36px] px-2 sm:px-3 py-1 rounded-ctl text-aux font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors duration-150 ${
                  abaOperacao === "precos"
                    ? "text-ink font-semibold"
                    : "text-ink2 hover:text-ink"
                }`}
              >
                {abaOperacao === "precos" && (
                  <motion.span
                    layoutId="operacao-tab-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <Calculator
                  className="relative z-10 w-3.5 h-3.5 text-pos shrink-0"
                  aria-hidden="true"
                />
                <span className="relative z-10">Preço Certo</span>
              </button>
            </div>

            {abaOperacao === "servicos" ? (
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                {orcamentosPendentes > 0 && (
                  <StatusChip tone="warn" className="num">
                    {plural(orcamentosPendentes, "orç. pend.", "orç. pend.")}
                  </StatusChip>
                )}
                <Link
                  to="/clientes?aba=servicos"
                  className="text-aux text-accent hover:text-accent-hover inline-flex items-center gap-0.5 font-medium num"
                >
                  <span>Ver quadro ({servicosConcluidosMes.length})</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <Link
                to="/preco-certo"
                className="text-aux text-accent hover:text-accent-hover inline-flex items-center gap-0.5 shrink-0 font-medium self-end sm:self-auto"
              >
                <span>Abrir calculadora</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          <div
            id="painel-operacao-ativa"
            role="tabpanel"
            aria-labelledby={`tab-operacao-${abaOperacao}`}
            className="flex-1 flex flex-col min-w-0"
          >
            <AnimatePresence mode="wait" initial={false}>
              {abaOperacao === "servicos" ? (
                <motion.div
                  key="op-servicos"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                  }
                  transition={{ duration: dur.fast, ease }}
                  className="flex-1 flex flex-col justify-between gap-4 min-w-0"
                >
                  <div className="space-y-2.5 flex-1 min-w-0">
                    {servicosAtivos.length === 0 ? (
                      <div className="rounded-ctl bg-sunken/45 border border-line/70 p-5 text-center text-aux text-ink3">
                        Nenhum serviço ou orçamento em aberto no momento.
                      </div>
                    ) : (
                      servicosAtivos.slice(0, 4).map((s) => {
                        const cli = clienteById[s.clienteId];
                        const st =
                          STATUS_SERVICO[s.situacao] || STATUS_SERVICO.andamento;
                        const dotCls =
                          st.tone === "pos"
                            ? "bg-pos"
                            : st.tone === "warn"
                              ? "bg-warn"
                              : "bg-accent";
                        return (
                          <div
                            key={s.id}
                            className="rounded-ctl bg-sunken/45 hover:bg-sunken/75 border border-line/70 transition-colors p-3 flex items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => setServicoModal(s)}
                              className="text-left flex items-start gap-2.5 min-w-0 flex-1"
                            >
                              <span
                                className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotCls}`}
                              />
                              <div className="min-w-0">
                                <p className="text-body font-semibold text-ink truncate">
                                  {s.titulo}
                                  {cli ? ` – ${cli.nome}` : ""}
                                </p>
                                <p className="text-aux text-ink3 num">
                                  {relativeDays(s.prazo, hoje)} · {money(s.valor)}
                                </p>
                              </div>
                            </button>

                            {s.situacao === "nota_pendente" ? (
                              <Link
                                to={`/notas?novo=1&servico=${s.id}`}
                                className="btn btn-secondary auth-neu-btn btn-sm shrink-0"
                              >
                                Novo recibo
                              </Link>
                            ) : (
                              <StatusChip tone={st.tone} className="shrink-0">
                                {st.label}
                              </StatusChip>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setServicoModal("novo")}
                    className="btn btn-dashed min-h-[40px] group active:scale-[0.99]"
                  >
                    <Plus
                      className="w-4 h-4 transition-transform duration-200 ease-out group-hover:rotate-90"
                      aria-hidden="true"
                    />
                    <span>Adicionar pedido ou orçamento</span>
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="op-precos"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                  }
                  transition={{ duration: dur.fast, ease }}
                  className="flex-1 flex flex-col justify-between gap-4 min-w-0"
                >
                  {jaSalvouPreco && precosSalvos.length > 0 ? (
                    <>
                      <div className="space-y-2.5 flex-1">
                        {precosSalvos.slice(0, 3).map((item) => (
                          <div
                            key={item.id}
                            className="rounded-ctl bg-sunken/45 border border-line/70 p-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-body font-semibold text-ink truncate">
                                {item.nome}
                              </p>
                              <p className="text-aux text-ink3 num">
                                Mínimo:{" "}
                                {money(item.resultados?.precoMinimo || 0)} ·
                                Lucro {item.lucro ?? 20}%
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-[11px] text-ink3 block leading-none">
                                Sugerido
                              </span>
                              <span className="text-body font-semibold text-pos num">
                                {money(
                                  item.resultados?.precoVitrine ||
                                    item.resultados?.precoSugerido ||
                                    0,
                                )}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          to="/preco-certo?aba=salvos"
                          className="btn btn-secondary auth-neu-btn flex-1 min-w-[140px]"
                        >
                          Ver salvos ({precosSalvos.length})
                        </Link>
                        <Link
                          to="/preco-certo?aba=calcular&novo=1"
                          className="btn btn-primary auth-neu-btn flex-1 min-w-[140px]"
                        >
                          Calcular outro
                        </Link>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between gap-4">
                      <div className="rounded-ctl bg-sunken/45 border border-line/70 p-4 space-y-2">
                        <p className="text-body font-semibold text-ink">
                          Descubra quanto cobrar sem ter prejuízo
                        </p>
                        <p className="text-aux text-ink2 leading-relaxed">
                          Em 4 passos rápidos você soma materiais, tempo de
                          produção, taxas e margem para definir o preço mínimo e
                          o sugerido.
                        </p>
                      </div>

                      <Link
                        to="/preco-certo"
                        className="btn btn-primary auth-neu-btn w-full group"
                      >
                        <Calculator
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-105"
                          aria-hidden="true"
                        />
                        <span>Calcular meu preço agora</span>
                      </Link>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>

      {/* =====================================================================
          FAIXA 3: SAÚDE DO MEI (enxuta: barra + próximo item pendente + link)
         ===================================================================== */}
      <section
        style={{
          contentVisibility: "auto",
          containIntrinsicSize: "auto 160px",
        }}
        className="card auth-neu-card p-5 sm:p-6 space-y-3.5 min-w-0"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="icon-tile w-9 h-9 shrink-0">
              <HeartPulse className="w-4 h-4 text-pos" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-card font-semibold text-ink">
                  Saúde do MEI — {MESES[dataHoje.getMonth()]}
                </h2>
                {checklistTotal > 0 && (
                  <StatusChip
                    tone={checklistFeitos === checklistTotal ? "pos" : "info"}
                    className="num"
                  >
                    {checklistFeitos}/{checklistTotal} em dia
                  </StatusChip>
                )}
              </div>
              <p className="text-aux text-ink3 mt-0.5">
                {orientacoes.length > 0
                  ? `${plural(orientacoes.length, "orientação ativa disponível", "orientações ativas disponíveis")} para fortalecer seu CNPJ`
                  : "Boas práticas mensais de organização do seu MEI"}
              </p>
            </div>
          </div>

          <Link
            to="/saude"
            className="btn btn-secondary auth-neu-btn btn-sm self-start sm:self-auto shrink-0 group"
          >
            <span>Abrir Saúde do MEI</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-200 ease-out group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div
          role="progressbar"
          aria-label="Progresso do checklist mensal da Saúde do MEI"
          aria-valuenow={checklistPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full rounded-full bg-sunken overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-pos transition-all duration-300"
            style={{ width: `${checklistPct}%` }}
          />
        </div>

        {checklistTotal > 0 && (
          <div className="flex items-center justify-between gap-2 text-aux text-ink2">
            {proximoItemSaude ? (
              <span className="inline-flex items-center gap-2 min-w-0">
                <Circle
                  className="w-3.5 h-3.5 text-ink3 shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  Próximo item do mês:{" "}
                  <strong className="text-ink font-medium">
                    {proximoItemSaude.label}
                  </strong>
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-pos font-medium">
                <CheckCircle2
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                />
                <span>Todos os itens de {MESES[dataHoje.getMonth()]} estão em dia.</span>
              </span>
            )}
          </div>
        )}
      </section>

      {/* =====================================================================
          FAIXA 4: ORIENTAÇÃO E CONTADORES
         ===================================================================== */}
      <FixedOrientationBlock />
    </div>
  );
}
