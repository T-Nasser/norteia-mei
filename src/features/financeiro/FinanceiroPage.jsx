import { useEffect, useMemo, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus, Upload, Search, Wallet, Paperclip, Edit3, Trash2, CheckCircle2, Receipt,
} from 'lucide-react';
import { StatusChip, EmptyState, Field } from '@/components/ui';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { YearlyBarsChart } from '@/components/Charts';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { SimuladorPage } from '@/features/orientacoes/SimuladorPage';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { repository } from '@/data/repository';
import { ultimosMeses, resultadoMes, doMes } from '@/data/calc';
import { ORIGENS } from '@/data/fiscalConfig';
import { money, normalize, pct } from '@/lib/format';
import { fmtDate, fmtCompetencia, monthKeyOf } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function FinanceiroPage() {
  const { data, derived, salvarReceita, salvarDespesa, remove } = useStore();
  const { abrirRegistrar, setImportarExtratoAberto } = useUI();
  const { toast } = useToast();
  const location = useLocation();

  const [aba, setAba] = useState(() => {
    const a = new URLSearchParams(location.search).get('aba');
    return a === 'receitas' || a === 'despesas' || a === 'resumo' || a === 'simulador'
      ? a
      : 'receitas';
  }); // receitas | despesas | resumo | simulador
  const [busca, setBusca] = useState('');
  const [periodo, setPeriodo] = useState('mes'); // mes | ano | todos
  const [mesRef, setMesRef] = useState(() => {
    const m = new URLSearchParams(location.search).get('mes');
    if (m && /^\d{4}-\d{2}$/.test(m)) return m;
    return derived?.mk || '';
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const a = params.get('aba');
    if (a === 'receitas' || a === 'despesas' || a === 'resumo' || a === 'simulador') setAba(a);
    const m = params.get('mes');
    if (m && /^\d{4}-\d{2}$/.test(m)) setMesRef(m);
    if (params.get('importar') === '1') setImportarExtratoAberto(true);
    if (params.get('registrar')) {
      abrirRegistrar(params.get('registrar') === 'despesa' ? 'despesa' : 'receita');
    }
  }, [location.search, abrirRegistrar, setImportarExtratoAberto]);

  const mesEscolhidoHook = mesRef || derived?.mk || '';
  const despesasList = data?.despesas;
  const despesasPorCategoria = useMemo(() => {
    if (!despesasList || !mesEscolhidoHook) return [];
    const despMes = doMes(despesasList, mesEscolhidoHook);
    const map = {};
    let total = 0;
    for (const d of despMes) {
      const cat = d.categoria || 'Outros';
      map[cat] = (map[cat] || 0) + (Number(d.valor) || 0);
      total += Number(d.valor) || 0;
    }
    return Object.entries(map)
      .map(([categoria, valor]) => ({ categoria, valor, parte: total ? valor / total : 0 }))
      .sort((a, b) => b.valor - a.valor);
  }, [despesasList, mesEscolhidoHook]);

  if (!data || !derived) return null;

  const { hoje, ano, mk, clienteById } = derived;
  const mesEscolhido = mesRef || mk;
  const mesesOpcoes = ultimosMeses(12, hoje);

  const filtrarPorPeriodo = (lista) =>
    lista.filter((item) => {
      if (periodo === 'mes') return monthKeyOf(item.data) === mesEscolhido;
      if (periodo === 'ano') return String(item.data).startsWith(String(ano));
      return true;
    });

  const term = normalize(busca);
  const receitasFiltradas = filtrarPorPeriodo(data.receitas)
    .filter((r) => !term || normalize(`${r.descricao} ${clienteById[r.clienteId]?.nome || ''}`).includes(term))
    .sort((a, b) => (a.data < b.data ? 1 : -1));

  const despesasFiltradas = filtrarPorPeriodo(data.despesas)
    .filter((d) => !term || normalize(`${d.descricao} ${d.categoria || ''}`).includes(term))
    .sort((a, b) => (a.data < b.data ? 1 : -1));

  // Resumo do mês selecionado + série de 12 meses
  const resMes = resultadoMes(data.receitas, data.despesas, mesEscolhido);
  const serie12 = mesesOpcoes.map((m) => ({
    ...m,
    ...resultadoMes(data.receitas, data.despesas, m.key),
  }));

  const abrirComprovante = async (id) => {
    const arq = await repository.obterArquivo(id);
    if (!arq?.blob) {
      toast('Comprovante não encontrado neste navegador.', 'warn');
      return;
    }
    const url = URL.createObjectURL(arq.blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const labelOrigem = (id) => ORIGENS.find((o) => o.id === id)?.label || 'Não informada';

  return (
    <div className="space-y-6">
      {/* Cabeçalho e ações principais ("Importar extrato" ao lado de "Registrar") */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-page font-semibold text-ink mt-0.5">Receitas e despesas</h1>
          <p className="text-body text-ink2 mt-0.5">
            O que entrou, o que saiu e o que sobrou no mês, sem termos contábeis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setImportarExtratoAberto(true)}
            className="btn btn-secondary"
          >
            <Upload className="w-4 h-4 text-accent" />
            <span>Importar extrato</span>
          </button>
          <button
            type="button"
            onClick={() => abrirRegistrar('despesa')}
            className="btn btn-secondary"
          >
            <Plus className="w-4 h-4 text-ink2" />
            <span>Despesa</span>
          </button>
          <button
            type="button"
            onClick={() => abrirRegistrar('receita')}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar venda</span>
          </button>
        </div>
      </div>

      {/* Abas: Receitas | Despesas | Resumo do mês | Simulador de limite */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="overflow-x-auto max-w-full pb-1 -mx-1 px-1">
          <div className="inline-flex p-1 rounded-ctl bg-sunken min-w-max" role="tablist">
            {[
              { id: 'receitas', label: 'Receitas (o que entrou)' },
              { id: 'despesas', label: 'Despesas (o que saiu)' },
              { id: 'resumo', label: 'Resumo do mês' },
              { id: 'simulador', label: 'Simulador de limite' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={aba === t.id}
                onClick={() => setAba(t.id)}
                className={`px-3.5 py-2 rounded-ctl text-body font-medium transition-colors whitespace-nowrap ${
                  aba === t.id ? 'bg-surface text-ink shadow-sm' : 'text-ink2 hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {aba !== 'simulador' && (
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="fin-mes" className="text-aux text-ink3">Mês:</label>
            <select
              id="fin-mes"
              value={mesEscolhido}
              onChange={(e) => setMesRef(e.target.value)}
              className="input w-44"
            >
              {[...mesesOpcoes].reverse().map((m) => (
                <option key={m.key} value={m.key}>
                  {fmtCompetencia(m.key)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {aba === 'simulador' ? (
        <SimuladorPage embedded />
      ) : aba === 'resumo' ? (
        /* ===================================================================
           ABA: RESUMO DO MÊS (números grandes, gráfico de 12 meses e lista ordenada)
           =================================================================== */
        <div key="tab-resumo" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="card p-6 space-y-1">
              <p className="label-caps">O que entrou ({fmtCompetencia(mesEscolhido)})</p>
              <p className="text-stat font-semibold text-pos">
                <AnimatedNumber value={resMes.entradas} format={money} />
              </p>
              <p className="text-aux text-ink3">Receitas registradas no mês</p>
            </div>
            <div className="card p-6 space-y-1">
              <p className="label-caps">O que saiu ({fmtCompetencia(mesEscolhido)})</p>
              <p className="text-stat font-semibold text-ink">
                <AnimatedNumber value={resMes.saidas} format={money} />
              </p>
              <p className="text-aux text-ink3">Despesas registradas no mês</p>
            </div>
            <div className="card p-6 space-y-1">
              <p className="label-caps">O que sobrou (Resultado)</p>
              <p className={`text-stat font-semibold ${resMes.resultado >= 0 ? 'text-ink' : 'text-risk'}`}>
                <AnimatedNumber value={resMes.resultado} format={money} />
              </p>
              <p className="text-aux text-ink3">Entradas menos saídas</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-7 card p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-card font-semibold text-ink">Últimos 12 meses</h2>
                <p className="text-aux text-ink3">Comparação mensal entre o que entrou e o que saiu.</p>
              </div>
              <YearlyBarsChart months={serie12} />
            </section>

            {/* Despesas por categoria em lista ordenada (sem gráfico de pizza) */}
            <section className="lg:col-span-5 card p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-card font-semibold text-ink">Despesas por categoria</h2>
                <p className="text-aux text-ink3">{fmtCompetencia(mesEscolhido)} · Lista ordenada do maior para o menor</p>
              </div>

              {despesasPorCategoria.length === 0 ? (
                <p className="text-body text-ink3 py-8 text-center">
                  Nenhuma despesa registrada neste mês.
                </p>
              ) : (
                <div className="space-y-3 flex-1">
                  {despesasPorCategoria.map((item) => (
                    <div key={item.categoria} className="space-y-1">
                      <div className="flex items-center justify-between text-body">
                        <span className="font-medium text-ink">{item.categoria}</span>
                        <span className="num text-ink2">
                          <strong className="text-ink font-semibold">{money(item.valor)}</strong> ({pct(item.parte)})
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-sunken overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(4, Math.round(item.parte * 100))}%` }}
                          transition={{ duration: 0.4 }}
                          className="h-full bg-accent rounded-full"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        /* ===================================================================
           ABAS: RECEITAS E DESPESAS (busca, filtro por período e lista)
           =================================================================== */
        <div key="tab-lista" className="space-y-4">
          <div className="card p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-8">
              <Field label="Buscar lançamento" htmlFor="fin-busca">
                <div className="relative">
                  <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="fin-busca"
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por descrição, cliente ou categoria..."
                    className="input pl-10"
                  />
                </div>
              </Field>
            </div>
            <div className="sm:col-span-4">
              <Field label="Período" htmlFor="fin-per">
                <select id="fin-per" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="input">
                  <option value="mes">Mês selecionado ({fmtCompetencia(mesEscolhido)})</option>
                  <option value="ano">Todo o ano de {ano}</option>
                  <option value="todos">Todo o histórico</option>
                </select>
              </Field>
            </div>
          </div>

          {aba === 'receitas' ? (
            receitasFiltradas.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="Nenhuma receita encontrada neste período"
                description="Registre o que entrou em poucos toques ou importe o arquivo XML das suas notas fiscais."
                action={
                  <button type="button" onClick={() => abrirRegistrar('receita')} className="btn btn-primary">
                    <Plus className="w-4 h-4" /> Registrar primeira receita
                  </button>
                }
              />
            ) : (
              <div className="card p-6">
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-line text-aux text-ink3">
                        <th className="py-2.5 pr-4 font-medium">Data</th>
                        <th className="py-2.5 px-4 font-medium">Descrição</th>
                        <th className="py-2.5 px-4 font-medium">Cliente</th>
                        <th className="py-2.5 px-4 font-medium">Pagamento</th>
                        <th className="py-2.5 px-4 font-medium">Conta</th>
                        <th className="py-2.5 px-4 font-medium">Situação</th>
                        <th className="py-2.5 px-4 font-medium text-right">Valor</th>
                        <th className="py-2.5 pl-4 font-medium text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-body">
                      {receitasFiltradas.map((r) => (
                        <tr key={r.id} className="hover:bg-sunken/50">
                          <td className="py-3 pr-4 num text-ink2">{fmtDate(r.data)}</td>
                          <td className="py-3 px-4 font-medium text-ink">{r.descricao}</td>
                          <td className="py-3 px-4 text-ink2">{clienteById[r.clienteId]?.nome || '—'}</td>
                          <td className="py-3 px-4 text-aux text-ink2 font-medium">{r.formaPagamento || 'PIX'}</td>
                          <td className="py-3 px-4 text-aux text-ink3">{labelOrigem(r.origem)}</td>
                          <td className="py-3 px-4">
                            {r.situacao === 'recebida' ? (
                              <StatusChip tone="pos">Recebida</StatusChip>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  salvarReceita({ ...r, situacao: 'recebida' });
                                  toast('Marcada como recebida.');
                                }}
                                title="Clique para marcar como recebida"
                              >
                                <StatusChip tone="warn">A receber</StatusChip>
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-pos num">{money(r.valor)}</td>
                          <td className="py-3 pl-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {r.comprovanteId && (
                                <button
                                  type="button"
                                  onClick={() => abrirComprovante(r.comprovanteId)}
                                  aria-label="Ver comprovante"
                                  title="Ver comprovante"
                                  className="p-1.5 text-ink3 hover:text-ink rounded"
                                >
                                  <Paperclip className="w-4 h-4" />
                                </button>
                              )}
                              <Link
                                to={`/notas?novo=1&receitaId=${r.id}`}
                                aria-label="Gerar recibo desta receita"
                                title="Gerar recibo"
                                className="p-1.5 text-ink3 hover:text-pos rounded"
                              >
                                <Receipt className="w-4 h-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => abrirRegistrar('receita', r)}
                                aria-label="Editar receita"
                                title="Editar"
                                className="p-1.5 text-ink3 hover:text-ink rounded"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => { remove('receitas', r.id); toast('Receita removida.'); }}
                                aria-label="Remover receita"
                                title="Remover"
                                className="p-1.5 text-ink3 hover:text-risk rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Lista no celular */}
                <div className="md:hidden space-y-2.5">
                  {receitasFiltradas.map((r) => (
                    <div key={r.id} className="rounded-ctl bg-sunken/55 p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-body font-semibold text-ink">{r.descricao}</p>
                          <p className="text-aux text-ink3">
                            {fmtDate(r.data)} · {r.formaPagamento || 'PIX'} · {clienteById[r.clienteId]?.nome || labelOrigem(r.origem)}
                          </p>
                        </div>
                        <span className="text-body font-semibold text-pos num">{money(r.valor)}</span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-line/60">
                        <StatusChip tone={r.situacao === 'recebida' ? 'pos' : 'warn'}>
                          {r.situacao === 'recebida' ? 'Recebida' : 'A receber'}
                        </StatusChip>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/notas?novo=1&receitaId=${r.id}`}
                            className="btn btn-ghost btn-sm text-pos inline-flex items-center gap-1"
                          >
                            <Receipt className="w-3.5 h-3.5" /> Recibo
                          </Link>
                          {r.situacao === 'a_receber' && (
                            <button
                              type="button"
                              onClick={() => salvarReceita({ ...r, situacao: 'recebida' })}
                              className="btn btn-secondary btn-sm"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Recebi
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => abrirRegistrar('receita', r)}
                            className="btn btn-ghost btn-sm"
                          >
                            Editar
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          ) : despesasFiltradas.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Nenhuma despesa encontrada neste período"
              description="Registre seus gastos do trabalho para saber quanto sobrou de verdade no fim do mês."
              action={
                <button type="button" onClick={() => abrirRegistrar('despesa')} className="btn btn-primary">
                  <Plus className="w-4 h-4" /> Registrar primeira despesa
                </button>
              }
            />
          ) : (
            <div className="card p-6">
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-aux text-ink3">
                      <th className="py-2.5 pr-4 font-medium">Data</th>
                      <th className="py-2.5 px-4 font-medium">Descrição</th>
                      <th className="py-2.5 px-4 font-medium">Categoria</th>
                      <th className="py-2.5 px-4 font-medium">Conta</th>
                      <th className="py-2.5 px-4 font-medium">Situação</th>
                      <th className="py-2.5 px-4 font-medium text-right">Valor</th>
                      <th className="py-2.5 pl-4 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-body">
                    {despesasFiltradas.map((d) => (
                      <tr key={d.id} className="hover:bg-sunken/50">
                        <td className="py-3 pr-4 num text-ink2">{fmtDate(d.data)}</td>
                        <td className="py-3 px-4 font-medium text-ink">{d.descricao}</td>
                        <td className="py-3 px-4 text-ink2">{d.categoria}</td>
                        <td className="py-3 px-4 text-aux text-ink3">{labelOrigem(d.origem)}</td>
                        <td className="py-3 px-4">
                          <StatusChip tone={d.situacao === 'paga' ? 'pos' : 'warn'}>
                            {d.situacao === 'paga' ? 'Paga' : 'A pagar'}
                          </StatusChip>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-ink num">{money(d.valor)}</td>
                        <td className="py-3 pl-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {d.comprovanteId && (
                              <button
                                type="button"
                                onClick={() => abrirComprovante(d.comprovanteId)}
                                aria-label="Ver comprovante"
                                title="Ver comprovante"
                                className="p-1.5 text-ink3 hover:text-ink rounded"
                              >
                                <Paperclip className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => abrirRegistrar('despesa', d)}
                              aria-label="Editar despesa"
                              title="Editar"
                              className="p-1.5 text-ink3 hover:text-ink rounded"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => { remove('despesas', d.id); toast('Despesa removida.'); }}
                              aria-label="Remover despesa"
                              title="Remover"
                              className="p-1.5 text-ink3 hover:text-risk rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Lista no celular */}
              <div className="md:hidden space-y-2.5">
                {despesasFiltradas.map((d) => (
                  <div key={d.id} className="rounded-ctl bg-sunken/55 p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-body font-semibold text-ink">{d.descricao}</p>
                        <p className="text-aux text-ink3">{fmtDate(d.data)} · {d.categoria}</p>
                      </div>
                      <span className="text-body font-semibold text-ink num">{money(d.valor)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-line/60">
                      <StatusChip tone={d.situacao === 'paga' ? 'pos' : 'warn'}>
                        {d.situacao === 'paga' ? 'Paga' : 'A pagar'}
                      </StatusChip>
                      <button
                        type="button"
                        onClick={() => abrirRegistrar('despesa', d)}
                        className="btn btn-ghost btn-sm"
                      >
                        Editar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <FixedOrientationBlock />
    </div>
  );
}

