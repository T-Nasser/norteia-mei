import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Gauge, RotateCcw, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { StatusChip, Field, ProvisionalNote, ScreenStatus } from '@/components/ui';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { projecaoDoAno, zonaDoLimite, ZONAS, receitaMensal } from '@/data/calc';
import { fiscalConfig as cfg } from '@/data/fiscalConfig';
import { money, pct, maskMoneyInput, moneyInputFromNumber, parseBRNumber } from '@/lib/format';
import { MESES, MESES_CURTOS, cap, fromISO, todayISO } from '@/lib/dates';
import { dur, ease } from '@/lib/motion';

/**
 * Simulador de limite anual (seção 8.9):
 * O usuário informa quanto pretende faturar por mês nos próximos meses e vê a projeção
 * do acumulado até o fim do ano contra o limite, com o mesmo código de cores do termômetro.
 */
export function SimuladorPage({ embedded = false }) {
  const { data, derived } = useStore();
  const { abrirLeadContador } = useUI();
  const prefersReducedMotion = useReducedMotion();

  const [valorPadraoStr, setValorPadraoStr] = useState(null);
  const [ajustesPorMes, setAjustesPorMes] = useState({});
  const [mesesAbertos, setMesesAbertos] = useState(false);
  const [mesInspecionado, setMesInspecionado] = useState(null);

  const hoje = derived?.hoje || todayISO();
  const ano = derived?.ano || fromISO(hoje).getFullYear();
  const mesAtual = fromISO(hoje).getMonth();
  const projBase = derived?.projecao;
  const receitasList = data?.receitas;

  const realizadoPorMes = useMemo(
    () => (receitasList ? receitaMensal(receitasList, ano) : Array(12).fill(0)),
    [receitasList, ano],
  );

  const valorPadraoExibido = valorPadraoStr ?? moneyInputFromNumber(projBase?.media || 4800);

  const valorPadrao = useMemo(() => {
    const n = parseBRNumber(valorPadraoExibido);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [valorPadraoExibido]);

  const planejado = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) => {
        if (m < mesAtual) return null;
        if (ajustesPorMes[m] !== undefined) return ajustesPorMes[m];
        return valorPadrao;
      }),
    [mesAtual, ajustesPorMes, valorPadrao],
  );

  const sim = useMemo(() => {
    if (!data) {
      return { media: 0, total: 0, serie: Array(12).fill(0), mesEstouro: null, limite: cfg.limiteAnual };
    }
    return projecaoDoAno(data.receitas, data.company, hoje, planejado);
  }, [data, hoje, planejado]);

  const maxM = useMemo(() => Math.max(10000, ...sim.serie, 1), [sim.serie]);

  const acumuladoPorMes = useMemo(() => {
    let acc = 0;
    return sim.serie.map((v) => {
      acc += v;
      return acc;
    });
  }, [sim.serie]);

  const limiteValor = derived?.limite?.valor || cfg.limiteAnual;
  const acumulado = derived?.acumulado || 0;

  // Cálculo exato da média segura alinhado com projecaoDoAno (evita dupla contagem do mês atual)
  const mediaMaximaSegura = useMemo(() => {
    const realizadoAntesMesAtual = realizadoPorMes
      .slice(0, mesAtual)
      .reduce((acc, v) => acc + v, 0);
    const realizadoMesAtual = realizadoPorMes[mesAtual] || 0;
    const mesesRestantes = Math.max(1, 12 - mesAtual);
    const mesesFuturos = Math.max(0, 11 - mesAtual);
    const mediaIncluindoAtual = (limiteValor - realizadoAntesMesAtual) / mesesRestantes;

    if (realizadoMesAtual <= mediaIncluindoAtual) {
      return Math.max(0, mediaIncluindoAtual);
    }
    return mesesFuturos > 0 ? Math.max(0, (limiteValor - acumulado) / mesesFuturos) : 0;
  }, [realizadoPorMes, mesAtual, limiteValor, acumulado]);

  if (!data || !derived) return <ScreenStatus loading />;

  const { limite } = derived;
  const pctAtencao = Math.round(cfg.zonas.atencao * 100);
  const pctProjetado = limite.valor ? sim.total / limite.valor : 0;
  const zonaSim = zonaDoLimite(pctProjetado);
  const zonaInfo = ZONAS[zonaSim];
  const barraScale = Math.min(1, Math.max(0, pctProjetado));
  const sobra = Math.max(0, limite.valor - sim.total);
  const excesso = Math.max(0, sim.total - limite.valor);
  const restanteSimulado = Math.max(0, sim.total - acumulado);
  const mesesRestantesCount = Math.max(1, 12 - mesAtual);
  const customizadosCount = Object.keys(ajustesPorMes).length;

  const sliderMax = Math.max(
    12000,
    Math.ceil((Math.max(mediaMaximaSegura, projBase?.media || 0, valorPadrao, cfg.limiteMensalAbertura) * 1.4) / 500) *
      500,
  );

  const aplicarPadrao = (novoValor) => {
    const limpo = Math.max(0, Math.round(novoValor * 100) / 100);
    setValorPadraoStr(moneyInputFromNumber(limpo));
    setAjustesPorMes({});
  };

  const cenarioMedia = projBase.media || 4800;
  const cenarioSeguro = Math.floor(mediaMaximaSegura);
  const cenarioCrescimento = Math.round((projBase.media || 4000) * 1.2);

  const mesAtivoIdx = mesInspecionado !== null ? mesInspecionado : mesAtual;
  const valInspecionado = sim.serie[mesAtivoIdx] || 0;
  const accInspecionado = acumuladoPorMes[mesAtivoIdx] || 0;
  const pctAccInspecionado = limite.valor ? accInspecionado / limite.valor : 0;
  const ehFuturoInspecionado = mesAtivoIdx >= mesAtual;
  const estourouInspecionado = sim.mesEstouro !== null && mesAtivoIdx >= sim.mesEstouro;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          {embedded ? (
            <h2 className="text-card font-semibold text-ink">Simulador do limite anual</h2>
          ) : (
            <h1 className="text-page font-semibold text-ink mt-0.5">Simulador do limite anual</h1>
          )}
          <p className="text-body text-ink2 mt-0.5">
            Planeje quanto pretende faturar nos próximos meses e veja como ficará seu acumulado até dezembro de {ano}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => aplicarPadrao(cenarioMedia)}
          className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] self-start sm:self-auto shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Voltar para a média atual</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controles da simulação (5 colunas) */}
        <section className="lg:col-span-5 card auth-neu-card p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h3 className="text-card font-semibold text-ink">Quanto pretende faturar por mês?</h3>
            <p className="text-aux text-ink3">
              Ajuste a média mensal esperada de {MESES[mesAtual]} até dezembro.
            </p>
          </div>

          <Field
            label="Faturamento mensal planejado (R$)"
            htmlFor="sim-padrao"
            help={`Para fechar o ano dentro do limite, sua média nos meses restantes pode ser de até ${money(mediaMaximaSegura)}/mês.`}
          >
            <input
              id="sim-padrao"
              inputMode="numeric"
              value={valorPadraoExibido}
              onChange={(e) => {
                setValorPadraoStr(maskMoneyInput(e.target.value));
                setAjustesPorMes({});
              }}
              className="input num text-card font-semibold min-h-[44px]"
            />
          </Field>

          <div className="space-y-1">
            <input
              type="range"
              min="0"
              max={sliderMax}
              step="100"
              value={Math.min(sliderMax, Math.round(valorPadrao))}
              onChange={(e) => {
                setValorPadraoStr(moneyInputFromNumber(Number(e.target.value)));
                setAjustesPorMes({});
              }}
              aria-label="Controle deslizante de faturamento mensal"
              className="norteia-range"
            />
            <div className="flex items-center justify-between text-[11px] text-ink3 num px-0.5">
              <span>{money(0)}</span>
              <span>Seguro: {money(mediaMaximaSegura)}</span>
              <span>{money(sliderMax)}</span>
            </div>
          </div>

          {/* Cenários rápidos em 1 toque */}
          <div className="space-y-2">
            <p className="label-caps">Cenários rápidos</p>
            <div className="flex flex-wrap gap-2">
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                onClick={() => aplicarPadrao(cenarioMedia)}
                className="btn btn-secondary auth-neu-btn btn-sm flex-1 min-w-[96px] min-h-[44px] flex-col py-1.5 h-auto leading-tight"
              >
                <span className="text-[11px] text-ink3">Média atual</span>
                <span className="text-aux font-semibold text-ink num">{money(cenarioMedia)}</span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                onClick={() => aplicarPadrao(cenarioSeguro)}
                className="btn btn-secondary auth-neu-btn btn-sm flex-1 min-w-[96px] min-h-[44px] flex-col py-1.5 h-auto leading-tight"
              >
                <span className="text-[11px] text-pos">Teto seguro</span>
                <span className="text-aux font-semibold text-ink num">{money(cenarioSeguro)}</span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                onClick={() => aplicarPadrao(cenarioCrescimento)}
                className="btn btn-secondary auth-neu-btn btn-sm flex-1 min-w-[96px] min-h-[44px] flex-col py-1.5 h-auto leading-tight"
              >
                <span className="text-[11px] text-accent">Crescer +20%</span>
                <span className="text-aux font-semibold text-ink num">{money(cenarioCrescimento)}</span>
              </motion.button>
            </div>
          </div>

          {/* Ajuste fino mês a mês (colapsável) */}
          <div className="pt-3 border-t border-line space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={mesesAbertos}
                aria-controls="sim-ajuste-mensal"
                onClick={() => setMesesAbertos((v) => !v)}
                className="flex items-center justify-between gap-2 flex-1 min-h-[40px] text-left rounded-ctl px-2 -mx-2 hover:bg-sunken/50 transition-colors"
              >
                <span className="inline-flex items-center gap-2 text-body font-medium text-ink">
                  <SlidersHorizontal className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>Personalizar mês a mês ({mesesRestantesCount})</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  {customizadosCount > 0 && (
                    <span className="num text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent">
                      {customizadosCount} {customizadosCount === 1 ? 'ajustado' : 'ajustados'}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-ink3 transition-transform duration-200 ${
                      mesesAbertos ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {customizadosCount > 0 && (
                <button
                  type="button"
                  onClick={() => setAjustesPorMes({})}
                  className="text-aux text-ink3 hover:text-ink underline shrink-0 min-h-[40px] px-2"
                >
                  Limpar
                </button>
              )}
            </div>

            <AnimatePresence initial={false}>
              {mesesAbertos && (
                <motion.div
                  id="sim-ajuste-mensal"
                  initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : dur.base, ease }}
                  className="overflow-hidden"
                >
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1 scroll-thin pt-1">
                    {Array.from({ length: mesesRestantesCount }, (_, idx) => {
                      const m = mesAtual + idx;
                      const customizado = ajustesPorMes[m] !== undefined;
                      const val = planejado[m] ?? valorPadrao;
                      return (
                        <div key={m} className="flex items-center justify-between gap-3">
                          <label htmlFor={`sim-m-${m}`} className="text-body text-ink2 capitalize truncate">
                            {MESES[m]} {m === mesAtual ? '(atual)' : ''}
                            {customizado && (
                              <span className="ml-1.5 text-[11px] text-accent font-medium">· ajustado</span>
                            )}
                          </label>
                          <input
                            id={`sim-m-${m}`}
                            inputMode="numeric"
                            value={moneyInputFromNumber(val)}
                            onChange={(e) => {
                              const n = parseBRNumber(maskMoneyInput(e.target.value)) || 0;
                              setAjustesPorMes((prev) => ({ ...prev, [m]: n }));
                            }}
                            className="input w-28 sm:w-36 text-right num py-1 min-h-[40px]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Termômetro projetado e gráfico mês a mês (7 colunas) */}
        <section className="lg:col-span-7 card auth-neu-card p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <div className="icon-tile w-10 h-10 shrink-0">
                <Gauge className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-card font-semibold text-ink">Resultado da simulação em {ano}</h3>
                <p className="text-aux text-ink3 num">
                  Limite do ano: {money(limite.valor)}
                  {limite.proporcional ? ` (${limite.meses} meses ativos)` : ''}
                </p>
              </div>
            </div>
            <StatusChip tone={zonaInfo.tone}>{zonaInfo.label}</StatusChip>
          </div>

          {/* 3 mini-KPIs de leitura rápida */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3">
              <p className="text-aux text-ink3">Já registrado</p>
              <p className="text-body font-semibold text-ink num mt-0.5">{money(acumulado)}</p>
            </div>
            <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3">
              <p className="text-aux text-ink3">Restante simulado</p>
              <p className="text-body font-semibold text-ink num mt-0.5">{money(restanteSimulado)}</p>
            </div>
            <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3">
              <p className="text-aux text-ink3">{excesso > 0 ? 'Acima do teto' : 'Margem livre'}</p>
              <p className={`text-body font-semibold num mt-0.5 ${excesso > 0 ? 'text-risk' : 'text-pos'}`}>
                {money(excesso > 0 ? excesso : sobra)}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-stat font-semibold text-ink">
                  <AnimatedNumber value={sim.total} format={money} />
                </span>
                <span className="text-aux text-ink3 num">projetados até dezembro ({pct(pctProjetado)})</span>
              </div>
            </div>

            {/* Barra de progresso GPU-composited com zona dinâmica do fiscalConfig */}
            <div
              role="progressbar"
              aria-valuenow={Math.round(pctProjetado * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Projeção anual de ${ano} em relação ao limite do MEI`}
              className="relative h-3.5 w-full rounded-full bg-sunken overflow-hidden"
            >
              <span
                aria-hidden="true"
                style={{ left: `${pctAtencao}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-surface/95 z-10"
              />
              <motion.div
                initial={false}
                animate={{ scaleX: barraScale }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.4, ease }}
                style={{ transformOrigin: 'left' }}
                className={`h-full w-full rounded-full ${
                  zonaSim === 'segura' ? 'bg-pos' : zonaSim === 'atencao' ? 'bg-warn' : 'bg-risk'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-aux text-ink2 num">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-pos" /> Segura (até {money(limite.valor * cfg.zonas.atencao)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-warn" /> Atenção ({pctAtencao}% a 100%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-risk" /> Teto ({money(limite.valor)})
              </span>
            </div>
          </div>

          {/* Gráfico interativo dos 12 meses (realizado vs. simulado) */}
          <div className="space-y-3 pt-1">
            <div className="overflow-x-auto scroll-thin pb-1 -mx-1 px-1">
              <div className="min-w-[540px] grid grid-cols-12 gap-1.5 items-end h-36 pt-2 border-b border-line">
                {sim.serie.map((val, i) => {
                  const ratio = Math.min(1, Math.max(0.04, val / maxM));
                  const futuro = i >= mesAtual;
                  const estourouAqui = sim.mesEstouro !== null && i >= sim.mesEstouro;
                  const ativo = mesAtivoIdx === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={ativo}
                      aria-label={`${cap(MESES[i])}: ${money(val)}, acumulado ${money(acumuladoPorMes[i])}`}
                      onMouseEnter={() => setMesInspecionado(i)}
                      onFocus={() => setMesInspecionado(i)}
                      onClick={() => setMesInspecionado((prev) => (prev === i ? null : i))}
                      className={`group flex flex-col items-center gap-1 py-1 min-w-[40px] rounded-ctl transition-colors ${
                        ativo ? 'bg-accent-soft/45' : 'hover:bg-sunken/50'
                      }`}
                    >
                      <div className="w-full h-24 flex items-end justify-center px-0.5">
                        <motion.div
                          initial={false}
                          animate={{ scaleY: ratio }}
                          transition={{ duration: prefersReducedMotion ? 0 : 0.28, ease }}
                          style={{ transformOrigin: 'bottom' }}
                          className={`w-full max-w-[22px] h-full rounded-t-[4px] ${
                            estourouAqui
                              ? 'bg-risk'
                              : futuro
                                ? 'bg-accent/55 border border-dashed border-accent'
                                : 'bg-pos'
                          } ${ativo ? 'ring-2 ring-accent/50' : ''}`}
                        />
                      </div>
                      <span
                        className={`text-[11px] num ${
                          ativo ? 'text-ink font-semibold' : 'text-ink3 group-hover:text-ink2'
                        }`}
                      >
                        {MESES_CURTOS[i]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detalhe ao tocar/passar o mouse sobre qualquer mês */}
            <div
              aria-live="polite"
              className="rounded-ctl bg-sunken/50 border border-line/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-aux num"
            >
              <div className="flex items-center gap-2 min-w-0">
                <strong className="text-ink font-semibold capitalize">{MESES[mesAtivoIdx]}</strong>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    estourouInspecionado
                      ? 'bg-risk-soft text-risk'
                      : ehFuturoInspecionado
                        ? 'bg-accent-soft text-accent'
                        : 'bg-pos-soft text-pos'
                  }`}
                >
                  {estourouInspecionado
                    ? 'Acima do teto'
                    : ehFuturoInspecionado
                      ? mesAtivoIdx === mesAtual
                        ? 'Mês atual'
                        : 'Simulado'
                      : 'Realizado'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-ink2">
                <span>
                  Mês: <strong className="text-ink">{money(valInspecionado)}</strong>
                </span>
                <span>
                  Acumulado: <strong className="text-ink">{money(accInspecionado)}</strong> ({pct(pctAccInspecionado)})
                </span>
              </div>
            </div>

            <p className="text-aux text-ink3">
              Verde: já registrado · Azul tracejado: meses simulados · Vermelho: após ultrapassar o teto. Toque em um mês para detalhar.
            </p>
          </div>

          {/* Orientação contextual conforme a faixa */}
          <div
            className={`rounded-ctl p-4 space-y-2 border ${
              zonaSim === 'segura'
                ? 'bg-pos-soft/80 border-pos/25'
                : zonaSim === 'atencao'
                  ? 'bg-warn-soft/85 border-warn/25'
                  : 'bg-risk-soft/85 border-risk/25'
            }`}
          >
            <p className="text-body font-semibold text-ink">
              {zonaSim === 'segura'
                ? 'Dentro da faixa segura'
                : zonaSim === 'atencao'
                  ? `Faixa de atenção (entre ${pctAtencao}% e 100% do limite)`
                  : sim.total <= limite.valor * 1.2
                    ? `Acima do teto em ${MESES[sim.mesEstouro ?? 11]} (faixa de até 20%)`
                    : `Acima da tolerância de 20% em ${MESES[sim.mesEstouro ?? 11]}`}
            </p>
            <p className="text-body text-ink2">
              {zonaSim === 'segura'
                ? `Com esse planejamento, você fecha ${ano} com ${money(sim.total)} e mantém ${money(sobra)} de folga em relação ao teto.`
                : zonaSim === 'atencao'
                  ? 'Você ficará perto do teto anual. Se surgir um serviço grande, vale conversar antes com um contador para planejar o próximo passo.'
                  : sim.total <= limite.valor * 1.2
                    ? `Sua projeção ultrapassa o teto em ${money(excesso)}, mas fica dentro da tolerância de 20% (até ${money(limite.valor * 1.2)}): normalmente envolve pagamento complementar na DASN e transição no ano seguinte. Confirme com um contador.`
                    : `Passar dos 20% acima do teto (${money(limite.valor * 1.2)}) pode gerar desenquadramento retroativo no ano para Microempresa (ME). Converse com um contador antes de fechar novos serviços.`}
            </p>
            {zonaSim !== 'segura' && (
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
                <ProvisionalNote />
                <button
                  type="button"
                  onClick={() => abrirLeadContador({ motivo: 'limite' })}
                  className="btn btn-primary auth-neu-btn btn-sm min-h-[40px]"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Falar com um contador</span>
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
