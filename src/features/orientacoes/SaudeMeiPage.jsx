import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CheckCircle2,
  Circle,
  HeartPulse,
  ArrowRight,
  RotateCcw,
  AlertTriangle,
  Clock,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import { StatusChip, ProvisionalNote, ScreenStatus } from '@/components/ui';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { fmtCompetencia } from '@/lib/dates';
import { dur, ease } from '@/lib/motion';

const PESO_GRAVIDADE = { risco: 0, atencao: 1, info: 2 };

export function SaudeMeiPage({ embedded = false, onAbrirObrigacao = null }) {
  const { data, derived, definirOrientacao, marcarChecklist } = useStore();
  const { abrirAssistente, abrirLeadContador, baixarCalendario, abrirRegistrar } = useUI();
  const { toast } = useToast();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [filtro, setFiltro] = useState('todas'); // todas | prioritarias | sugestoes

  const dispensadasKeys = useMemo(
    () =>
      Object.entries(data?.orientacoes || {})
        .filter(([, v]) => v === 'entendi' || v === 'nunca')
        .map(([k]) => k),
    [data?.orientacoes],
  );

  const orientacoesList = derived?.orientacoes;
  const orientacoesOrdenadas = useMemo(() => {
    const list = orientacoesList || [];
    return [...list].sort(
      (a, b) => (PESO_GRAVIDADE[a.gravidade] ?? 3) - (PESO_GRAVIDADE[b.gravidade] ?? 3),
    );
  }, [orientacoesList]);

  const temPrioritarias = useMemo(
    () => orientacoesOrdenadas.some((o) => o.gravidade === 'risco' || o.gravidade === 'atencao'),
    [orientacoesOrdenadas],
  );
  const temSugestoes = useMemo(
    () => orientacoesOrdenadas.some((o) => o.gravidade !== 'risco' && o.gravidade !== 'atencao'),
    [orientacoesOrdenadas],
  );

  const orientacoesFiltradas = useMemo(() => {
    if (filtro === 'prioritarias') {
      return orientacoesOrdenadas.filter((o) => o.gravidade === 'risco' || o.gravidade === 'atencao');
    }
    if (filtro === 'sugestoes') {
      return orientacoesOrdenadas.filter((o) => o.gravidade !== 'risco' && o.gravidade !== 'atencao');
    }
    return orientacoesOrdenadas;
  }, [orientacoesOrdenadas, filtro]);

  if (!data || !derived) return <ScreenStatus loading />;

  const { mk, checklist } = derived;
  const concluidos = checklist.filter((c) => c.feito).length;
  const totalChecklist = checklist.length || 1;
  const ratioChecklist = concluidos / totalChecklist;
  const pctChecklist = Math.round(ratioChecklist * 100);
  const prioritariasCount = orientacoesOrdenadas.filter(
    (o) => o.gravidade === 'risco' || o.gravidade === 'atencao',
  ).length;

  const executarAcao = (acao) => {
    if (!acao) return;
    if (acao.acaoId === 'baixar-calendario') {
      baixarCalendario();
    } else if (acao.acaoId === 'lead-contador') {
      abrirLeadContador({ motivo: 'limite' });
    } else if (acao.to?.startsWith('/assistente/')) {
      abrirAssistente(acao.to.replace('/assistente/', ''));
    } else if (acao.to?.includes('registrar=1')) {
      abrirRegistrar('receita');
    } else if (onAbrirObrigacao && (acao.to === '/das' || acao.to === '/das?aba=guia' || acao.to === '/das?aba=obrigacoes')) {
      onAbrirObrigacao('guia');
    } else if (onAbrirObrigacao && (acao.to === '/declaracao' || acao.to === '/das?aba=declaracao')) {
      onAbrirObrigacao('declaracao');
    } else if (acao.to) {
      navigate(acao.to);
    }
  };

  const atalhoChecklist = (id) => {
    if (id === 'das') {
      return {
        label: 'Abrir guia',
        onClick: () =>
          onAbrirObrigacao ? onAbrirObrigacao('guia') : navigate('/das?aba=guia'),
      };
    }
    if (id === 'receitas') return { label: 'Registrar', onClick: () => abrirRegistrar('receita') };
    if (id === 'despesas') return { label: 'Registrar', onClick: () => abrirRegistrar('despesa') };
    if (id === 'comprovantes') return { label: 'Organizar', onClick: () => navigate('/financeiro') };
    if (id === 'notas') return { label: 'Ver notas', onClick: () => navigate('/notas') };
    return null;
  };

  const restaurarOcultas = () => {
    dispensadasKeys.forEach((k) => definirOrientacao(k, null));
    setFiltro('todas');
    toast('Orientações dispensadas foram restauradas.');
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          {embedded ? (
            <h2 className="text-card font-semibold text-ink">Saúde do MEI</h2>
          ) : (
            <h1 className="text-page font-semibold text-ink mt-0.5">Saúde do MEI</h1>
          )}
          <p className="text-body text-ink2 mt-0.5">
            Boas práticas para manter o negócio organizado, sempre como sugestão e sem bloquear nada.
          </p>
        </div>

        {dispensadasKeys.length > 0 && (
          <button
            type="button"
            onClick={restaurarOcultas}
            className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] self-start sm:self-auto shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="num">Restaurar ocultas ({dispensadasKeys.length})</span>
          </button>
        )}
      </div>

      {/* Faixa de Resumo do Mês */}
      <section className="card auth-neu-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5">
          <p className="text-aux text-ink3">Rotina de {fmtCompetencia(mk)}</p>
          <p className="text-card font-semibold text-ink num mt-0.5">
            <AnimatedNumber value={concluidos} format={(v) => `${Math.round(v)} de ${checklist.length}`} />
          </p>
          <p className="text-aux text-ink3 mt-0.5">
            {concluidos === checklist.length ? 'Todos os hábitos completos' : 'Hábitos mensais concluídos'}
          </p>
        </div>

        <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5">
          <p className="text-aux text-ink3">Pontos de atenção</p>
          <p
            className={`text-card font-semibold num mt-0.5 ${
              prioritariasCount > 0 ? 'text-warn' : 'text-pos'
            }`}
          >
            {prioritariasCount > 0
              ? `${prioritariasCount} ${prioritariasCount === 1 ? 'alerta' : 'alertas'}`
              : 'Nenhum alerta'}
          </p>
          <p className="text-aux text-ink3 mt-0.5">
            {prioritariasCount > 0 ? 'Itens que merecem atenção antes dos prazos' : 'Obrigações principais sob controle'}
          </p>
        </div>

        <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5">
          <p className="text-aux text-ink3">Orientações ativas</p>
          <p className="text-card font-semibold text-ink num mt-0.5">
            <AnimatedNumber value={orientacoesOrdenadas.length} />
          </p>
          <p className="text-aux text-ink3 mt-0.5">Sugestões práticas para o momento do negócio</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Checklist do mês (5 colunas) */}
        <section
          data-tour="saude-checklist-mei"
          className="lg:col-span-5 card auth-neu-card p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-card font-semibold text-ink">Checklist de {fmtCompetencia(mk)}</h3>
              <p className="text-aux text-ink3">Cinco hábitos mensais para trabalhar com tranquilidade.</p>
            </div>
            <StatusChip tone={concluidos === checklist.length ? 'pos' : 'info'} className="num">
              <AnimatedNumber value={pctChecklist} format={(v) => `${Math.round(v)}%`} />
            </StatusChip>
          </div>

          <div
            role="progressbar"
            aria-valuenow={pctChecklist}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso do checklist mensal de ${fmtCompetencia(mk)}`}
            className="h-2.5 w-full rounded-full bg-sunken overflow-hidden"
          >
            <motion.div
              initial={false}
              animate={{ scaleX: ratioChecklist }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease }}
              style={{ transformOrigin: 'left' }}
              className="h-full w-full bg-pos rounded-full"
            />
          </div>

          {concluidos === checklist.length && checklist.length > 0 && (
            <div className="rounded-ctl bg-pos-soft/80 border border-pos/25 px-3.5 py-2.5 flex items-center gap-2 text-aux text-pos font-medium">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Parabéns! Todos os hábitos do mês estão em dia.</span>
            </div>
          )}

          <ul className="divide-y divide-line">
            {checklist.map((item) => {
              const atalho = !item.feito ? atalhoChecklist(item.id) : null;
              const temOverrideManual = data.checklist?.[mk]?.[item.id] !== undefined;
              return (
                <li key={item.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                  <motion.button
                    type="button"
                    aria-pressed={item.feito}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                    onClick={() => marcarChecklist(mk, item.id, !item.feito)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0 min-h-[48px] rounded-ctl px-1.5 -mx-1.5 hover:bg-sunken/50 transition-colors"
                  >
                    {item.feito ? (
                      <CheckCircle2 className="w-5 h-5 text-pos shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-5 h-5 text-ink3 shrink-0" aria-hidden="true" />
                    )}
                    <span className={`text-body leading-snug ${item.feito ? 'text-ink font-medium' : 'text-ink2'}`}>
                      {item.label}
                    </span>
                  </motion.button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {atalho && (
                      <button
                        type="button"
                        onClick={atalho.onClick}
                        className="text-aux font-medium text-accent hover:underline px-2 min-h-[40px] inline-flex items-center"
                      >
                        {atalho.label}
                      </button>
                    )}
                    {temOverrideManual && (
                      <button
                        type="button"
                        onClick={() => marcarChecklist(mk, item.id, undefined)}
                        title="Voltar à verificação automática"
                        className="text-[11px] font-medium text-ink3 hover:text-ink underline px-1.5 min-h-[40px] inline-flex items-center"
                      >
                        Auto
                      </button>
                    )}
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${
                        !temOverrideManual && item.auto
                          ? 'bg-pos-soft text-pos'
                          : item.feito
                            ? 'bg-accent-soft text-accent'
                            : 'bg-sunken text-ink3'
                      }`}
                    >
                      {!temOverrideManual && item.auto ? 'Automático' : item.feito ? 'Marcado' : 'Pendente'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Lista de cartões de orientação ativos (7 colunas) */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-card font-semibold text-ink">Orientações para o seu momento</h3>
              <p aria-live="polite" className="text-aux text-ink3 num">
                {orientacoesOrdenadas.length}{' '}
                {orientacoesOrdenadas.length === 1 ? 'orientação ativa' : 'orientações ativas'}
              </p>
            </div>

            {temPrioritarias && temSugestoes && (
              <div
                className="inline-flex p-1 rounded-ctl page-neu-inset gap-1 self-start sm:self-auto"
                role="group"
                aria-label="Filtrar orientações"
              >
                {[
                  { id: 'todas', label: `Todas (${orientacoesOrdenadas.length})` },
                  { id: 'prioritarias', label: `Atenção (${prioritariasCount})` },
                  { id: 'sugestoes', label: `Dicas (${orientacoesOrdenadas.length - prioritariasCount})` },
                ].map(({ id, label }) => {
                  const ativo = filtro === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => setFiltro(id)}
                      className={`relative px-3 min-h-[40px] rounded-ctl text-aux font-medium transition-colors duration-150 whitespace-nowrap num ${
                        ativo ? 'text-ink font-semibold' : 'text-ink2 hover:text-ink'
                      }`}
                    >
                      {ativo && (
                        <motion.span
                          layoutId={prefersReducedMotion ? undefined : 'saude-filter-pill'}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 420, damping: 32 }
                          }
                          className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {orientacoesFiltradas.length === 0 ? (
            <div className="card auth-neu-card p-8 text-center space-y-3">
              <div className="icon-tile w-10 h-10 mx-auto">
                <HeartPulse className="w-5 h-5" aria-hidden="true" />
              </div>
              <h4 className="text-card font-semibold text-ink">
                {orientacoesOrdenadas.length === 0
                  ? 'Nenhuma orientação pendente'
                  : 'Nenhuma orientação neste filtro'}
              </h4>
              <p className="text-body text-ink2 max-w-md mx-auto">
                {orientacoesOrdenadas.length === 0
                  ? 'Seus registros estão organizados. Novas dicas aparecem aqui conforme você usa a plataforma.'
                  : 'Você pode alternar para "Todas" para visualizar as demais recomendações.'}
              </p>
              {orientacoesOrdenadas.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setFiltro('todas')}
                  className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                >
                  Ver todas as orientações
                </button>
              ) : (
                dispensadasKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={restaurarOcultas}
                    className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Restaurar orientações ocultas</span>
                  </button>
                )
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {orientacoesFiltradas.map((o) => {
                  const tone =
                    o.gravidade === 'risco' ? 'risk' : o.gravidade === 'atencao' ? 'warn' : 'info';
                  const borderAccent =
                    tone === 'risk'
                      ? 'border-l-4 border-l-risk'
                      : tone === 'warn'
                        ? 'border-l-4 border-l-warn'
                        : 'border-l-4 border-l-accent';
                  const BadgeIcon =
                    tone === 'risk' ? AlertTriangle : tone === 'warn' ? Clock : Lightbulb;
                  return (
                    <motion.article
                      key={o.id}
                      layout={!prefersReducedMotion}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.985 }}
                      transition={{ duration: prefersReducedMotion ? 0 : dur.base, ease }}
                      className={`card auth-neu-card p-5 space-y-3 ${borderAccent}`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`w-9 h-9 rounded-ctl inline-flex items-center justify-center shrink-0 mt-0.5 ${
                            tone === 'risk'
                              ? 'bg-risk-soft text-risk'
                              : tone === 'warn'
                                ? 'bg-warn-soft text-warn'
                                : 'bg-accent-soft text-accent'
                          }`}
                        >
                          <BadgeIcon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-card font-semibold text-ink">{o.titulo}</h4>
                            <StatusChip tone={tone}>
                              {tone === 'risk' ? 'Importante' : tone === 'warn' ? 'Atenção' : 'Sugestão'}
                            </StatusChip>
                          </div>
                          <p className="text-body text-ink2 leading-relaxed">{o.texto}</p>
                        </div>
                      </div>

                      {o.provisorio && <ProvisionalNote />}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-line">
                        {o.acao ? (
                          <button
                            type="button"
                            onClick={() => executarAcao(o.acao)}
                            className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] self-start sm:self-auto"
                          >
                            <span>{o.acao.label}</span>
                            <ArrowRight className="w-4 h-4 text-accent" aria-hidden="true" />
                          </button>
                        ) : (
                          <span />
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => definirOrientacao(o.id, 'entendi')}
                            className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                          >
                            Entendi
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              definirOrientacao(`tipo:${o.tipo}`, 'nunca');
                              toast('Esta dica não será mostrada novamente.');
                            }}
                            className="btn btn-ghost btn-sm text-ink3 min-h-[40px]"
                          >
                            Não mostrar mais
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
