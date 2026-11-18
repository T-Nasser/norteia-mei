import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Plus,
  FileText,
  Wallet,
  ChevronRight,
  DollarSign,
  CheckSquare,
  Tag,
  CalendarCheck2,
  TrendingUp,
  Briefcase,
  Lightbulb,
  Upload,
  Calendar,
  CheckCircle2,
  X,
  Calculator,
  HeartPulse,
  FileCheck2,
  ArrowRight,
  Circle,
} from "lucide-react";
import { StatusChip } from "@/components/ui";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { Sparkline, MiniInOutBars } from "@/components/Charts";
import { FixedOrientationBlock } from "@/components/FixedOrientationBlock";
import { useStore } from "@/data/store";
import { repository } from "@/data/repository";
import { useUI } from "@/components/UIContext";
import {
  ZONAS,
  DAS_STATUS,
  composicaoDAS,
  ultimosMeses,
  resultadoMes,
  projecaoMes,
  receitaMensal,
} from "@/data/calc";
import { STATUS_SERVICO } from "@/data/fiscalConfig";
import { money, pct, plural } from "@/lib/format";
import {
  fmtLong,
  saudacao,
  MESES,
  MESES_CURTOS,
  fromISO,
  fmtDayMonth,
  relativeDays,
} from "@/lib/dates";
import { stagger, rise } from "@/lib/motion";

