import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Gauge, RotateCcw, ShieldCheck } from 'lucide-react';
import { StatusChip, Field, ProvisionalNote } from '@/components/ui';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { projecaoDoAno, zonaDoLimite, ZONAS, receitaMensal } from '@/data/calc';
import { money, pct, maskMoneyInput, moneyInputFromNumber, parseBRNumber } from '@/lib/format';
import { MESES, MESES_CURTOS, fromISO } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

/**
 * Simulador de limite anual (seção 8.9):
 * O usuário informa quanto pretende faturar por mês nos próximos meses e vê a projeção
 * do acumulado até o fim do ano contra o limite, com o mesmo código de cores do termômetro.
 */
export function SimuladorPage({ embedded = false }) {
  const { data, derived } = useStore();
  const { abrirLeadContador } = useUI();

  if (!data || !derived) return null;

  const { hoje, ano, limite, acumulado, projecao: projBase } = derived;
  const mesAtual = fromISO(hoje).getMonth();
  const realizadoPorMes = useMemo(() => receitaMensal(data.receitas, ano), [data.receitas, ano]);

  const [valorPadraoStr, setValorPadraoStr] = useState(() => moneyInputFromNumber(projBase.media || 4800));
  const [ajustesPorMes, setAjustesPorMes] = useState({});

  const valorPadrao = useMemo(() => {
    const n = parseBRNumber(valorPadraoStr);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [valorPadraoStr]);

  const planejado = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) => {
        if (m < mesAtual) return null;
        if (ajustesPorMes[m] !== undefined) return ajustesPorMes[m];
        return valorPadrao;
      }),
    [mesAtual, ajustesPorMes, valorPadrao],
  );

  const sim = useMemo(
    () => projecaoDoAno(data.receitas, data.company, hoje, planejado),
    [data.receitas, data.company, hoje, planejado],
  );

  const pctProjetado = limite.valor ? sim.total / limite.valor : 0;
  const zonaSim = zonaDoLimite(pctProjetado);
  const zonaInfo = ZONAS[zonaSim];
  const barraPct = Math.min(100, Math.round(pctProjetado * 100));
  const sobra = Math.max(0, limite.valor - sim.total);
  const excesso = Math.max(0, sim.total - limite.valor);

  // Quanto ainda pode faturar por mês nos meses restantes sem passar do limite
  const mesesRestantes = Math.max(1, 12 - mesAtual);
  const mediaMaximaSegura = Math.max(0, (limite.valor - acumulado) / mesesRestantes);

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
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
          onClick={() => {
            setValorPadraoStr(moneyInputFromNumber(projBase.media || 4800));
            setAjustesPorMes({});
          }}
          className="btn btn-secondary btn-sm self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Voltar para a média atual
        </button>
      </motion.div>

      <motion.div variants={rise} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controles da simulação (5 colunas) */}
        <section className="lg:col-span-5 card p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-card font-semibold text-ink">Quanto você pretende faturar por mês?</h2>
            <p className="text-aux text-ink3">
              Ajuste o valor mensal esperado de {MESES[mesAtual]} até dezembro.
            </p>
          </div>

          <Field
            label="Faturamento mensal planejado (R$)"
            htmlFor="sim-padrao"
            help={`Para ficar dentro do limite, sua média nos meses restantes pode ser de até ${money(mediaMaximaSegura)}/mês.`}
          >
            <input
              id="sim-padrao"
              inputMode="numeric"
              value={valorPadraoStr}
              onChange={(e) => {
                setValorPadraoStr(maskMoneyInput(e.target.value));
                setAjustesPorMes({});
              }}
              className="input num text-card font-semibold"
            />
          </Field>

          <input
            type="range"
            min="0"
            max="12000"
            step="100"
            value={Math.min(12000, Math.round(valorPadrao))}
            onChange={(e) => {
              setValorPadraoStr(moneyInputFromNumber(Number(e.target.value)));
              setAjustesPorMes({});
            }}
            aria-label="Controle deslizante de faturamento mensal"
            className="w-full accent-accent cursor-pointer"
          />

          {/* Ajuste fino mês a mês para os meses restantes */}
          <div className="pt-3 border-t border-line space-y-2.5">
            <p className="label-caps">Ajustar mês a mês (de {MESES[mesAtual]} a dezembro)</p>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1 scroll-thin">
              {Array.from({ length: 12 - mesAtual }, (_, idx) => {
                const m = mesAtual + idx;
                const val = planejado[m] ?? valorPadrao;
                return (
                  <div key={m} className="flex items-center justify-between gap-3">
                    <label htmlFor={`sim-m-${m}`} className="text-body text-ink2 capitalize">
                      {MESES[m]} {m === mesAtual ? '(mês atual)' : ''}
                    </label>
                    <input
                      id={`sim-m-${m}`}
                      inputMode="numeric"
                      value={moneyInputFromNumber(val)}
                      onChange={(e) => {
                        const n = parseBRNumber(maskMoneyInput(e.target.value)) || 0;
                        setAjustesPorMes((prev) => ({ ...prev, [m]: n }));
                      }}
                      className="input w-36 text-right num py-1 min-h-[36px]"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Termômetro projetado e gráfico mês a mês (7 colunas) */}
        <section className="lg:col-span-7 card p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="icon-tile w-9 h-9">
                <Gauge className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-card font-semibold text-ink">Resultado da simulação em {ano}</h2>
                <p className="text-aux text-ink3 num">
                  Limite do ano: {money(limite.valor)}
                  {limite.proporcional ? ` (${limite.meses} meses ativos)` : ''}
                </p>
              </div>
            </div>
            <StatusChip tone={zonaInfo.tone}>{zonaInfo.label}</StatusChip>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
              <div className="flex items-baseline gap-2">
                <span className="text-stat font-semibold text-ink">
                  <AnimatedNumber value={sim.total} format={money} />
                </span>
                <span className="text-aux text-ink3 num">projetados até dezembro ({pct(pctProjetado)})</span>
              </div>
              <p className="text-aux text-ink2 num">
                {excesso > 0 ? (
                  <strong className="text-risk">Acima do limite em {money(excesso)}</strong>
                ) : (
                  <>Margem livre ao fim do ano: <strong className="text-pos">{money(sobra)}</strong></>
                )}
              </p>
            </div>

            {/* Barra de progresso com as mesmas 3 zonas do termômetro */}
            <div className="relative h-3.5 w-full rounded-full bg-sunken overflow-hidden">
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-surface/90 z-10"
              />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${barraPct}%` }}
                transition={{ duration: 0.45 }}
                className={`h-full rounded-full ${
                  zonaSim === 'segura' ? 'bg-pos' : zonaSim === 'atencao' ? 'bg-warn' : 'bg-risk'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-aux text-ink2 num">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-pos" /> Faixa segura (até {money(limite.valor * 0.8)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-warn" /> Atenção (80% a 100%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-risk" /> Limite ({money(limite.valor)})
              </span>
            </div>
          </div>

          {/* Gráfico dos 12 meses (realizado vs. simulado) */}
          <div className="space-y-2 pt-2">
            <div className="grid grid-cols-12 gap-1.5 items-end h-36 pt-2 border-b border-line">
              {sim.serie.map((val, i) => {
                const maxM = Math.max(10000, ...sim.serie, 1);
                const h = Math.max(4, Math.round((val / maxM) * 116));
                const futuro = i >= mesAtual;
                const estourouAqui = sim.mesEstouro !== null && i >= sim.mesEstouro;
                return (
                  <div
                    key={i}
                    className="flex flex-col items-center gap-1"
                    title={`${MESES[i]}: ${money(val)} (${futuro ? 'simulado' : `realizado: ${money(realizadoPorMes[i])}`})`}
                  >
                    <div className="w-full h-28 flex items-end justify-center">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: h }}
                        transition={{ duration: 0.3 }}
                        className={`w-full max-w-[22px] rounded-t-[4px] ${
                          estourouAqui
                            ? 'bg-risk'
                            : futuro
                            ? 'bg-accent/55 border border-dashed border-accent'
                            : 'bg-pos'
                        }`}
                      />
                    </div>
                    <span className="text-[11px] text-ink3 num">{MESES_CURTOS[i]}</span>
                  </div>
                );
              })}
            </div>
            <p className="text-aux text-ink3">
              Verde: faturamento já registrado · Azul tracejado: meses simulados · Vermelho: meses após ultrapassar o teto.
            </p>
          </div>

          {/* Orientação contextual conforme a faixa */}
          <div
            className={`rounded-ctl p-4 space-y-2 ${
              zonaSim === 'segura'
                ? 'bg-pos-soft/80'
                : zonaSim === 'atencao'
                ? 'bg-warn-soft/85'
                : 'bg-risk-soft/85'
            }`}
          >
            <p className="text-body font-semibold text-ink">
              {zonaSim === 'segura'
                ? 'Dentro da faixa segura'
                : zonaSim === 'atencao'
                ? 'Faixa de atenção (entre 80% e 100% do limite)'
                : `Limite ultrapassado em ${MESES[sim.mesEstouro ?? 11]}`}
            </p>
            <p className="text-body text-ink2">
              {zonaSim === 'segura'
                ? `Com esse planejamento, você fecha ${ano} com ${money(sim.total)} e ainda mantém ${money(sobra)} de folga em relação ao teto.`
                : zonaSim === 'atencao'
                ? 'Você ficará perto do teto anual. Se surgir um serviço grande, vale conversar antes com um contador para planejar o próximo passo.'
                : 'Ultrapassar o limite anual do MEI exige cuidados específicos e acompanhamento contábil para fazer a transição para Microempresa (ME) sem surpresas.'}
            </p>
            {zonaSim !== 'segura' && (
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <ProvisionalNote />
                <button
                  type="button"
                  onClick={() => abrirLeadContador({ motivo: 'limite' })}
                  className="btn btn-primary btn-sm"
                >
                  <ShieldCheck className="w-4 h-4" /> Falar com um contador
                </button>
              </div>
            )}
          </div>
        </section>
      </motion.div>
    </motion.div>
  );
}

