import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Plus,
  Upload,
  Search,
  Wallet,
  Paperclip,
  Edit3,
  Trash2,
  CheckCircle2,
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  ListOrdered,
  RotateCcw,
  X,
} from "lucide-react";
import { StatusChip, EmptyState, Banner, ScreenStatus } from "@/components/ui";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { YearlyBarsChart } from "@/components/Charts";
import { FixedOrientationBlock } from "@/components/FixedOrientationBlock";
import { useStore } from "@/data/store";
import { useUI } from "@/components/UIContext";
import { useToast } from "@/components/Toast";
import { repository } from "@/data/repository";
import { ultimosMeses, resultadoMes, somaValores } from "@/data/calc";
import { ORIGENS, fiscalConfig } from "@/data/fiscalConfig";
import { TransicaoMECard } from "@/features/transicaoME/TransicaoMECard";

const TransicaoMEModal = lazy(() =>
  import("@/features/transicaoME/TransicaoMEModal").then((m) => ({
    default: m.TransicaoMEModal,
  })),
);
import { money, normalize, pct, round2 } from "@/lib/format";
import { downloadBlob } from "@/lib/download";
import {
  fmtDate,
  fmtCompetencia,
  monthKeyOf,
  todayISO,
  yearOf,
} from "@/lib/dates";
import { dur, ease } from "@/lib/motion";

const ABAS_FINANCEIRO = ["extrato", "analise"];
const FILTROS_TIPO = [
  { id: "todos", label: "Todos" },
  { id: "entradas", label: "Entradas" },
  { id: "saidas", label: "Saídas" },
];

