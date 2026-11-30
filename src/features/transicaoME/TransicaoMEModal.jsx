import { memo, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  ListChecks,
  RotateCcw,
  Scale,
  ShieldAlert,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Modal, StatusChip } from "@/components/ui";
import {
  maskMoneyInput,
  money,
  moneyInputFromNumber,
  number,
  parseBRNumber,
  round2,
} from "@/lib/format";
import { dur, ease } from "@/lib/motion";
import {
  CHECKLIST_FASES_ME,
  MOTIVOS_MIGRACAO_ME,
  diagnosticarLimiteME,
  useTransicaoME,
} from "./useTransicaoME";

const ABAS = [
  { id: "simular", label: "Simular Limite", Icon: Calculator },
  { id: "passos", label: "Passo a Passo", Icon: ListChecks },
];

const MOTIVO_ICONS = {
  faturamento: TrendingUp,
  funcionarios: Users,
  socio: UserPlus,
  atividade: Briefcase,
};

const DIAGNOSTICO_STYLE = {
  pos: {
    wrap: "bg-pos-soft/75 border-pos/35",
    iconWrap: "bg-pos/15 text-pos",
    accentText: "text-pos",
    Icon: CheckCircle2,
  },
  warn: {
    wrap: "bg-warn-soft/80 border-warn/40",
    iconWrap: "bg-warn/20 text-amber-800 dark:text-warn",
    accentText: "text-amber-800 dark:text-warn",
    Icon: AlertTriangle,
  },
  risk: {
    wrap: "bg-risk-soft/80 border-risk/40",
    iconWrap: "bg-risk/15 text-risk",
    accentText: "text-risk",
    Icon: ShieldAlert,
  },
};

/**
 * Modal modular e reutilizável com simulador de limite anual e checklist de transição MEI -> ME.
 */