export function InicioPage() {
  const { data, derived, sessao, dispensarPasso } = useStore();
  const { abrirRegistrar, setServicoModal, baixarCalendario } = useUI();
  const navigate = useNavigate();
  const location = useLocation();
  const [modoTermometro, setModoTermometro] = useState("acumulado"); // acumulado | projecao

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const reg = params.get("registrar");
    if (reg === "receita" || reg === "despesa") {
      abrirRegistrar(reg);
      navigate("/", { replace: true });
    }
  }, [location.search, abrirRegistrar, navigate]);
  const [bannerPrecoOculto, setBannerPrecoOculto] = useState(() => {
    const ocultoAte = repository.getPrecoCertoBannerOcultoAte();
    return Boolean(ocultoAte && Date.now() < Number(ocultoAte));
  });

  if (!data || !derived) return null;

  const precosSalvos = data.precosSalvos || [];
  const jaSalvouPreco = Boolean(
    data.preferencias?.jaSalvouPrecoCerto ||
    (sessao?.modo === "real" && precosSalvos.length > 0),
  );
  const ultimoPrecoSalvo = precosSalvos[0] || null;

  const {
    hoje,
    ano,
    mk,
    limite,
    acumulado,
    usado,
    zona,
    projecao,
    mes,
    aReceber,
    servicosConcluidosMes,
    servicosAtivos,
    guia,
    proximosPassos,
    clienteById,
    checklist = [],
    orientacoes = [],
    dec,
    decEnviada,
  } = derived;

  const checklistFeitos = checklist.filter((i) => i.feito).length;
  const checklistTotal = checklist.length || 5;

  const dataHoje = fromISO(hoje);
  const nome = data.company?.nome || "Empreendedor";
  const nomeFantasia = data.company?.nomeFantasia || "Meu MEI";
  const zonaInfo = ZONAS[zona];

  const orcamentosPendentes = servicosAtivos.filter(
    (s) => s.situacao === "orcamento" || s.situacao === "aguardando",
  ).length;

  // Série dos últimos 8 meses para o mini gráfico de barras do cartão "Resultado do mês"
  const serieMeses = ultimosMeses(8, hoje).map((m) => ({
    ...m,
    ...resultadoMes(data.receitas, data.despesas, m.key),
  }));

  // Variação do resultado em relação ao mês anterior
  const mesAnterior =
    serieMeses.length >= 2 ? serieMeses[serieMeses.length - 2].resultado : 0;
  const variacaoResultado = mes.resultado - mesAnterior;

  // Sparklines coerentes com os dados
  const recPorMes = receitaMensal(data.receitas, ano).slice(
    0,
    dataHoje.getMonth() + 1,
  );
  const projMesAtual = projecaoMes(mes.entradas, hoje);
  const clientesAReceberCount =
    new Set(aReceber.map((r) => r.clienteId).filter(Boolean)).size ||
    aReceber.length;
  const valorAReceber = aReceber.reduce(
    (a, r) => a + (Number(r.valor) || 0),
    0,
  );

  const restanteLimite = Math.max(0, limite.valor - acumulado);
  const livrePct = Math.max(0, 1 - usado);
  const barraPct = Math.min(100, Math.round(usado * 100));

  const executarAcaoPasso = (acao) => {
    if (acao.acaoId === "baixar-calendario") {
      baixarCalendario();
    } else if (acao.to?.includes("registrar=despesa")) {
      abrirRegistrar("despesa");
    } else if (acao.to) {
      navigate(acao.to);
    }
  };

  return (
    <motion.div
      variants={stagger(0.045)}
      initial="hidden"
      animate="show"
      className="space-y-6"
    >
      {/* =====================================================================
          CABEÇALHO DA PÁGINA (migalha de pão, título e resumo compacto do teto)
         ===================================================================== */}
      <motion.div
        variants={rise}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 min-w-0"
      >
        <div className="min-w-0">
          <h1 className="text-page font-semibold text-ink mt-0.5 truncate">
            Visão do empreendedor
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto max-w-full">
          <Link
            to="/saude"
            className="card card-hover px-3.5 py-2 inline-flex items-center gap-2.5 text-aux text-ink2 hover:text-ink transition-colors max-w-full"
            title="Ver checklist mensal e orientações da Saúde do MEI"
          >
            <HeartPulse className="w-4 h-4 text-pos shrink-0" />
            <span className="truncate">
              Saúde do MEI:{" "}
              <strong className="text-ink font-semibold num">
                {checklistFeitos}/{checklistTotal} em dia
              </strong>
            </span>
            {orientacoes.length > 0 && (
              <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent shrink-0">
                {plural(orientacoes.length, "dica", "dicas")}
              </span>
            )}
          </Link>

          <div className="card px-3.5 py-2 inline-flex items-center gap-3 max-w-full">
            <span className="text-aux text-ink2 truncate">
              Teto anual:{" "}
              <strong className="text-ink font-semibold num">
                {pct(usado)} usado
              </strong>
            </span>
            <StatusChip tone={zonaInfo.tone}>{zonaInfo.label}</StatusChip>
          </div>
        </div>
      </motion.div>

      {/* =====================================================================
          FAIXA 1: Boas-vindas + Próximos passos (8 col) | Resultado do mês (4 col)
         ===================================================================== */}
      <motion.div
        variants={rise}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch"
      >
        {/* Cartão de boas-vindas e próximos passos (8 colunas) */}
        <section className="xl:col-span-8 card overflow-hidden p-4 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="flex flex-col gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-[22px] leading-[28px] font-semibold text-ink">
                  {saudacao()}, {nome}.
                </h2>
                <span className="text-aux text-ink3">{fmtLong(dataHoje)}</span>
              </div>
              <p className="text-body text-ink2 max-w-2xl leading-relaxed">
                Você já faturou{" "}
                <strong className="text-ink font-semibold num">
                  {money(mes.entradas)}
                </strong>{" "}
                este mês.{" "}
                {guia ? (
                  <>
                    Sua guia do{" "}
                    <strong className="text-ink font-semibold">
                      DAS{" "}
                      {guia.status === "atrasada"
                        ? "está atrasada"
                        : `vence em ${fmtDayMonth(guia.vencimento)}`}
                    </strong>
                  </>
                ) : (
                  <>Seu DAS do mês está em dia</>
                )}
                {orcamentosPendentes > 0 && (
                  <>
                    {" "}
                    e você tem{" "}
                    <strong className="text-warn font-semibold">
                      {plural(orcamentosPendentes, "orçamento", "orçamentos")}
                    </strong>{" "}
                    aguardando aprovação
                  </>
                )}
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => abrirRegistrar("receita")}
                className="btn btn-primary"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Registrar venda</span>
              </button>
              <Link to="/notas?novo=1" className="btn btn-secondary">
                <FileText className="w-4 h-4 text-accent" aria-hidden="true" />
                <span>Novo recibo</span>
              </Link>
              <Link to="/das" className="btn btn-secondary">
                <CalendarCheck2
                  className="w-4 h-4 text-ink3"
                  aria-hidden="true"
                />
                <span>Ver guia do DAS</span>
              </Link>
            </div>
          </div>

          {/* Próximos passos (substitui a linha do tempo de 08h às 18h dos protótipos) */}
          <div className="pt-4 border-t border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <p className="label-caps text-ink2">Próximos passos</p>
              <span className="text-aux text-ink2">
                Sugestões para manter tudo em dia
              </span>
            </div>

            {proximosPassos.length === 0 ? (
              <div className="rounded-ctl bg-pos-soft/70 px-4 py-3 flex items-center gap-2.5 text-body text-ink">
                <CheckCircle2 className="w-4 h-4 text-pos shrink-0" />
                <span>Tudo em dia por agora. Bom trabalho!</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                    <div
                      key={p.id}
                      className="min-w-0 overflow-hidden rounded-ctl bg-sunken/60 p-3 flex flex-col justify-between gap-2.5 border border-line/60"
                    >
                      <div className="flex items-start justify-between gap-1.5 min-w-0">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <div className="icon-tile w-7 h-7 shrink-0 mt-0.5">
                            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-body font-medium text-ink leading-snug break-words">
                              {p.texto}
                            </p>
                            <p className="text-aux text-ink2 mt-0.5 break-words">
                              {p.apoio}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => dispensarPasso(p.id)}
                          aria-label={`Dispensar sugestão: ${p.texto}`}
                          title="Dispensar"
                          className="text-ink3 hover:text-ink p-1 rounded shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex justify-end pt-0.5">
                        <button
                          type="button"
                          onClick={() => executarAcaoPasso(p.acao)}
                          className="btn btn-secondary btn-sm max-w-full truncate"
                        >
                          <span className="truncate">{p.acao.label}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Cartão à direita: Resultado do mês (4 colunas — substitui "Saldo disponível / Extrato Pix") */}
        <section className="xl:col-span-4 card p-4 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="inline-flex items-center gap-2 label-caps text-ink2 truncate">
              <Wallet
                className="w-4 h-4 text-accent shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">Resultado do mês</span>
            </span>
            <Link
              to="/financeiro?aba=resumo"
              className="text-aux text-ink2 hover:text-ink inline-flex items-center gap-0.5 shrink-0"
            >
              <span>Ver resumo</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex items-baseline flex-wrap gap-2">
            <p className="text-[26px] leading-[32px] font-semibold text-ink num">
              <AnimatedNumber value={mes.resultado} format={money} />
            </p>
            <StatusChip tone={variacaoResultado >= 0 ? "pos" : "warn"}>
              {variacaoResultado >= 0 ? "+" : ""}
              {money(variacaoResultado)} vs. mês ant.
            </StatusChip>
          </div>

          <MiniInOutBars series={serieMeses} />

          <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-aux">
            <span className="text-ink2">
              {guia
                ? `Próximo DAS: ${fmtDayMonth(guia.vencimento)}`
                : "DAS do mês pago"}
            </span>
            <button
              type="button"
              onClick={() => abrirRegistrar("receita")}
              className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-pos" />
              <span>Registrar venda</span>
            </button>
          </div>
        </section>
      </motion.div>

      {/* =====================================================================
          BANNER DE DESTAQUE DO PREÇO CERTO (Seção 3 — 12 colunas)
         ===================================================================== */}
      {(jaSalvouPreco || !bannerPrecoOculto) && (
        <motion.div variants={rise} className="min-w-0">
          {jaSalvouPreco && ultimoPrecoSalvo ? (
            <div className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="icon-tile w-10 h-10 shrink-0">
                  <Calculator className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-body font-semibold text-ink truncate">
                    Seus preços:{" "}
                    {plural(precosSalvos.length, "salvo", "salvos")}
                  </p>
                  <p className="text-aux text-ink2 truncate mt-0.5 num">
                    Último calculado:{" "}
                    <strong className="text-ink font-medium">
                      {ultimoPrecoSalvo.nome}
                    </strong>{" "}
                    ·{" "}
                    <strong className="text-pos font-semibold">
                      {money(
                        ultimoPrecoSalvo.resultados?.precoVitrine ||
                          ultimoPrecoSalvo.resultados?.precoSugerido ||
                          0,
                      )}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  to="/preco-certo?aba=salvos"
                  className="btn btn-secondary"
                >
                  Ver meus preços
                </Link>
                <Link
                  to="/preco-certo?aba=calcular&novo=1"
                  className="btn btn-primary"
                >
                  Calcular outro
                </Link>
              </div>
            </div>
          ) : (
            <div className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="icon-tile w-10 h-10 shrink-0">
                  <Calculator className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-card font-semibold text-ink">
                    Descubra quanto cobrar sem ter prejuízo
                  </h2>
                  <p className="text-body text-ink2 mt-0.5">
                    Calcule o preço do seu produto ou serviço em 4 passos
                    rápidos.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 self-end sm:self-center">
                <Link to="/preco-certo" className="btn btn-primary">
                  Calcular meu preço
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    repository.ocultarPrecoCertoBannerPorDias(14);
                    setBannerPrecoOculto(true);
                  }}
                  className="btn btn-link text-aux text-ink3 hover:text-ink"
                >
                  Agora não
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* =====================================================================
          FAIXA 2: Quatro indicadores iguais (3 colunas cada, mesmo cartão branco)
         ===================================================================== */}
      <motion.div
        variants={rise}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch"
      >
        {/* 1. Receita do mês */}
        <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="icon-tile">
                <DollarSign className="w-4 h-4" />
              </div>
              <span className="label-caps text-ink2 truncate">
                Receita em {MESES[dataHoje.getMonth()]}
              </span>
            </div>
            <button
              type="button"
              onClick={() => abrirRegistrar("receita")}
              title="Adicionar nova venda"
              className="btn btn-secondary btn-sm shrink-0 inline-flex items-center gap-1 text-pos"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Venda</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <p className="text-[24px] leading-[30px] font-semibold text-ink num truncate">
              <AnimatedNumber value={mes.entradas} format={money} />
            </p>
            <Sparkline values={recPorMes} tone="pos" />
          </div>
          <p className="text-aux text-ink2 flex items-center gap-1.5 num truncate">
            <span className="text-pos font-medium shrink-0">
              ↑ {dataHoje.getDate()} dias
            </span>
            <span className="truncate">· Projeção {money(projMesAtual)}</span>
          </p>
        </div>

        {/* 2. Serviços concluídos (nunca "jobs") */}
        <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="icon-tile">
              <CheckSquare className="w-4 h-4" />
            </div>
            <span className="label-caps text-ink2 truncate">
              Serviços concluídos
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <p className="text-[24px] leading-[30px] font-semibold text-ink num truncate">
              {plural(servicosConcluidosMes.length, "serviço", "serviços")}
            </p>
            <Sparkline
              values={[
                2,
                3,
                2,
                4,
                3,
                Math.max(1, servicosConcluidosMes.length),
              ]}
              tone="accent"
            />
          </div>
          <p className="text-aux text-ink2 truncate">
            <span className="text-accent font-medium">
              ✓ {servicosAtivos.length} em andamento
            </span>
          </p>
        </div>

        {/* 3. A receber */}
        <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="icon-tile">
              <Tag className="w-4 h-4" />
            </div>
            <span className="label-caps text-ink2 truncate">A receber</span>
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <p className="text-[24px] leading-[30px] font-semibold text-ink num truncate">
              <AnimatedNumber value={valorAReceber} format={money} />
            </p>
            <Sparkline
              values={[600, 950, 1200, Math.max(300, valorAReceber)]}
              tone="pos"
            />
          </div>
          <p className="text-aux text-ink2 flex items-center gap-1.5 truncate">
            <span className="w-2 h-2 rounded-full bg-pos shrink-0" />
            <span className="truncate">
              {plural(clientesAReceberCount, "cliente", "clientes")} com valor
              em aberto
            </span>
          </p>
        </div>

        {/* 4. DAS do mês */}
        <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="icon-tile">
                <CalendarCheck2 className="w-4 h-4" />
              </div>
              <span className="label-caps text-ink2 truncate">DAS do mês</span>
            </div>
            {guia && (
              <StatusChip tone={DAS_STATUS[guia.status]?.tone || "warn"}>
                {guia.status === "paga"
                  ? "Pago"
                  : `Vence dia ${fromISO(guia.vencimento).getDate()}`}
              </StatusChip>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="text-[24px] leading-[30px] font-semibold text-ink num truncate">
              {money(
                guia?.valor || composicaoDAS(data.company?.atividade).total,
              )}
            </p>
            <span className="text-aux text-ink2 shrink-0">
              {composicaoDAS(data.company?.atividade).sigla}
            </span>
          </div>

          <Link to="/das" className="btn btn-secondary btn-sm w-full">
            Abrir passo a passo
          </Link>
        </div>
      </motion.div>

      {/* =====================================================================
          FAIXA 3: Termômetro do teto anual (8 col) | Serviços em andamento (4 col)
         ===================================================================== */}
      <motion.div
        variants={rise}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch"
      >
        {/* Termômetro do teto anual (8 colunas — seção 8.3.1) */}
        <section className="xl:col-span-8 card p-4 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="icon-tile w-9 h-9">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-card font-semibold text-ink">
                  Termômetro do teto anual
                </h2>
                <p className="text-aux text-ink3 num">
                  Limite máximo: {money(limite.valor)} por ano
                  {limite.proporcional
                    ? ` (proporcional a ${limite.meses} meses no ano de abertura)`
                    : ""}
                </p>
              </div>
            </div>

            {/* Seletor de duas opções: Acumulado do ano | Projeção mensal */}
            <div
              className="inline-flex p-1 rounded-ctl bg-sunken self-start sm:self-auto"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={modoTermometro === "acumulado"}
                onClick={() => setModoTermometro("acumulado")}
                className={`px-3 py-1.5 rounded-ctl text-aux font-medium transition-colors ${
                  modoTermometro === "acumulado"
                    ? "bg-surface text-ink shadow-sm"
                    : "text-ink2 hover:text-ink"
                }`}
              >
                Acumulado do ano
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modoTermometro === "projecao"}
                onClick={() => setModoTermometro("projecao")}
                className={`px-3 py-1.5 rounded-ctl text-aux font-medium transition-colors ${
                  modoTermometro === "projecao"
                    ? "bg-surface text-ink shadow-sm"
                    : "text-ink2 hover:text-ink"
                }`}
              >
                Projeção mensal
              </button>
            </div>
          </div>

          {modoTermometro === "acumulado" ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-stat font-semibold text-ink">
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

              {/* Barra de progresso com três zonas e marcador em 80% */}
              <div className="relative h-3.5 w-full rounded-full bg-sunken overflow-hidden">
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-surface/90 z-10"
                  title="80% do limite (faixa de atenção)"
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${barraPct}%` }}
                  transition={{ duration: 0.65, ease: [0.2, 0, 0, 1] }}
                  className={`h-full rounded-full ${
                    zona === "segura"
                      ? "bg-pos"
                      : zona === "atencao"
                        ? "bg-warn"
                        : "bg-risk"
                  }`}
                />
              </div>

              {/* Legenda das três zonas (esquerda, centro em 80%, direita em 100%) */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-aux text-ink2 pt-0.5 num">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-pos" />
                  Faixa segura (0 a {money(limite.valor * 0.8)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-warn" />
                  Atenção (80% a 100%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-risk" />
                  Limite ({money(limite.valor)})
                </span>
              </div>
            </div>
          ) : (
            /* Visão de projeção mensal (meses realizados + projetados) */
            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-1.5 items-end h-28 pt-2">
                {projecao.serie.map((val, i) => {
                  const maxM = Math.max(
                    limite.valor / 12,
                    ...projecao.serie,
                    1,
                  );
                  const h = Math.max(4, Math.round((val / maxM) * 84));
                  const projetado = i > dataHoje.getMonth();
                  return (
                    <div
                      key={i}
                      className="flex flex-col items-center gap-1"
                      title={`${MESES_CURTOS[i]}: ${money(val)}${projetado ? " (projeção)" : ""}`}
                    >
                      <div className="w-full h-24 flex items-end justify-center">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: h }}
                          transition={{ duration: 0.35 }}
                          className={`w-full max-w-[20px] rounded-t-[4px] ${
                            projetado
                              ? "bg-accent/45 border border-dashed border-accent"
                              : "bg-pos"
                          }`}
                        />
                      </div>
                      <span className="text-[11px] text-ink3 num">
                        {MESES_CURTOS[i]}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-aux text-ink3">
                Barras cheias: meses realizados · Barras tracejadas: projeção
                mantendo a média atual ({money(projecao.media)}/mês).
              </p>
            </div>
          )}

          {/* Faixa de dica e projeção na base do cartão */}
          <div
            className={`rounded-ctl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              projecao.mesEstouro === null
                ? "bg-pos-soft/80"
                : "bg-warn-soft/85"
            }`}
          >
            <div className="flex items-start gap-2.5 text-body text-ink">
              <Lightbulb
                className={`w-4 h-4 shrink-0 mt-0.5 ${projecao.mesEstouro === null ? "text-pos" : "text-warn"}`}
                aria-hidden="true"
              />
              <p className="text-aux sm:text-body text-ink2">
                Com sua média atual de{" "}
                <strong className="text-ink font-semibold num">
                  {money(projecao.media)}
                </strong>{" "}
                por mês, você fechará o ano com{" "}
                <strong className="text-ink font-semibold num">
                  {money(projecao.total)}
                </strong>
                .{" "}
                {projecao.mesEstouro === null
                  ? "Sem risco de desenquadramento!"
                  : `Atenção: você pode passar do limite em ${MESES[projecao.mesEstouro]}.`}
              </p>
            </div>
            <Link to="/simulador" className="btn btn-link text-body shrink-0">
              Simular vendas
            </Link>
          </div>
        </section>

        {/* Serviços em andamento (4 colunas) */}
        <section className="xl:col-span-4 card p-4 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="inline-flex items-center gap-2 text-card font-semibold text-ink truncate">
              <Briefcase
                className="w-4 h-4 text-accent shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">Serviços em andamento</span>
            </span>
            <Link
              to="/clientes?aba=servicos"
              className="text-aux text-ink2 hover:text-ink inline-flex items-center gap-0.5 shrink-0"
            >
              <span>Ver quadro</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5 flex-1 min-w-0">
            {servicosAtivos.length === 0 ? (
              <div className="rounded-ctl bg-sunken/50 p-4 text-center text-aux text-ink3">
                Nenhum serviço ou orçamento em aberto.
              </div>
            ) : (
              servicosAtivos.slice(0, 3).map((s) => {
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
                    className="rounded-ctl bg-sunken/55 hover:bg-sunken/80 transition-colors p-3 flex items-center justify-between gap-3"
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
                        className="btn btn-secondary btn-sm shrink-0"
                      >
                        Novo recibo
                      </Link>
                    ) : (
                      <StatusChip tone={st.tone}>{st.label}</StatusChip>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => setServicoModal("novo")}
            className="btn btn-dashed min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar pedido ou orçamento</span>
          </button>
        </section>
      </motion.div>

      {/* =====================================================================
          FAIXA 4: Atalhos diretos para Saúde do MEI (6 col) e Declaração DASN (6 col)
         ===================================================================== */}
      <motion.div
        variants={rise}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch"
      >
        {/* Cartão Saúde do MEI (6 colunas) */}
        <section className="xl:col-span-6 card p-4 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="icon-tile w-9 h-9 shrink-0">
                <HeartPulse className="w-4 h-4 text-pos" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-card font-semibold text-ink truncate">
                  Saúde do MEI
                </h2>
                <p className="text-aux text-ink3 truncate">
                  Checklist de boas práticas de {MESES[dataHoje.getMonth()]} e
                  orientações ativas
                </p>
              </div>
            </div>
            <StatusChip
              tone={checklistFeitos === checklistTotal ? "pos" : "info"}
            >
              {checklistFeitos}/{checklistTotal} em dia
            </StatusChip>
          </div>

          <div className="flex flex-wrap gap-2">
            {checklist.map((item) => (
              <span
                key={item.id}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-aux border ${
                  item.feito
                    ? "bg-pos-soft/65 border-pos/25 text-ink font-medium"
                    : "bg-sunken/60 border-line text-ink3"
                }`}
              >
                {item.feito ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-pos shrink-0" />
                ) : (
                  <Circle className="w-3 h-3 opacity-55 shrink-0" />
                )}
                <span>{item.label}</span>
              </span>
            ))}
          </div>

          <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
            <span className="text-aux text-ink2">
              {orientacoes.length > 0
                ? `${plural(orientacoes.length, "orientação personalizada disponível", "orientações personalizadas disponíveis")}`
                : "Nenhuma pendência crítica encontrada neste mês"}
            </span>
            <Link to="/saude" className="btn btn-secondary btn-sm">
              <span>Abrir Saúde do MEI</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* Cartão Declaração Anual DASN (6 colunas) */}
        <section className="xl:col-span-6 card p-4 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="icon-tile w-9 h-9 shrink-0">
                <FileCheck2
                  className="w-4 h-4 text-accent"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-card font-semibold text-ink truncate">
                  Declaração Anual (DASN-SIMEI)
                </h2>
                <p className="text-aux text-ink3 truncate">
                  Resumo anual obrigatório do faturamento (prazo oficial até 31
                  de maio)
                </p>
              </div>
            </div>
            <StatusChip
              tone={
                decEnviada ? "pos" : dec?.periodoAberto ? "warn" : "neutral"
              }
            >
              {decEnviada
                ? `Ano-base ${dec?.ano} entregue`
                : dec?.periodoAberto
                  ? `Prazo: ${fmtDayMonth(dec.prazo)}`
                  : `Ano-base ${dec?.ano || ano - 1}`}
            </StatusChip>
          </div>

          <div className="rounded-ctl bg-sunken/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-line/60 min-w-0">
            <div className="min-w-0">
              <p className="text-aux text-ink3">
                Faturamento acumulado em {ano} (para a próxima declaração)
              </p>
              <p className="text-card font-semibold text-ink num mt-0.5">
                {money(acumulado)}
              </p>
            </div>
            <span className="text-aux text-ink2">
              Separado por serviços e comércio automaticamente
            </span>
          </div>

          <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
            <span className="text-aux text-ink2">
              {decEnviada
                ? "Declaração registrada como enviada no painel."
                : "Veja os valores prontos para copiar no portal do Simples Nacional."}
            </span>
            <Link to="/declaracao" className="btn btn-secondary btn-sm">
              <span>Acessar Declaração DASN</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </motion.div>

      {/* =====================================================================
          FAIXA 5: Bloco fixo de orientação e contadores (seção 8.11)
         ===================================================================== */}
      <motion.div variants={rise}>
        <FixedOrientationBlock />
      </motion.div>
    </motion.div>
  );
}
