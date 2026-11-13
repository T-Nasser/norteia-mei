import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2, Circle, HeartPulse, ArrowRight, RotateCcw,
} from 'lucide-react';
import { StatusChip, ProvisionalNote } from '@/components/ui';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { fmtCompetencia } from '@/lib/dates';
import { stagger, rise, listItem } from '@/lib/motion';

export function SaudeMeiPage({ embedded = false }) {
  const { data, derived, definirOrientacao, marcarChecklist } = useStore();
  const { abrirAssistente, abrirLeadContador, baixarCalendario, abrirRegistrar } = useUI();
  const { toast } = useToast();
  const navigate = useNavigate();

  if (!data || !derived) return null;

  const { mk, orientacoes, checklist } = derived;
  const concluidos = checklist.filter((c) => c.feito).length;
  const temDispensadas = Object.keys(data.orientacoes || {}).length > 0;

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
    } else if (acao.to) {
      navigate(acao.to);
    }
  };

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          {embedded ? (
            <h2 className="text-card font-semibold text-ink">Saúde do MEI</h2>
          ) : (
            <h1 className="text-page font-semibold text-ink mt-0.5">Saúde do MEI</h1>
          )}
          <p className="text-body text-ink2 mt-0.5">
            Boas práticas para manter o negócio organizado, sempre como sugestão e sem bloquear nada.
          </p>
        </div>

        {temDispensadas && (
          <button
            type="button"
            onClick={() => {
              Object.keys(data.orientacoes || {}).forEach((k) => definirOrientacao(k, null));
              toast('Orientações dispensadas foram restauradas.');
            }}
            className="btn btn-secondary btn-sm self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restaurar orientações ocultas
          </button>
        )}
      </motion.div>

      <motion.div variants={rise} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Checklist do mês (5 itens com marcação) */}
        <section className="lg:col-span-5 card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-card font-semibold text-ink">Checklist de {fmtCompetencia(mk)}</h2>
              <p className="text-aux text-ink3">Cinco hábitos mensais para ficar tranquilo.</p>
            </div>
            <StatusChip tone={concluidos === checklist.length ? 'pos' : 'info'}>
              {concluidos} de {checklist.length}
            </StatusChip>
          </div>

          <div className="h-2 w-full rounded-full bg-sunken overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(concluidos / checklist.length) * 100}%` }}
              transition={{ duration: 0.4 }}
              className="h-full bg-pos rounded-full"
            />
          </div>

          <ul className="divide-y divide-line">
            {checklist.map((item) => (
              <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => marcarChecklist(mk, item.id, !item.feito)}
                  className="flex items-center gap-3 text-left flex-1"
                >
                  {item.feito ? (
                    <CheckCircle2 className="w-5 h-5 text-pos shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-ink3 shrink-0" />
                  )}
                  <span className={`text-body ${item.feito ? 'text-ink font-medium' : 'text-ink2'}`}>
                    {item.label}
                  </span>
                </button>
                <span className="text-aux text-ink3">
                  {item.auto ? 'Automático' : item.feito ? 'Marcado' : 'Pendente'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Lista de cartões de orientação ativos */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-card font-semibold text-ink">Orientações para o seu momento</h2>
            <span className="text-aux text-ink3">{orientacoes.length} ativas</span>
          </div>

          {orientacoes.length === 0 ? (
            <div className="card p-8 text-center space-y-2">
              <div className="icon-tile w-10 h-10 mx-auto">
                <HeartPulse className="w-5 h-5" />
              </div>
              <h3 className="text-card font-semibold text-ink">Nenhuma orientação pendente</h3>
              <p className="text-body text-ink2">
                Seus registros estão organizados. Novas dicas aparecem aqui conforme você usa a plataforma.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {orientacoes.map((o) => {
                  const tone =
                    o.gravidade === 'risco' ? 'risk' : o.gravidade === 'atencao' ? 'warn' : 'info';
                  return (
                    <motion.div
                      key={o.id}
                      layout
                      variants={listItem}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="card p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-card font-semibold text-ink">{o.titulo}</h3>
                            <StatusChip tone={tone}>
                              {tone === 'risk' ? 'Importante' : tone === 'warn' ? 'Atenção' : 'Sugestão'}
                            </StatusChip>
                          </div>
                          <p className="text-body text-ink2 leading-relaxed">{o.texto}</p>
                        </div>
                      </div>

                      {o.provisorio && <ProvisionalNote />}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
                        {o.acao ? (
                          <button
                            type="button"
                            onClick={() => executarAcao(o.acao)}
                            className="btn btn-link text-body inline-flex items-center gap-1"
                          >
                            <span>{o.acao.label}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <span />
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => definirOrientacao(o.id, 'entendi')}
                            className="btn btn-secondary btn-sm"
                          >
                            Entendi
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              definirOrientacao(`tipo:${o.tipo}`, 'nunca');
                              toast('Esta dica não será mostrada novamente.');
                            }}
                            className="btn btn-ghost btn-sm text-ink3"
                          >
                            Não mostrar mais
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>
      </motion.div>
    </motion.div>
  );
}

