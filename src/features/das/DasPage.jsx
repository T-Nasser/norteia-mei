import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Copy, ExternalLink, CheckCircle2, Calendar, Paperclip, Eye, RotateCcw,
  FileCheck2, ArrowRight, HeartPulse, Gauge, ShieldCheck, BookOpen,
  MessageSquare, Building2, CalendarCheck2,
} from 'lucide-react';
import { StatusChip, Banner, Modal, Field } from '@/components/ui';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { DeclaracaoPage } from '@/features/declaracao/DeclaracaoPage';
import { SaudeMeiPage } from '@/features/orientacoes/SaudeMeiPage';
import { SimuladorPage } from '@/features/orientacoes/SimuladorPage';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { composicaoDAS, guiasDoAno, DAS_STATUS } from '@/data/calc';
import { fiscalConfig as cfg } from '@/data/fiscalConfig';
import { repository } from '@/data/repository';
import { maskCNPJ } from '@/lib/cnpj';
import { onlyDigits, money, uid } from '@/lib/format';
import { copyText, downloadBlob } from '@/lib/download';
import { fmtDate, fmtCompetencia, todayISO, yearOf } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function DasPage({ abaInicial = null }) {
  const { data, derived, marcarDasPago, desmarcarDasPago } = useStore();
  const { baixarCalendario, abrirAssistente, abrirLeadContador } = useUI();
  const { toast } = useToast();
  const location = useLocation();

  const [abaAtiva, setAbaAtiva] = useState(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('aba');
    if (['guia', 'declaracao', 'saude', 'simulador', 'auxilio'].includes(q)) return q;
    if (['guia', 'declaracao', 'saude', 'simulador', 'auxilio'].includes(abaInicial)) return abaInicial;
    return 'guia';
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('aba');
    if (['guia', 'declaracao', 'saude', 'simulador', 'auxilio'].includes(q)) {
      setAbaAtiva(q);
    } else if (['guia', 'declaracao', 'saude', 'simulador', 'auxilio'].includes(abaInicial)) {
      setAbaAtiva(abaInicial);
    } else if (location.pathname === '/das') {
      setAbaAtiva('guia');
    }
  }, [abaInicial, location.search, location.pathname]);

  const hoje = derived?.hoje || todayISO();
  const anoAtual = yearOf(hoje);
  const [anoSelecionado, setAnoSelecionado] = useState(anoAtual);

  const guias = useMemo(
    () => (data ? guiasDoAno(anoSelecionado, data.dasPagamentos, data.company, hoje) : []),
    [data, anoSelecionado, hoje],
  );

  const [competenciaKey, setCompetenciaKey] = useState(
    () => derived?.guia?.key || `${anoAtual}-10`,
  );

  const guiaSelecionada = useMemo(
    () => guias.find((g) => g.key === competenciaKey) || guias[guias.length - 1] || null,
    [guias, competenciaKey],
  );

  // Modal "Já paguei"
  const [modalGuia, setModalGuia] = useState(null);
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const [arquivo, setArquivo] = useState(null);
  const [erroModal, setErroModal] = useState('');

  if (!data || !derived) return null;

  const comp = composicaoDAS(data.company?.atividade);
  const cnpjMascara = maskCNPJ(data.company?.cnpj || '');
  const cnpjNumeros = onlyDigits(data.company?.cnpj || '');

  const copiarCnpj = async (comPontuacao = false) => {
    await copyText(comPontuacao ? cnpjMascara : cnpjNumeros);
    toast('CNPJ copiado');
  };

  const abrirModalPagamento = (g) => {
    setModalGuia(g);
    setDataPagamento(hoje);
    setArquivo(null);
    setErroModal('');
  };

  const confirmarPagamento = async (e) => {
    e.preventDefault();
    if (!dataPagamento) {
      setErroModal('Informe a data em que o pagamento foi feito.');
      return;
    }
    let comprovanteId = modalGuia?.comprovanteId || null;
    if (arquivo) {
      if (arquivo.size > cfg.tamanhoMaxComprovanteMB * 1024 * 1024) {
        setErroModal(`O arquivo deve ter no máximo ${cfg.tamanhoMaxComprovanteMB} MB.`);
        return;
      }
      comprovanteId = uid('comp');
      await repository.salvarArquivo(comprovanteId, arquivo);
    }
    marcarDasPago(modalGuia.key, { dataPagamento, comprovanteId });
    toast(`DAS de ${fmtCompetencia(modalGuia.key)} marcado como pago.`);
    setModalGuia(null);
  };

  const verComprovante = async (comprovanteId) => {
    const arq = await repository.obterArquivo(comprovanteId);
    if (!arq?.blob) {
      toast('Comprovante não encontrado neste navegador.', 'warn');
      return;
    }
    downloadBlob(arq.blob, arq.nome || 'comprovante-das', arq.tipo || 'application/octet-stream');
  };

  const statusInfo = guiaSelecionada ? DAS_STATUS[guiaSelecionada.status] || DAS_STATUS.aberta : DAS_STATUS.aberta;
  const { dec, decEnviada, acumulado, guiasAbertas = [], orientacoes = [] } = derived;

  const ABAS_CENTRAL = [
    { id: 'guia', label: 'Guia DAS Mensal', Icon: CalendarCheck2, badge: guiasAbertas.length },
    { id: 'declaracao', label: 'Declaração Anual (DASN)', Icon: FileCheck2 },
    { id: 'saude', label: 'Saúde do MEI', Icon: HeartPulse, badge: orientacoes.length },
    { id: 'simulador', label: 'Simulador de Limite', Icon: Gauge },
    { id: 'auxilio', label: 'Guias & Auxílio MEI', Icon: BookOpen },
  ];

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      {/* Cabeçalho unificado da Central DAS & MEI */}
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-page font-semibold text-ink mt-0.5">Faturamento, DAS & Central do MEI</h1>
          <p className="text-body text-ink2 mt-0.5">
            Suas guias mensais, declaração anual, saúde do negócio, simulador de limite e orientações em um único lugar.
          </p>
        </div>

        {abaAtiva === 'guia' && (
          <div className="flex flex-wrap items-center justify-start sm:justify-end gap-2.5 shrink-0">
            <label htmlFor="das-ano" className="sr-only">Ano</label>
            <select
              id="das-ano"
              value={anoSelecionado}
              onChange={(e) => {
                const y = Number(e.target.value);
                setAnoSelecionado(y);
                setCompetenciaKey(`${y}-01`);
              }}
              className="input w-28 num"
            >
              {[anoAtual, anoAtual - 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            <label htmlFor="das-comp" className="sr-only">Competência</label>
            <select
              id="das-comp"
              value={guiaSelecionada?.key || ''}
              onChange={(e) => setCompetenciaKey(e.target.value)}
              className="input w-48"
            >
              {guias.map((g) => (
                <option key={g.key} value={g.key}>
                  {fmtCompetencia(g.key)}
                </option>
              ))}
            </select>

            {guiaSelecionada && <StatusChip tone={statusInfo.tone}>{statusInfo.label}</StatusChip>}
          </div>
        )}
      </motion.div>

      {/* Navegação por abas internas (unifica DAS, DASN, Saúde do MEI, Simulador e Auxílio) */}
      <motion.div variants={rise} className="overflow-x-auto pb-1 -mx-1 px-1">
        <div className="inline-flex p-1 rounded-ctl bg-sunken gap-1 min-w-max" role="tablist" aria-label="Central do DAS e Apoio ao MEI">
          {ABAS_CENTRAL.map(({ id, label, Icon, badge }) => {
            const ativo = abaAtiva === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => setAbaAtiva(id)}
                className={`px-3.5 py-2 rounded-ctl text-body font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap ${
                  ativo ? 'bg-surface text-ink shadow-sm font-semibold' : 'text-ink2 hover:text-ink'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${ativo ? 'text-accent' : 'text-ink3'}`} />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-[#E86A33]/15 text-[#E86A33] leading-none">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </motion.div>

      {abaAtiva === 'guia' && (
        <div className="space-y-6">
      {/* Banner de atenção quando a guia selecionada está atrasada */}
      {guiaSelecionada?.status === 'atrasada' && (
        <motion.div variants={rise}>
          <Banner
            tone="risk"
            title="Esta guia está atrasada."
            action={
              <a
                href={cfg.links.parcelamento}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <span>Ver opções de parcelamento</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            }
          >
            Gere a guia atualizada no site oficial e pague o quanto antes.
          </Banner>
        </motion.div>
      )}

      {/* Cartão "Guia do mês" + Cartão "Passo a passo para gerar sua guia" */}
      {guiaSelecionada && (
        <motion.div variants={rise} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Guia do mês (5 colunas) */}
          <section
            className={`lg:col-span-5 card p-6 flex flex-col justify-between gap-5 ${
              guiaSelecionada.status === 'aberta' || guiaSelecionada.status === 'atrasada'
                ? 'ring-1 ring-warn/35'
                : ''
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="label-caps">Guia do mês · {fmtCompetencia(guiaSelecionada.key)}</span>
                <StatusChip tone={statusInfo.tone}>{statusInfo.label}</StatusChip>
              </div>

              <div>
                <p className="text-stat font-semibold text-ink num">{money(guiaSelecionada.valor)}</p>
                <p className="text-aux text-ink3 mt-1 num">
                  INSS 5% do salário mínimo ({money(comp.inss)})
                  {comp.icms > 0 ? ` + ICMS ${money(comp.icms)}` : ''}
                  {comp.iss > 0 ? ` + ISS ${money(comp.iss)}` : ''}
                </p>
              </div>

              <div className="rounded-ctl bg-sunken/70 p-3.5 space-y-1 text-aux">
                <div className="flex items-center justify-between">
                  <span className="text-ink3">Vencimento</span>
                  <strong className="text-ink font-semibold num">{fmtDate(guiaSelecionada.vencimento)}</strong>
                </div>
                {guiaSelecionada.pago && (
                  <div className="flex items-center justify-between">
                    <span className="text-ink3">Pago em</span>
                    <strong className="text-pos font-semibold num">{fmtDate(guiaSelecionada.dataPagamento)}</strong>
                  </div>
                )}
              </div>

              <p className="text-aux text-ink3">
                Este é o valor esperado. Confira se a guia gerada no site oficial mostra o mesmo valor.
              </p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-line">
              {guiaSelecionada.pago ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-body font-medium text-pos">
                    <CheckCircle2 className="w-4 h-4" /> Guia marcada como paga
                  </span>
                  <div className="flex items-center gap-2">
                    {guiaSelecionada.comprovanteId && (
                      <button
                        type="button"
                        onClick={() => verComprovante(guiaSelecionada.comprovanteId)}
                        className="btn btn-secondary btn-sm"
                      >
                        <Eye className="w-3.5 h-3.5" /> Comprovante
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => desmarcarDasPago(guiaSelecionada.key)}
                      className="btn btn-ghost btn-sm text-ink3"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Desfazer
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => abrirModalPagamento(guiaSelecionada)}
                  className="btn btn-primary w-full"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Já paguei</span>
                </button>
              )}

              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={baixarCalendario}
                  className="btn btn-secondary btn-sm w-full sm:w-auto"
                >
                  <Calendar className="w-4 h-4 text-accent" />
                  <span>Adicionar ao meu calendário</span>
                </button>
                <span className="text-[11px] text-ink3">
                  Abra o arquivo para adicionar ao calendário que você já usa.
                </span>
              </div>
            </div>
          </section>

          {/* Passo a passo para gerar sua guia (7 colunas — 5 passos numerados) */}
          <section className="lg:col-span-7 card p-6 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-card font-semibold text-ink">Passo a passo para gerar sua guia</h2>
              <p className="text-aux text-ink3 mt-0.5">
                A guia é emitida gratuitamente no portal oficial da Receita Federal (PGMEI).
              </p>
            </div>

            <ol className="space-y-3">
              {/* Passo 1 */}
              <li className="rounded-ctl bg-sunken/55 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-aux font-semibold flex items-center justify-center shrink-0 num">
                    1
                  </span>
                  <div>
                    <p className="text-body font-medium text-ink">Copie o seu CNPJ</p>
                    <p className="text-aux text-ink3 num">
                      {cnpjMascara} ·{' '}
                      <button
                        type="button"
                        onClick={() => copiarCnpj(true)}
                        className="text-accent hover:underline"
                      >
                        Copiar com pontuação
                      </button>
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => copiarCnpj(false)} className="btn btn-secondary btn-sm shrink-0">
                  <Copy className="w-4 h-4" />
                  <span>Copiar meu CNPJ</span>
                </button>
              </li>

              {/* Passo 2 */}
              <li className="rounded-ctl bg-sunken/55 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-aux font-semibold flex items-center justify-center shrink-0 num">
                    2
                  </span>
                  <div>
                    <p className="text-body font-medium text-ink">Abra o PGMEI</p>
                    <p className="text-aux text-ink3">Você vai para o site oficial do governo.</p>
                  </div>
                </div>
                <a
                  href={cfg.links.pgmei}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm shrink-0"
                >
                  <span>Abrir o PGMEI</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </li>

              {/* Passo 3 */}
              <li className="rounded-ctl bg-sunken/55 p-3.5 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-aux font-semibold flex items-center justify-center shrink-0 num">
                  3
                </span>
                <p className="text-body text-ink">
                  No site, cole o CNPJ, resolva a verificação e escolha o ano e o mês ({fmtCompetencia(guiaSelecionada.key)}).
                </p>
              </li>

              {/* Passo 4 */}
              <li className="rounded-ctl bg-sunken/55 p-3.5 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-aux font-semibold flex items-center justify-center shrink-0 num">
                  4
                </span>
                <p className="text-body text-ink">
                  Confira se o valor bate com o previsto aqui (<strong className="num">{money(guiaSelecionada.valor)}</strong>).
                </p>
              </li>

              {/* Passo 5 */}
              <li className="rounded-ctl bg-sunken/55 p-3.5 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-aux font-semibold flex items-center justify-center shrink-0 num">
                  5
                </span>
                <p className="text-body text-ink">
                  Pague pelo seu banco (Pix ou código de barras) e volte para marcar como paga.
                </p>
              </li>
            </ol>
          </section>
        </motion.div>
      )}

      {/* Histórico do ano: tabela no desktop/tablet e lista de cartões no celular */}
      <motion.section variants={rise} className="card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-card font-semibold text-ink">Histórico de {anoSelecionado}</h2>
            <p className="text-aux text-ink3">As 12 competências do ano e a situação de cada guia.</p>
          </div>
        </div>

        {/* Tabela para telas médias e grandes */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line text-aux text-ink3">
                <th className="py-2.5 pr-4 font-medium">Competência</th>
                <th className="py-2.5 px-4 font-medium text-right">Valor</th>
                <th className="py-2.5 px-4 font-medium">Vencimento</th>
                <th className="py-2.5 px-4 font-medium">Situação</th>
                <th className="py-2.5 px-4 font-medium">Data de pagamento</th>
                <th className="py-2.5 pl-4 font-medium text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-body">
              {guias.map((g) => {
                const st = DAS_STATUS[g.status] || DAS_STATUS.aberta;
                return (
                  <tr
                    key={g.key}
                    onClick={() => setCompetenciaKey(g.key)}
                    className={`cursor-pointer hover:bg-sunken/50 transition-colors ${
                      g.key === guiaSelecionada?.key ? 'bg-accent-soft/35' : ''
                    }`}
                  >
                    <td className="py-3 pr-4 font-medium text-ink">{fmtCompetencia(g.key)}</td>
                    <td className="py-3 px-4 text-right num text-ink">{money(g.valor)}</td>
                    <td className="py-3 px-4 num text-ink2">{fmtDate(g.vencimento)}</td>
                    <td className="py-3 px-4">
                      <StatusChip tone={st.tone}>{st.label}</StatusChip>
                    </td>
                    <td className="py-3 px-4 num text-ink2">{g.pago ? fmtDate(g.dataPagamento) : '—'}</td>
                    <td className="py-3 pl-4 text-right" onClick={(e) => e.stopPropagation()}>
                      {g.pago ? (
                        <div className="inline-flex items-center gap-2">
                          {g.comprovanteId && (
                            <button
                              type="button"
                              onClick={() => verComprovante(g.comprovanteId)}
                              className="btn btn-ghost btn-sm"
                            >
                              Comprovante
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => desmarcarDasPago(g.key)}
                            className="btn btn-link text-aux text-ink3"
                          >
                            Desmarcar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => abrirModalPagamento(g)}
                          className="btn btn-secondary btn-sm"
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
          {guias.map((g) => {
            const st = DAS_STATUS[g.status] || DAS_STATUS.aberta;
            return (
              <div key={g.key} className="rounded-ctl bg-sunken/55 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-body font-semibold text-ink">{fmtCompetencia(g.key)}</p>
                  <StatusChip tone={st.tone}>{st.label}</StatusChip>
                </div>
                <div className="flex items-center justify-between text-aux text-ink2 num">
                  <span>Valor: <strong className="text-ink">{money(g.valor)}</strong></span>
                  <span>Vence: {fmtDate(g.vencimento)}</span>
                </div>
                {g.pago ? (
                  <div className="flex items-center justify-between pt-1 border-t border-line/70 text-aux">
                    <span className="text-pos num">Paga em {fmtDate(g.dataPagamento)}</span>
                    <button
                      type="button"
                      onClick={() => desmarcarDasPago(g.key)}
                      className="text-ink3 underline"
                    >
                      Desmarcar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => abrirModalPagamento(g)}
                    className="btn btn-secondary btn-sm w-full"
                  >
                    Marcar como paga
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* =====================================================================
          INDICATIVO E ATALHO PARA A DECLARAÇÃO ANUAL (DASN-SIMEI)
         ===================================================================== */}
      <motion.section variants={rise} className="card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="icon-tile w-10 h-10 shrink-0">
            <FileCheck2 className="w-5 h-5 text-accent" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-card font-semibold text-ink">
                Declaração Anual de Faturamento (DASN-SIMEI)
              </h2>
              <StatusChip tone={decEnviada ? 'pos' : dec?.periodoAberto ? 'warn' : 'info'}>
                {decEnviada
                  ? `Ano-base ${dec?.ano} enviada`
                  : dec?.periodoAberto
                  ? `Prazo aberto até ${fmtDate(dec.prazo)}`
                  : `Ano-base ${dec?.ano || anoAtual - 1}`}
              </StatusChip>
            </div>
            <p className="text-body text-ink2">
              Além do DAS mensal, todo MEI precisa entregar uma vez por ano o resumo do faturamento do ano anterior.{' '}
              <span className="num text-ink3">
                Faturamento acumulado em {anoAtual}: <strong className="text-ink font-semibold">{money(acumulado)}</strong>.
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-end lg:self-center">
          <button
            type="button"
            onClick={() => {
              setAbaAtiva('declaracao');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="btn btn-primary"
          >
            <span>{decEnviada ? 'Ver Declaração DASN' : 'Preparar Declaração DASN'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.section>
        </div>
      )}

      {abaAtiva === 'declaracao' && <DeclaracaoPage embedded />}

      {abaAtiva === 'saude' && <SaudeMeiPage embedded />}

      {abaAtiva === 'simulador' && <SimuladorPage embedded />}

      {abaAtiva === 'auxilio' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Benefícios INSS garantidos pelo DAS */}
            <section className="card p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="icon-tile w-9 h-9">
                    <ShieldCheck className="w-4 h-4 text-pos" />
                  </div>
                  <div>
                    <h2 className="text-card font-semibold text-ink">Seus direitos no INSS pelo DAS</h2>
                    <p className="text-aux text-ink3">Manter o DAS em dia garante proteção previdenciária para você e sua família.</p>
                  </div>
                </div>
                <ul className="space-y-2.5 text-body text-ink2">
                  <li className="rounded-ctl bg-sunken/55 p-3">
                    <strong className="text-ink">Aposentadoria por idade:</strong> 180 contribuições mensais (15 anos) e idade mínima legal.
                  </li>
                  <li className="rounded-ctl bg-sunken/55 p-3">
                    <strong className="text-ink">Auxílio por incapacidade temporária (auxílio-doença):</strong> carência de 12 contribuições em dia.
                  </li>
                  <li className="rounded-ctl bg-sunken/55 p-3">
                    <strong className="text-ink">Salário-maternidade:</strong> carência de 10 contribuições mensais anteriores ao parto/adoção.
                  </li>
                  <li className="rounded-ctl bg-sunken/55 p-3">
                    <strong className="text-ink">Pensão por morte e auxílio-reclusão:</strong> proteção para dependentes sem exigência de carência longa (regras de duração conforme tempo de contribuição).
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => abrirAssistente('inss')}
                className="btn btn-secondary btn-sm self-start"
              >
                <MessageSquare className="w-4 h-4 text-accent" /> Tirar dúvida no Assistente
              </button>
            </section>

            {/* Calendário oficial e regularização de atrasos */}
            <section className="card p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="icon-tile w-9 h-9">
                    <Calendar className="w-4 h-4 text-accent" />
                  </div>
                  <div>
                    <h2 className="text-card font-semibold text-ink">Calendário de obrigações & Regularização</h2>
                    <p className="text-aux text-ink3">Datas fixas que evitam multas e bloqueio do CNPJ.</p>
                  </div>
                </div>
                <ul className="space-y-2.5 text-body text-ink2">
                  <li className="rounded-ctl bg-sunken/55 p-3">
                    <strong className="text-ink">Todo dia 20:</strong> vencimento do DAS mensal (mesmo sem vendas no mês).
                  </li>
                  <li className="rounded-ctl bg-sunken/55 p-3">
                    <strong className="text-ink">Até 31 de maio:</strong> envio obrigatório da Declaração Anual (DASN-SIMEI) do ano anterior.
                  </li>
                  <li className="rounded-ctl bg-sunken/55 p-3">
                    <strong className="text-ink">DAS em atraso ou acumulado?</strong> Você pode emitir as guias atualizadas com juros direto no PGMEI ou parcelar débitos em aberto no portal do Simples Nacional.
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={baixarCalendario} className="btn btn-primary btn-sm">
                  <Calendar className="w-4 h-4" /> Baixar lembretes (.ics)
                </button>
                <a
                  href={cfg.links.parcelamento}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  <span>Regularização oficial</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </section>
          </div>

          {/* Apoio contábil e transição MEI -> ME */}
          <section className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="icon-tile w-10 h-10 shrink-0">
                <Building2 className="w-5 h-5 text-accent" />
              </div>
              <div>
                <h2 className="text-card font-semibold text-ink">Vai faturar perto do teto ou precisa de apoio contábil?</h2>
                <p className="text-body text-ink2 mt-0.5">
                  Consulte contadores parceiros ou simule seu faturamento antes de ultrapassar o limite anual do MEI.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => abrirLeadContador({ motivo: 'auxilio' })}
                className="btn btn-secondary btn-sm"
              >
                Solicitar apoio
              </button>
              <Link to="/contadores" className="btn btn-primary btn-sm">
                Ver contadores <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>
        </div>
      )}

      <motion.div variants={rise}>
        <FixedOrientationBlock />
      </motion.div>

      {/* Janela "Já paguei" */}
      <Modal
        open={!!modalGuia}
        onClose={() => setModalGuia(null)}
        title={modalGuia ? `Marcar DAS de ${fmtCompetencia(modalGuia.key)} como pago` : 'Marcar como pago'}
        subtitle="Guarde a data e, se quiser, o comprovante de pagamento."
      >
        <form onSubmit={confirmarPagamento} className="space-y-4">
          <Field label="Data do pagamento" htmlFor="das-dt-pg" error={erroModal}>
            <input
              id="das-dt-pg"
              type="date"
              required
              value={dataPagamento}
              onChange={(e) => { setDataPagamento(e.target.value); setErroModal(''); }}
              className="input num"
            />
          </Field>

          <Field
            label="Comprovante"
            htmlFor="das-arq"
            optional
            help="Guardado só no seu navegador nesta etapa."
          >
            <label
              htmlFor="das-arq"
              className="btn btn-secondary w-full justify-start cursor-pointer text-ink2 font-normal"
            >
              <Paperclip className="w-4 h-4 text-ink3" />
              <span className="truncate">{arquivo ? arquivo.name : 'Escolher arquivo (PDF ou imagem)'}</span>
              <input
                id="das-arq"
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setArquivo(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalGuia(null)} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Confirmar pagamento
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
}