export const TransicaoMEModal = memo(function TransicaoMEModal({
  isOpen,
  onClose,
  faturamentoAnual = 0,
  limiteAnual,
  tourAba = null,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [aba, setAba] = useState("simular");
  const [valorInput, setValorInput] = useState(() =>
    moneyInputFromNumber(Math.max(0, faturamentoAnual || 0)),
  );

  const {
    checklistById,
    togglePasso,
    concluidosCount,
    totalPassos,
    limiteAnual: limiteEfetivo,
    limiteRegra20: limiteRegra20Efetivo,
  } = useTransicaoME(faturamentoAnual, limiteAnual);

  useEffect(() => {
    if (!isOpen) return;
    setValorInput(moneyInputFromNumber(Math.max(0, faturamentoAnual || 0)));
  }, [isOpen, faturamentoAnual]);

  useEffect(() => {
    if (isOpen && (tourAba === "simular" || tourAba === "passos")) {
      setAba(tourAba);
    }
  }, [isOpen, tourAba]);

  useEffect(() => {
    const onTourControl = (event) => {
      const detail = event?.detail;
      if (!detail || detail.target !== "transicao-me") return;
      if (
        (detail.action === "set-tab" || detail.action === "open-modal") &&
        (detail.aba === "simular" || detail.aba === "passos")
      ) {
        setAba(detail.aba);
      }
    };
    window.addEventListener("norteia:tour-control", onTourControl);
    return () => window.removeEventListener("norteia:tour-control", onTourControl);
  }, []);

  const valorSimulado = useMemo(() => {
    const parsed = parseBRNumber(valorInput);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  }, [valorInput]);

  const diagnostico = useMemo(
    () => diagnosticarLimiteME(valorSimulado, limiteEfetivo),
    [valorSimulado, limiteEfetivo],
  );
  const diagStyle = DIAGNOSTICO_STYLE[diagnostico.tone];
  const DiagIcon = diagStyle.Icon;

  const valorBase = Math.max(0, Number(faturamentoAnual) || 0);
  const foiAlterado = Math.abs(valorSimulado - valorBase) >= 0.01;
  const progressoChecklist =
    totalPassos > 0 ? Math.round((concluidosCount / totalPassos) * 100) : 0;

  const handleTabKeyDown = (e, currentId) => {
    const idx = ABAS.findIndex((item) => item.id === currentId);
    if (idx === -1) return;
    let nextIdx = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % ABAS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + ABAS.length) % ABAS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = ABAS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetId = ABAS[nextIdx].id;
      setAba(targetId);
      document.getElementById(`transicao-me-tab-${targetId}`)?.focus();
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Transição de MEI para ME"
      subtitle="Entenda sua faixa atual, simule cenários e organize os próximos passos."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Navegação em 2 abas */}
        <div
          className="relative grid grid-cols-2 p-1 rounded-ctl page-neu-inset"
          role="tablist"
          aria-label="Etapas da orientação para ME"
        >
          <div
            className="absolute inset-1 pointer-events-none grid grid-cols-2"
            aria-hidden="true"
          >
            <motion.span
              initial={false}
              animate={{ x: aba === "simular" ? "0%" : "100%" }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 420, damping: 34 }
              }
              className="h-full w-full rounded-[8px] bg-surface border border-line/80 shadow-sm"
            />
          </div>
          {ABAS.map(({ id, label, Icon }) => {
            const ativo = aba === id;
            return (
              <button
                key={id}
                id={`transicao-me-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={ativo}
                aria-controls={`transicao-me-panel-${id}`}
                tabIndex={ativo ? 0 : -1}
                onClick={() => setAba(id)}
                onKeyDown={(e) => handleTabKeyDown(e, id)}
                className={`relative z-10 justify-center px-2 sm:px-3 min-h-[40px] py-1.5 rounded-[8px] text-[13px] sm:text-body font-medium transition-colors duration-150 inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                  ativo ? "text-ink" : "text-ink2 hover:text-ink"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${ativo ? "text-accent" : "text-ink3"}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
                {id === "passos" && (
                  <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                    {concluidosCount}/{totalPassos}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Conteúdo das abas com transição suave */}
        <AnimatePresence mode="wait" initial={false}>
          {aba === "simular" ? (
            <motion.div
              key="simular"
              id="transicao-me-panel-simular"
              role="tabpanel"
              aria-labelledby="transicao-me-tab-simular"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
              className="space-y-4"
            >
              {/* Campo editável pré-preenchido */}
              <div
                data-tour="transicao-modal-input"
                className="rounded-ctl bg-sunken/55 border border-line/70 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="simulador-faturamento-anual"
                    className="text-body font-medium text-ink"
                  >
                    Faturamento anual para simulação
                  </label>
                  {foiAlterado && (
                    <button
                      type="button"
                      onClick={() =>
                        setValorInput(moneyInputFromNumber(valorBase))
                      }
                      className="text-aux font-medium text-accent hover:underline inline-flex items-center gap-1 min-h-[40px] px-2 -mr-2 rounded-ctl"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="num">
                        Usar atual ({money(valorBase)})
                      </span>
                    </button>
                  )}
                </div>

                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-body font-medium text-ink3 select-none"
                  >
                    R$
                  </span>
                  <input
                    id="simulador-faturamento-anual"
                    type="text"
                    inputMode="decimal"
                    value={valorInput}
                    onChange={(e) =>
                      setValorInput(maskMoneyInput(e.target.value))
                    }
                    placeholder="0,00"
                    className="input pl-11 min-h-[46px] text-[17px] font-semibold num"
                  />
                </div>

                <p className="text-aux text-ink3" aria-live="polite">
                  {foiAlterado
                    ? "Simulando cenário personalizado. Clique em 'Usar atual' acima para voltar ao seu faturamento real."
                    : "Preenchido com o seu acumulado do ano. Altere livremente para testar novos faturamentos."}
                </p>
              </div>

              {/* Card de diagnóstico dinâmico (3 faixas) */}
              <div
                data-tour="transicao-modal-diagnostico"
                aria-live="polite"
                className={`rounded-card border p-4 sm:p-5 space-y-3 transition-colors ${diagStyle.wrap}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-ctl inline-flex items-center justify-center shrink-0 mt-0.5 ${diagStyle.iconWrap}`}
                      aria-hidden="true"
                    >
                      <DiagIcon className="w-5 h-5" />
                    </span>
                    <div className="space-y-1 min-w-0">
                      <StatusChip
                        tone={diagnostico.tone}
                        className={
                          diagnostico.tone === "warn"
                            ? "!text-amber-800 dark:!text-warn"
                            : ""
                        }
                      >
                        {diagnostico.badge}
                      </StatusChip>
                      <h3 className="text-card font-semibold text-ink">
                        {diagnostico.titulo}
                      </h3>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[11px] uppercase tracking-wider text-ink3 block">
                      % do teto
                    </span>
                    <span
                      className={`text-body font-semibold num ${diagStyle.accentText}`}
                    >
                      {Math.round(diagnostico.percentualTeto * 100)}%
                    </span>
                  </div>
                </div>

                <p className="text-body text-ink2 leading-relaxed">
                  {diagnostico.resumo}
                </p>

                {diagnostico.excedente > 0 && (
                  <div className="rounded-ctl bg-surface/75 border border-line/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-aux">
                    <span className="text-ink2">
                      Valor acima do teto anual (R${" "}
                      <span className="num">{number(limiteEfetivo)}</span>):
                    </span>
                    <strong className={`font-semibold num ${diagStyle.accentText}`}>
                      {money(diagnostico.excedente)}
                    </strong>
                  </div>
                )}
              </div>

              {/* Presets clicáveis das 3 faixas para simular em 1 toque */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  {
                    id: "dentro",
                    faixa: `Até R$ ${number(limiteEfetivo)}`,
                    nota: "Permanece no MEI pelo faturamento",
                    presetValor: limiteEfetivo,
                  },
                  {
                    id: "regra_20",
                    faixa: `Até R$ ${number(limiteRegra20Efetivo)}`,
                    nota: "DAS complementar + ME em janeiro",
                    presetValor: limiteRegra20Efetivo,
                  },
                  {
                    id: "acima_20",
                    faixa: `Acima de R$ ${number(limiteRegra20Efetivo)}`,
                    nota: "Retroativo a janeiro como ME",
                    presetValor: round2(limiteRegra20Efetivo + 5000),
                  },
                ].map((item) => {
                  const ativa = diagnostico.faixa === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={ativa}
                      onClick={() =>
                        setValorInput(moneyInputFromNumber(item.presetValor))
                      }
                      className={`text-left rounded-ctl border px-3 py-2.5 min-h-[44px] transition-colors cursor-pointer ${
                        ativa
                          ? "bg-surface border-accent/60 shadow-sm"
                          : "bg-sunken/40 border-line/70 hover:border-accent/45 hover:bg-surface/65"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <p className="text-[12px] font-semibold text-ink num">
                          {item.faixa}
                        </p>
                        <span className="text-[11px] text-accent font-medium">
                          Simular
                        </span>
                      </div>
                      <p className="text-[12px] text-ink3 mt-0.5 leading-snug">
                        {item.nota}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setAba("passos")}
                  className="btn btn-secondary auth-neu-btn min-h-[44px]"
                >
                  <span>Ver passo a passo da transição</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="passos"
              id="transicao-me-panel-passos"
              role="tabpanel"
              aria-labelledby="transicao-me-tab-passos"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
              className="space-y-5"
            >
              {/* Checklist interativo no topo para leitura imediata (scroll único, agrupado em 2 fases) */}
              <div
                data-tour="transicao-modal-checklist"
                className="space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-body font-semibold text-ink">
                    Checklist de transição
                  </h3>
                  <span className="text-aux text-ink3 num">
                    {concluidosCount} de {totalPassos} concluídos
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={progressoChecklist}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progresso do checklist de transição para ME"
                  className="h-1.5 rounded-full bg-sunken overflow-hidden"
                >
                  <motion.div
                    initial={false}
                    animate={{
                      scaleX: totalPassos > 0 ? concluidosCount / totalPassos : 0,
                    }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.3,
                      ease,
                    }}
                    style={{ transformOrigin: "left" }}
                    className="h-full w-full bg-pos rounded-full"
                  />
                </div>

                {CHECKLIST_FASES_ME.map((grupo) => (
                  <div key={grupo.id} className="space-y-2">
                    <p className="label-caps text-ink3">{grupo.titulo}</p>
                    <ul className="space-y-2">
                      {grupo.itens.map((passo) => {
                        const marcado = Boolean(
                          checklistById[passo.id]?.completed,
                        );
                        return (
                          <li key={passo.id}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={marcado}
                              onClick={() => togglePasso(passo.id)}
                              className={`w-full text-left rounded-ctl border px-3.5 py-2.5 min-h-[48px] flex items-start gap-3 transition-colors ${
                                marcado
                                  ? "bg-pos-soft/45 border-pos/35"
                                  : "bg-surface/80 border-line/80 hover:border-accent/40 hover:bg-sunken/35"
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`w-5 h-5 rounded-[6px] border inline-flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                  marcado
                                    ? "bg-pos border-pos text-white"
                                    : "bg-surface border-line text-transparent"
                                }`}
                              >
                                <Check
                                  className="w-3.5 h-3.5"
                                  strokeWidth={2.5}
                                />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-aux font-medium leading-snug ${
                                    marcado
                                      ? "line-through text-ink3"
                                      : "text-ink"
                                  }`}
                                >
                                  <span className="num text-ink3 mr-1.5">
                                    {passo.numero}.
                                  </span>
                                  {passo.titulo}
                                </p>
                                <p className="text-[12px] text-ink3 leading-snug mt-0.5">
                                  {passo.descricao}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Aviso importante sutil com atalho direto para /contadores */}
              <div
                data-tour="transicao-modal-contador"
                className="rounded-ctl bg-sunken/70 border border-line p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <Scale
                    className="w-4 h-4 text-accent shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-aux text-ink2 leading-relaxed">
                    <strong className="font-semibold text-ink">
                      Aviso importante:
                    </strong>{" "}
                    a migração para ME exige acompanhamento de um contador por
                    lei. O Norteia orienta e organiza o processo, mas não
                    substitui a contabilidade.
                  </p>
                </div>
                <Link
                  to="/contadores"
                  onClick={onClose}
                  className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] shrink-0 self-start sm:self-center whitespace-nowrap"
                >
                  <span>Encontrar contador</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* 4 motivos principais */}
              <div className="space-y-2.5">
                <h3 className="label-caps text-ink3">
                  Quando é preciso virar ME
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {MOTIVOS_MIGRACAO_ME.map((motivo) => {
                    const MotivoIcon = MOTIVO_ICONS[motivo.id] || Briefcase;
                    return (
                      <div
                        key={motivo.id}
                        className="rounded-ctl bg-sunken/50 border border-line/70 p-3 flex items-start gap-2.5"
                      >
                        <span
                          className="w-7 h-7 rounded-ctl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0 mt-0.5"
                          aria-hidden="true"
                        >
                          <MotivoIcon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-aux font-semibold text-ink leading-snug">
                            {motivo.titulo}
                          </p>
                          <p className="text-[12px] text-ink3 leading-snug mt-0.5">
                            {motivo.descricao}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
});