export function FinanceiroPage() {
  const { data, derived, salvarReceita, salvarDespesa, remove, buscarReceitas, buscarDespesas } = useStore();
  const { abrirRegistrar, setImportarExtratoAberto } = useUI();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [aba, setAba] = useState(() => {
    const a = new URLSearchParams(location.search).get("aba");
    return a === "resumo" || a === "analise" ? "analise" : "extrato";
  });
  const [filtroTipo, setFiltroTipo] = useState(() => {
    const a = new URLSearchParams(location.search).get("aba");
    if (a === "receitas") return "entradas";
    if (a === "despesas") return "saidas";
    return "todos";
  });
  const [busca, setBusca] = useState("");
  const [periodoSel, setPeriodoSel] = useState(() => {
    const m = new URLSearchParams(location.search).get("mes");
    if (m && /^\d{4}-\d{2}$/.test(m)) return m;
    return derived?.mk || monthKeyOf(todayISO());
  });
  const [ultimoRemovido, setUltimoRemovido] = useState(null);
  const [transicaoMEAberto, setTransicaoMEAberto] = useState(false);
  const [transicaoMEMontado, setTransicaoMEMontado] = useState(false);
  const [transicaoTourAba, setTransicaoTourAba] = useState(null);

  const abrirTransicaoME = useCallback(() => {
    setTransicaoMEMontado(true);
    setTransicaoMEAberto(true);
  }, []);

  const fecharTransicaoME = useCallback(() => {
    setTransicaoMEAberto(false);
    setTransicaoTourAba(null);
  }, []);

  useEffect(() => {
    const onTourControl = (event) => {
      const detail = event?.detail;
      if (!detail || detail.target !== "transicao-me") return;
      if (detail.action === "open-modal") {
        if (detail.aba === "simular" || detail.aba === "passos") {
          setTransicaoTourAba(detail.aba);
        }
        abrirTransicaoME();
      } else if (detail.action === "set-tab") {
        if (detail.aba === "simular" || detail.aba === "passos") {
          setTransicaoTourAba(detail.aba);
        }
      } else if (detail.action === "close-modal") {
        fecharTransicaoME();
      }
    };
    window.addEventListener("norteia:tour-control", onTourControl);
    return () => window.removeEventListener("norteia:tour-control", onTourControl);
  }, [abrirTransicaoME, fecharTransicaoME]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const a = params.get("aba");
    if (a === "resumo" || a === "analise") {
      setAba("analise");
    } else if (a === "receitas") {
      setAba("extrato");
      setFiltroTipo("entradas");
    } else if (a === "despesas") {
      setAba("extrato");
      setFiltroTipo("saidas");
    } else if (a === "extrato") {
      setAba("extrato");
    }

    const m = params.get("mes");
    if (m && /^\d{4}-\d{2}$/.test(m)) setPeriodoSel(m);

    const querImportar = params.get("importar") === "1";
    const querRegistrar = params.get("registrar");
    if (querImportar) setImportarExtratoAberto(true);
    if (querRegistrar) {
      abrirRegistrar(querRegistrar === "despesa" ? "despesa" : "receita");
    }
    if (querImportar || querRegistrar) {
      const next = new URLSearchParams(params);
      next.delete("importar");
      next.delete("registrar");
      const qs = next.toString();
      navigate(qs ? `/financeiro?${qs}` : "/financeiro", { replace: true });
    }
  }, [location.search, abrirRegistrar, setImportarExtratoAberto, navigate]);

  const hoje = derived?.hoje || todayISO();
  const ano = derived?.ano || yearOf(hoje);
  const mk = derived?.mk || monthKeyOf(hoje);
  const periodoAtivo = periodoSel || mk;
  const receitasRaw = data?.receitas;
  const despesasRaw = data?.despesas;

  const filtroInicialRef = useRef(true);
  useEffect(() => {
    if (filtroInicialRef.current) {
      filtroInicialRef.current = false;
      return;
    }
    const mesParam = /^\d{4}-\d{2}$/.test(periodoAtivo) ? periodoAtivo : undefined;
    const searchParam = busca.trim() || undefined;
    const timer = setTimeout(() => {
      Promise.all([
        buscarReceitas({ mes: mesParam, search: searchParam }),
        buscarDespesas({ mes: mesParam, search: searchParam }),
      ]).catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [periodoAtivo, busca, buscarReceitas, buscarDespesas]);

  const clienteById = useMemo(
    () => derived?.clienteById || {},
    [derived?.clienteById],
  );

  const mesesOpcoes = useMemo(() => ultimosMeses(12, hoje), [hoje]);

  const filtrarListaPorPeriodo = useCallback(
    (lista = []) =>
      lista.filter((item) => {
        if (periodoAtivo === "todos") return true;
        if (periodoAtivo === "ano")
          return String(item.data).startsWith(String(ano));
        return monthKeyOf(item.data) === periodoAtivo;
      }),
    [periodoAtivo, ano],
  );

  const receitasPeriodo = useMemo(
    () => (receitasRaw ? filtrarListaPorPeriodo(receitasRaw) : []),
    [receitasRaw, filtrarListaPorPeriodo],
  );
  const despesasPeriodo = useMemo(
    () => (despesasRaw ? filtrarListaPorPeriodo(despesasRaw) : []),
    [despesasRaw, filtrarListaPorPeriodo],
  );

  const resumoPeriodo = useMemo(() => {
    const entradas = somaValores(receitasPeriodo);
    const saidas = somaValores(despesasPeriodo);
    return {
      entradas,
      saidas,
      resultado: round2(entradas - saidas),
      entradasCount: receitasPeriodo.length,
      saidasCount: despesasPeriodo.length,
    };
  }, [receitasPeriodo, despesasPeriodo]);

  const despesasPorCategoria = useMemo(() => {
    const map = {};
    let total = 0;
    for (const d of despesasPeriodo) {
      const cat = d.categoria || "Outros";
      const val = Number(d.valor) || 0;
      map[cat] = (map[cat] || 0) + val;
      total += val;
    }
    return Object.entries(map)
      .map(([categoria, valor]) => ({
        categoria,
        valor: round2(valor),
        parte: total ? valor / total : 0,
      }))
      .sort((a, b) => b.valor - a.valor);
  }, [despesasPeriodo]);

  const serie12 = useMemo(() => {
    if (!receitasRaw || !despesasRaw) return [];
    return mesesOpcoes.map((m) => ({
      ...m,
      ...resultadoMes(receitasRaw, despesasRaw, m.key),
    }));
  }, [mesesOpcoes, receitasRaw, despesasRaw]);

  const labelOrigem = useCallback(
    (id) => ORIGENS.find((o) => o.id === id)?.label || "Não informada",
    [],
  );

  const lancamentosPeriodo = useMemo(() => {
    const entradas = receitasPeriodo.map((r) => ({
      ...r,
      _tipo: "entrada",
      _colecao: "receitas",
      _clienteOuCat: clienteById[r.clienteId]?.nome || "Venda / Serviço",
      _pagamentoLabel: `${r.formaPagamento || "PIX"} · ${labelOrigem(r.origem)}`,
      _situacaoOk: r.situacao === "recebida",
      _situacaoLabel: r.situacao === "recebida" ? "Recebida" : "A receber",
    }));
    const saidas = despesasPeriodo.map((d) => ({
      ...d,
      _tipo: "saida",
      _colecao: "despesas",
      _clienteOuCat: d.categoria || "Outros",
      _pagamentoLabel: labelOrigem(d.origem),
      _situacaoOk: d.situacao === "paga",
      _situacaoLabel: d.situacao === "paga" ? "Paga" : "A pagar",
    }));
    return [...entradas, ...saidas].sort((a, b) => {
      if (a.data !== b.data) return a.data < b.data ? 1 : -1;
      return String(b.id).localeCompare(String(a.id));
    });
  }, [receitasPeriodo, despesasPeriodo, clienteById, labelOrigem]);

  const lancamentosBuscados = useMemo(() => {
    const term = normalize(busca);
    if (!term) return lancamentosPeriodo;
    return lancamentosPeriodo.filter((item) =>
      normalize(
        `${item.descricao} ${item._clienteOuCat} ${item._pagamentoLabel} ${item._situacaoLabel}`,
      ).includes(term),
    );
  }, [lancamentosPeriodo, busca]);

  const { qtdTodos, qtdEntradas, qtdSaidas } = useMemo(() => {
    let ent = 0;
    let sai = 0;
    for (const item of lancamentosBuscados) {
      if (item._tipo === "entrada") ent += 1;
      else sai += 1;
    }
    return {
      qtdTodos: lancamentosBuscados.length,
      qtdEntradas: ent,
      qtdSaidas: sai,
    };
  }, [lancamentosBuscados]);

  const extratoFiltrado = useMemo(() => {
    if (filtroTipo === "entradas") {
      return lancamentosBuscados.filter((i) => i._tipo === "entrada");
    }
    if (filtroTipo === "saidas") {
      return lancamentosBuscados.filter((i) => i._tipo === "saida");
    }
    return lancamentosBuscados;
  }, [lancamentosBuscados, filtroTipo]);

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

  const selecionarAba = (novaAba) => {
    if (!ABAS_FINANCEIRO.includes(novaAba)) return;
    setAba(novaAba);
    const next = new URLSearchParams(location.search);
    if (novaAba === "analise") next.set("aba", "analise");
    else next.delete("aba");
    const qs = next.toString();
    navigate(qs ? `/financeiro?${qs}` : "/financeiro", { replace: true });
  };

  const abrirComprovante = async (id, nomeBase = "comprovante") => {
    const arq = await repository.obterArquivo(id);
    if (!arq?.blob) {
      toast("Comprovante não encontrado neste navegador.", "warn");
      return;
    }
    downloadBlob(
      arq.blob,
      arq.nome || nomeBase,
      arq.tipo || "application/octet-stream",
    );
  };

  const quitarLancamento = async (item) => {
    try {
      if (item._tipo === "entrada") {
        await salvarReceita({ ...item, situacao: "recebida" });
        toast("Receita marcada como recebida.");
      } else {
        await salvarDespesa({ ...item, situacao: "paga" });
        toast("Despesa marcada como paga.");
      }
    } catch (err) {
      toast(err?.message || "Não foi possível atualizar o lançamento.", "warn");
    }
  };

  const removerLancamento = async (item) => {
    const {
      _tipo,
      _colecao,
      _clienteOuCat,
      _pagamentoLabel,
      _situacaoOk,
      _situacaoLabel,
      ...limpo
    } = item;
    try {
      await remove(_colecao, item.id);
      setUltimoRemovido({ colecao: _colecao, item: limpo });
      toast(
        item._tipo === "entrada" ? "Receita removida." : "Despesa removida.",
        "info",
      );
    } catch (err) {
      toast(err?.message || "Não foi possível remover o lançamento.", "warn");
    }
  };

  const desfazerRemocao = async () => {
    if (!ultimoRemovido) return;
    const { id: _ignoredId, ...payloadSemId } = ultimoRemovido.item || {};
    try {
      if (ultimoRemovido.colecao === "receitas") {
        await salvarReceita(payloadSemId);
        toast("Receita restaurada.");
      } else {
        await salvarDespesa(payloadSemId);
        toast("Despesa restaurada.");
      }
      setUltimoRemovido(null);
    } catch (err) {
      toast(err?.message || "Não foi possível restaurar o lançamento.", "warn");
    }
  };

  const faturamentoAnual = derived?.acumulado ?? 0;
  const limiteAnual = derived?.limite?.valor ?? fiscalConfig.limiteAnual;
  const usoLimiteAnual = limiteAnual > 0 ? faturamentoAnual / limiteAnual : 0;
  const limiteStatusTone =
    usoLimiteAnual >= 1 ? "risk" : usoLimiteAnual >= 0.7 ? "warn" : "pos";
  const faltaParaLimite = round2(Math.max(0, limiteAnual - faturamentoAnual));
  const excedenteLimite = round2(Math.max(0, faturamentoAnual - limiteAnual));

  const rotuloPeriodo =
    periodoAtivo === "todos"
      ? "Todo o histórico"
      : periodoAtivo === "ano"
        ? `Todo o ano de ${ano}`
        : fmtCompetencia(periodoAtivo);

  const mesesSelectLista = [...mesesOpcoes].reverse();
  const temMesCustomForaDaLista =
    /^\d{4}-\d{2}$/.test(periodoAtivo) &&
    !mesesSelectLista.some((m) => m.key === periodoAtivo);

  return (
    <div className="space-y-8 md:space-y-6 pb-[calc(rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Topo compacto no mobile (Título + Período na mesma linha) e completo no desktop */}
      <div className="space-y-3 md:space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-3.5">
          <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 md:flex md:items-end md:justify-between md:gap-3 flex-1 min-w-0">
            <h1 className="text-page font-semibold text-ink col-start-1 row-start-1 md:hidden">
              Financeiro
            </h1>

            <div className="hidden md:block min-w-0">
              <h1 className="text-page font-semibold text-ink mt-0.5">
                Financeiro
              </h1>
              <p className="text-body text-ink2 mt-0.5">
                O que entrou, o que saiu e o que sobrou no período, sem termos
                contábeis.
              </p>
            </div>

            <div className="col-start-2 row-start-1 flex items-center gap-2 shrink-0">
              <label
                htmlFor="fin-mes"
                className="hidden md:inline text-aux text-ink3 whitespace-nowrap"
              >
                Período:
              </label>
              <select
                id="fin-mes"
                aria-label="Selecionar período financeiro"
                value={periodoAtivo}
                onChange={(e) => setPeriodoSel(e.target.value)}
                className="input rounded-full md:rounded-ctl w-auto max-w-[162px] sm:max-w-[200px] md:w-52 min-h-[38px] md:min-h-[44px] px-3.5 md:px-3 py-1.5 md:py-2 text-aux md:text-body font-medium num"
              >
                {temMesCustomForaDaLista && (
                  <option value={periodoAtivo}>
                    {fmtCompetencia(periodoAtivo)}
                  </option>
                )}
                {mesesSelectLista.map((m) => (
                  <option key={m.key} value={m.key}>
                    {fmtCompetencia(m.key)}
                  </option>
                ))}
                <option value="ano">Todo o ano de {ano}</option>
                <option value="todos">Todo o histórico</option>
              </select>
            </div>

            <p className="md:hidden col-span-2 row-start-2 text-aux text-ink2 leading-snug">
              O que entrou, saiu e sobrou no período.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
            <motion.button
              type="button"
              data-tour="fin-importar-extrato"
              whileHover={prefersReducedMotion ? undefined : { y: -1 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              onClick={() => setImportarExtratoAberto(true)}
              className="btn btn-secondary auth-neu-btn min-h-[44px] justify-center order-3 sm:order-1"
            >
              <Upload
                className="w-4 h-4 text-accent shrink-0"
                aria-hidden="true"
              />
              <span>Importar extrato</span>
            </motion.button>
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -1 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              onClick={() => abrirRegistrar("despesa")}
              className="btn btn-secondary auth-neu-btn min-h-[44px] justify-center order-2 sm:order-2"
            >
              <Plus className="w-4 h-4 text-ink2 shrink-0" aria-hidden="true" />
              <span>Despesa</span>
            </motion.button>
            <motion.button
              type="button"
              data-tour="fin-btn-nova-entrada"
              whileHover={prefersReducedMotion ? undefined : { y: -1 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              onClick={() => abrirRegistrar("receita")}
              className="btn btn-primary auth-neu-btn min-h-[44px] justify-center col-span-2 sm:col-span-1 order-1 sm:order-3"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Registrar venda</span>
            </motion.button>
          </div>
        </div>
      </div>

      {/* SEÇÃO 1 — RESUMO DO PERÍODO (Mobile: card unificado; Desktop: 3 cards lado a lado) */}
      <section aria-label="Resumo do período" data-tour="fin-resumo-caixa">
        <p className="md:hidden text-[11px] font-semibold uppercase tracking-wider text-ink3 mb-2.5">
          Resumo do período
        </p>

        {/* Card unificado no Mobile */}
        <div className="md:hidden card auth-neu-card overflow-hidden">
          <div className="p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="label-caps">O que sobrou (Resultado)</p>
              <StatusChip tone={resumoPeriodo.resultado >= 0 ? "pos" : "risk"}>
                {resumoPeriodo.resultado >= 0 ? "Positivo" : "Negativo"}
              </StatusChip>
            </div>
            <p
              className={`text-[26px] font-semibold leading-tight num ${
                resumoPeriodo.resultado >= 0 ? "text-ink" : "text-risk"
              }`}
            >
              <AnimatedNumber value={resumoPeriodo.resultado} format={money} />
            </p>
            <p className="text-aux text-ink3">Entradas menos saídas</p>
          </div>

          <div className="border-t border-line/70 grid grid-cols-2 divide-x divide-line/70">
            <div className="p-3.5 space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <p className="label-caps">Entradas</p>
                <span className="w-6 h-6 rounded-ctl bg-pos-soft text-pos inline-flex items-center justify-center shrink-0">
                  <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[18px] sm:text-[20px] font-semibold text-pos leading-tight truncate num">
                <AnimatedNumber value={resumoPeriodo.entradas} format={money} />
              </p>
              <p className="text-aux text-ink3 num">
                {resumoPeriodo.entradasCount}{" "}
                {resumoPeriodo.entradasCount === 1 ? "receita" : "receitas"}
              </p>
            </div>

            <div className="p-3.5 space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <p className="label-caps">Saídas</p>
                <span className="w-6 h-6 rounded-ctl bg-risk-soft text-risk inline-flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[18px] sm:text-[20px] font-semibold text-ink leading-tight truncate num">
                <AnimatedNumber value={resumoPeriodo.saidas} format={money} />
              </p>
              <p className="text-aux text-ink3 num">
                {resumoPeriodo.saidasCount}{" "}
                {resumoPeriodo.saidasCount === 1 ? "despesa" : "despesas"}
              </p>
            </div>
          </div>
        </div>

        {/* 3 cards lado a lado no Desktop (layout original preservado) */}
        <div className="hidden md:grid md:grid-cols-3 gap-4">
          <motion.section
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease }}
            className="card auth-neu-card p-5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <p className="label-caps">O que entrou</p>
              <span className="w-7 h-7 rounded-ctl bg-pos-soft text-pos inline-flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-stat font-semibold text-pos leading-tight truncate">
              <AnimatedNumber value={resumoPeriodo.entradas} format={money} />
            </p>
            <p className="text-aux text-ink3 num">
              {resumoPeriodo.entradasCount}{" "}
              {resumoPeriodo.entradasCount === 1 ? "receita" : "receitas"}
            </p>
          </motion.section>

          <motion.section
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease }}
            className="card auth-neu-card p-5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <p className="label-caps">O que saiu</p>
              <span className="w-7 h-7 rounded-ctl bg-risk-soft text-risk inline-flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-stat font-semibold text-ink leading-tight truncate">
              <AnimatedNumber value={resumoPeriodo.saidas} format={money} />
            </p>
            <p className="text-aux text-ink3 num">
              {resumoPeriodo.saidasCount}{" "}
              {resumoPeriodo.saidasCount === 1 ? "despesa" : "despesas"}
            </p>
          </motion.section>

          <motion.section
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease }}
            className="card auth-neu-card p-5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="label-caps">O que sobrou (Resultado)</p>
              <StatusChip tone={resumoPeriodo.resultado >= 0 ? "pos" : "risk"}>
                {resumoPeriodo.resultado >= 0 ? "Positivo" : "Negativo"}
              </StatusChip>
            </div>
            <p
              className={`text-stat font-semibold leading-tight ${
                resumoPeriodo.resultado >= 0 ? "text-ink" : "text-risk"
              }`}
            >
              <AnimatedNumber value={resumoPeriodo.resultado} format={money} />
            </p>
            <p className="text-aux text-ink3">Entradas menos saídas</p>
          </motion.section>
        </div>
      </section>

      {/* SEÇÃO 2 — SAÚDE DO MEI · ANO (Limite anual + Transição para ME) */}
      <section aria-label={`Saúde do MEI ${ano}`}>
        <p className="md:hidden text-[11px] font-semibold uppercase tracking-wider text-ink3 mb-2.5 num">
          Saúde do MEI · {ano}
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-4 items-stretch">
        <section
          data-tour="fin-termometro-anual"
          aria-label="Limite anual de faturamento do MEI"
          className="lg:col-span-5 card auth-neu-card p-4 md:p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="label-caps">Limite anual do MEI ({ano})</p>
              <p className="text-body font-semibold text-ink num mt-1">
                {money(faturamentoAnual)}{" "}
                <span className="font-normal text-ink3">
                  de {money(limiteAnual)}
                </span>
              </p>
            </div>
            <StatusChip
              tone={limiteStatusTone}
              className={
                limiteStatusTone === "warn"
                  ? "!text-amber-800 dark:!text-warn"
                  : ""
              }
            >
              <span className="num">{pct(usoLimiteAnual)}</span>
            </StatusChip>
          </div>

          <div className="space-y-1.5">
            <div
              role="progressbar"
              aria-valuenow={Math.min(100, Math.round(usoLimiteAnual * 100))}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Uso do limite anual do MEI: ${pct(usoLimiteAnual)}`}
              className="h-2 rounded-full bg-sunken overflow-hidden"
            >
              <motion.div
                initial={false}
                animate={{
                  scaleX: Math.min(1, Math.max(0.02, usoLimiteAnual)),
                }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.4,
                  ease,
                }}
                style={{ transformOrigin: "left" }}
                className={`h-full w-full rounded-full ${
                  limiteStatusTone === "risk"
                    ? "bg-risk"
                    : limiteStatusTone === "warn"
                      ? "bg-warn"
                      : "bg-pos"
                }`}
              />
            </div>
            <p className="text-[12px] text-ink3 num">
              {excedenteLimite > 0
                ? `Passou ${money(excedenteLimite)} do teto anual`
                : `Restam ${money(faltaParaLimite)} até o teto anual`}
            </p>
          </div>
        </section>

        <div className="lg:col-span-7 flex [&>*]:w-full">
          <TransicaoMECard
            faturamentoAnual={faturamentoAnual}
            limiteAnual={limiteAnual}
            onOpenModal={abrirTransicaoME}
          />
        </div>
      </div>
      </section>

      {/* SEÇÃO 3 — MOVIMENTAÇÕES (Abas Extrato/Análise, Busca, Filtros e Lista) */}
      <section aria-label="Movimentações" className="space-y-3 md:space-y-5">
        <div>
          <p className="md:hidden text-[11px] font-semibold uppercase tracking-wider text-ink3 mb-2.5">
            Movimentações
          </p>
          <div className="flex items-center">
        <div
          className="relative grid grid-cols-2 p-1 rounded-ctl page-neu-inset w-full sm:w-[290px]"
          role="tablist"
          aria-label="Visualização financeira"
        >
          <div
            className="absolute inset-1 pointer-events-none grid grid-cols-2"
            aria-hidden="true"
          >
            <motion.span
              initial={false}
              animate={{ x: aba === "extrato" ? "0%" : "100%" }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 420, damping: 34 }
              }
              className="h-full w-full rounded-[8px] bg-surface border border-line/80 shadow-sm"
            />
          </div>
          {[
            {
              id: "extrato",
              label: "Extrato",
              Icon: ListOrdered,
              badge: lancamentosPeriodo.length,
            },
            { id: "analise", label: "Análise", Icon: BarChart3 },
          ].map(({ id, label, Icon, badge }) => {
            const ativo = aba === id;
            return (
              <button
                key={id}
                id={`fin-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={ativo}
                aria-controls={`fin-panel-${id}`}
                tabIndex={ativo ? 0 : -1}
                onClick={() => selecionarAba(id)}
                onKeyDown={(e) =>
                  handleTabKeyDown(
                    e,
                    ABAS_FINANCEIRO,
                    id,
                    selecionarAba,
                    "fin-tab",
                  )
                }
                className={`relative z-10 justify-center px-3 min-h-[40px] py-1.5 rounded-[8px] text-body font-medium transition-colors duration-150 inline-flex items-center gap-2 whitespace-nowrap ${
                  ativo ? "text-ink" : "text-ink2 hover:text-ink"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    ativo ? "text-accent" : "text-ink3"
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
                {typeof badge === "number" && (
                  <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      </div>

      {/* Banner para desfazer remoção acidental */}
      <AnimatePresence initial={false}>
        {ultimoRemovido && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
          >
            <Banner
              tone="info"
              title={`Lançamento "${ultimoRemovido.item.descricao}" removido.`}
              onDismiss={() => setUltimoRemovido(null)}
              action={
                <button
                  type="button"
                  onClick={desfazerRemocao}
                  className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Desfazer</span>
                </button>
              }
            >
              Se foi por engano, restaure agora com todos os dados anteriores.
            </Banner>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. Conteúdo das Abas com entrada fluida (sem bloqueio de AnimatePresence mode="wait") */}
      <motion.div
        key={aba}
        id={`fin-panel-${aba}`}
        role="tabpanel"
        aria-labelledby={`fin-tab-${aba}`}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease }}
      >
        {aba === "extrato" ? (
          /* ===============================================================
               ABA 1: EXTRATO UNIFICADO (Receitas + Despesas cronológicas)
               =============================================================== */
          <div className="space-y-5 md:space-y-4">
            {/* Busca + Pílulas [ Todos | Entradas | Saídas ] (no mobile, diretamente sobre --page sem card externo) */}
            <div className="md:card md:auth-neu-card md:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <label htmlFor="fin-busca" className="sr-only">
                  Buscar lançamento
                </label>
                <Search
                  className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="fin-busca"
                  type="search"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por descrição, cliente..."
                  className="input pl-10 pr-10 min-h-[44px]"
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca("")}
                    aria-label="Limpar busca"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-ctl text-ink3 hover:text-ink inline-flex items-center justify-center"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Pílulas soltas no Mobile (< md) */}
              <div
                className="md:hidden flex items-center gap-2 overflow-x-auto pb-0.5"
                role="group"
                aria-label="Filtrar tipo de lançamento"
              >
                {FILTROS_TIPO.map(({ id, label }) => {
                  const ativo = filtroTipo === id;
                  const qtd =
                    id === "todos"
                      ? qtdTodos
                      : id === "entradas"
                        ? qtdEntradas
                        : qtdSaidas;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => setFiltroTipo(id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-full border text-aux font-medium whitespace-nowrap num inline-flex items-center gap-1 transition-colors shrink-0 ${
                        ativo
                          ? "bg-surface border-ink3/55 text-ink font-semibold shadow-sm"
                          : "bg-surface/40 border-line text-ink2 hover:text-ink"
                      }`}
                    >
                      <span>{label}</span>
                      <span>({qtd})</span>
                    </button>
                  );
                })}
              </div>

              {/* Barra segmentada no Desktop (>= md) */}
              <div
                className="hidden md:grid relative grid-cols-3 p-1 rounded-ctl bg-sunken/90 auth-neu-inset w-full lg:w-[330px] shrink-0"
                role="group"
                aria-label="Filtrar tipo de lançamento"
              >
                <div
                  className="absolute inset-1 pointer-events-none grid grid-cols-3"
                  aria-hidden="true"
                >
                  <motion.span
                    initial={false}
                    animate={{
                      x: `${
                        Math.max(
                          0,
                          FILTROS_TIPO.findIndex((f) => f.id === filtroTipo),
                        ) * 100
                      }%`,
                    }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                    className="h-full w-full rounded-[8px] bg-surface shadow-sm border border-line/70"
                  />
                </div>
                {FILTROS_TIPO.map(({ id, label }) => {
                  const ativo = filtroTipo === id;
                  const qtd =
                    id === "todos"
                      ? qtdTodos
                      : id === "entradas"
                        ? qtdEntradas
                        : qtdSaidas;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => setFiltroTipo(id)}
                      className={`relative z-10 px-1.5 sm:px-3 min-h-[40px] rounded-[8px] text-[12px] sm:text-aux font-medium transition-colors whitespace-nowrap num inline-flex items-center justify-center gap-1 ${
                        ativo ? "text-ink" : "text-ink2 hover:text-ink"
                      }`}
                    >
                      <span>{label}</span>
                      <span className="text-ink3">({qtd})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {extratoFiltrado.length === 0 ? (
              <EmptyState
                icon={Wallet}
                className="auth-neu-card"
                title={
                  busca
                    ? `Nenhum lançamento encontrado para "${busca}"`
                    : `Nenhum lançamento em ${rotuloPeriodo}`
                }
                description={
                  busca
                    ? "Tente outro termo ou limpe a busca para visualizar todas as movimentações do período."
                    : "Registre suas vendas e despesas em poucos toques ou importe o extrato bancário para manter o caixa em dia."
                }
                action={
                  busca ? (
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setBusca("")}
                        className="btn btn-secondary auth-neu-btn min-h-[44px]"
                      >
                        Limpar busca
                      </button>
                      {filtroTipo !== "todos" && (
                        <button
                          type="button"
                          onClick={() => setFiltroTipo("todos")}
                          className="btn btn-primary auth-neu-btn min-h-[44px]"
                        >
                          Ver todos os tipos
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => abrirRegistrar("receita")}
                        className="btn btn-primary auth-neu-btn min-h-[44px]"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Registrar venda</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => abrirRegistrar("despesa")}
                        className="btn btn-secondary auth-neu-btn min-h-[44px]"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Registrar despesa</span>
                      </button>
                    </div>
                  )
                }
              />
            ) : (
              <section className="md:card md:auth-neu-card md:p-6 space-y-3.5 md:space-y-4">
                <div className="hidden md:flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-card font-semibold text-ink">
                    Extrato · {rotuloPeriodo}
                  </h2>
                  <span className="text-aux text-ink3 num" aria-live="polite">
                    {extratoFiltrado.length}{" "}
                    {extratoFiltrado.length === 1
                      ? "movimentação"
                      : "movimentações"}
                  </span>
                </div>

                {/* Tabela unificada no Desktop */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-line text-aux text-ink3">
                        <th className="py-2.5 pr-4 font-medium">Data</th>
                        <th className="py-2.5 px-4 font-medium">Descrição</th>
                        <th className="py-2.5 px-4 font-medium">
                          Cliente / Categoria
                        </th>
                        <th className="py-2.5 px-4 font-medium">Pagamento</th>
                        <th className="py-2.5 px-4 font-medium">Situação</th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          Valor
                        </th>
                        <th className="py-2.5 pl-4 font-medium text-right">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-body">
                      {extratoFiltrado.map((item) => {
                        const entrada = item._tipo === "entrada";
                        return (
                          <tr
                            key={`${item._tipo}-${item.id}`}
                            className="hover:bg-sunken/45 transition-colors"
                          >
                            <td className="py-3 pr-4 num text-ink2 whitespace-nowrap">
                              {fmtDate(item.data)}
                            </td>
                            <td className="py-3 px-4 font-medium text-ink">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  aria-hidden="true"
                                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
                                    entrada
                                      ? "bg-pos-soft text-pos"
                                      : "bg-risk-soft text-risk"
                                  }`}
                                >
                                  {entrada ? (
                                    <ArrowDownLeft className="w-3.5 h-3.5" />
                                  ) : (
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  )}
                                </span>
                                <span className="truncate max-w-[220px]">
                                  {item.descricao}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-ink2">
                              {item._clienteOuCat}
                            </td>
                            <td className="py-3 px-4 text-aux text-ink3">
                              {item._pagamentoLabel}
                            </td>
                            <td className="py-3 px-4">
                              {item._situacaoOk ? (
                                <StatusChip tone="pos">
                                  {item._situacaoLabel}
                                </StatusChip>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => quitarLancamento(item)}
                                  title={
                                    entrada
                                      ? "Clique para marcar como recebida"
                                      : "Clique para marcar como paga"
                                  }
                                  className="inline-flex rounded-full focus-visible:outline-none"
                                >
                                  <StatusChip tone="warn">
                                    {item._situacaoLabel}
                                  </StatusChip>
                                </button>
                              )}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-semibold num whitespace-nowrap ${
                                entrada ? "text-pos" : "text-risk"
                              }`}
                            >
                              {entrada ? "+" : "-"}
                              {money(item.valor)}
                            </td>
                            <td className="py-3 pl-4 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                {item.comprovanteId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      abrirComprovante(
                                        item.comprovanteId,
                                        `comprovante-${item.id}`,
                                      )
                                    }
                                    aria-label="Ver comprovante"
                                    title="Ver comprovante"
                                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-ink3 hover:text-ink hover:bg-sunken/70 rounded-ctl transition-colors"
                                  >
                                    <Paperclip
                                      className="w-4 h-4"
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                                {entrada && (
                                  <Link
                                    to={`/notas?novo=1&receitaId=${item.id}`}
                                    aria-label="Gerar recibo desta venda"
                                    title="Gerar recibo"
                                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-ink3 hover:text-pos hover:bg-pos-soft/50 rounded-ctl transition-colors"
                                  >
                                    <Receipt
                                      className="w-4 h-4"
                                      aria-hidden="true"
                                    />
                                  </Link>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    abrirRegistrar(
                                      entrada ? "receita" : "despesa",
                                      item,
                                    )
                                  }
                                  aria-label={`Editar ${entrada ? "receita" : "despesa"}`}
                                  title="Editar"
                                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-ink3 hover:text-ink hover:bg-sunken/70 rounded-ctl transition-colors"
                                >
                                  <Edit3
                                    className="w-4 h-4"
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removerLancamento(item)}
                                  aria-label={`Excluir ${entrada ? "receita" : "despesa"}`}
                                  title="Excluir"
                                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-ink3 hover:text-risk hover:bg-risk-soft/50 rounded-ctl transition-colors"
                                >
                                  <Trash2
                                    className="w-4 h-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Lista em cards empilhados no celular (< md), conforme print de conceito */}
                <div className="md:hidden space-y-3">
                  {extratoFiltrado.map((item) => {
                    const entrada = item._tipo === "entrada";
                    return (
                      <motion.article
                        key={`${item._tipo}-${item.id}`}
                        initial={
                          prefersReducedMotion ? false : { opacity: 0, y: 6 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: 0.992 }
                        }
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.18,
                          ease,
                        }}
                        className="card p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span
                              aria-hidden="true"
                              className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 ${
                                entrada
                                  ? "bg-pos-soft text-pos"
                                  : "bg-risk-soft text-risk"
                              }`}
                            >
                              {entrada ? (
                                <ArrowDownLeft className="w-4 h-4" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-body font-semibold text-ink truncate leading-snug">
                                {item.descricao}
                              </p>
                              <p className="text-aux text-ink3 num mt-0.5 truncate">
                                {fmtDate(item.data)} · {item._clienteOuCat} ·{" "}
                                {item._pagamentoLabel}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-body font-semibold num whitespace-nowrap shrink-0 mt-0.5 ${
                              entrada ? "text-pos" : "text-risk"
                            }`}
                          >
                            {entrada ? "+" : "-"}
                            {money(item.valor)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line/60">
                          <div className="flex items-center gap-2">
                            <StatusChip
                              tone={item._situacaoOk ? "pos" : "warn"}
                            >
                              {item._situacaoLabel}
                            </StatusChip>
                            {!item._situacaoOk && (
                              <button
                                type="button"
                                onClick={() => quitarLancamento(item)}
                                className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] px-2.5"
                              >
                                <CheckCircle2
                                  className="w-3.5 h-3.5 text-pos shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{entrada ? "Recebi" : "Paguei"}</span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 ml-auto">
                            {item.comprovanteId && (
                              <button
                                type="button"
                                onClick={() =>
                                  abrirComprovante(
                                    item.comprovanteId,
                                    `comprovante-${item.id}`,
                                  )
                                }
                                aria-label="Ver comprovante"
                                className="btn btn-secondary auth-neu-btn px-0 min-w-[40px] min-h-[40px]"
                              >
                                <Paperclip
                                  className="w-4 h-4"
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                            {entrada && (
                              <Link
                                to={`/notas?novo=1&receitaId=${item.id}`}
                                className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] px-3 text-pos"
                              >
                                <span>Recibo</span>
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                abrirRegistrar(
                                  entrada ? "receita" : "despesa",
                                  item,
                                )
                              }
                              className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] px-3"
                            >
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removerLancamento(item)}
                              aria-label={`Excluir ${entrada ? "receita" : "despesa"}`}
                              className="btn btn-ghost px-0 min-w-[40px] min-h-[40px] text-ink3 hover:text-risk"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        ) : (
          /* ===============================================================
               ABA 2: ANÁLISE (Gráficos de 12 meses + Despesas por categoria)
               =============================================================== */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-7 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-card font-semibold text-ink">
                  Últimos 12 meses
                </h2>
                <p className="text-aux text-ink3">
                  Comparação mensal entre o que entrou e o que saiu. Toque em um
                  mês para filtrar o período.
                </p>
              </div>
              <YearlyBarsChart
                months={serie12}
                selectedKey={
                  /^\d{4}-\d{2}$/.test(periodoAtivo) ? periodoAtivo : null
                }
                onSelectMonth={(m) => setPeriodoSel(m.key)}
              />
            </section>

            <section className="lg:col-span-5 card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-card font-semibold text-ink">
                  Despesas por categoria
                </h2>
                <p className="text-aux text-ink3">
                  {rotuloPeriodo} · Lista ordenada do maior para o menor
                </p>
              </div>

              {despesasPorCategoria.length === 0 ? (
                <div className="rounded-ctl bg-sunken/45 border border-line/60 p-6 text-center space-y-2.5 my-auto">
                  <p className="text-body font-medium text-ink2">
                    Nenhuma despesa registrada em {rotuloPeriodo}.
                  </p>
                  <button
                    type="button"
                    onClick={() => abrirRegistrar("despesa")}
                    className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Registrar despesa</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5 flex-1">
                  {despesasPorCategoria.map((item) => {
                    const pctVal = Math.round(item.parte * 100);
                    const scaleVal = Math.max(0.04, item.parte);
                    return (
                      <div key={item.categoria} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-body">
                          <span className="font-medium text-ink truncate">
                            {item.categoria}
                          </span>
                          <span className="num text-ink2 whitespace-nowrap shrink-0">
                            <strong className="text-ink font-semibold">
                              {money(item.valor)}
                            </strong>{" "}
                            ({pct(item.parte)})
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-valuenow={pctVal}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${item.categoria}: ${pct(item.parte)} das despesas`}
                          className="h-2 rounded-full bg-sunken overflow-hidden"
                        >
                          <motion.div
                            initial={false}
                            animate={{ scaleX: scaleVal }}
                            transition={{
                              duration: prefersReducedMotion ? 0 : 0.38,
                              ease,
                            }}
                            style={{ transformOrigin: "left" }}
                            className="h-full w-full bg-accent rounded-full"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </motion.div>
      </section>

      {transicaoMEMontado && (
        <Suspense fallback={null}>
          <TransicaoMEModal
            isOpen={transicaoMEAberto}
            onClose={fecharTransicaoME}
            faturamentoAnual={faturamentoAnual}
            limiteAnual={limiteAnual}
            tourAba={transicaoTourAba}
          />
        </Suspense>
      )}

      {/* SEÇÃO 4 — APOIO CONTÁBIL */}
      <section aria-label="Apoio contábil">
        <p className="md:hidden text-[11px] font-semibold uppercase tracking-wider text-ink3 mb-2.5">
          Apoio contábil
        </p>
        <FixedOrientationBlock className="mt-0 md:mt-8" />
      </section>
    </div>
  );
}
