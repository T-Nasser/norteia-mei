import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, MessageSquare, ChevronLeft, Compass } from 'lucide-react';
import { Drawer, ProvisionalNote } from './ui';
import { useUI } from './UIContext';
import { useStore } from '@/data/store';
import { PERGUNTAS } from '@/data/publicConfig';
import { normalize } from '@/lib/format';
import { useMissions } from '@/features/missoes/MissionsContext';

/**
 * Assistente guiado (seção 8.10): perguntas frequentes e fluxos prontos, sem inteligência artificial.
 * Abre pelo botão Assistente do header.
 */
export function AssistantDrawer() {
  const { assistenteAberto, fecharAssistente } = useUI();
  const { startMission } = useMissions() || {};
  const { data } = useStore();
  const [busca, setBusca] = useState('');
  const [selecionadaId, setSelecionadaId] = useState(null);
  const navigate = useNavigate();

  const open = !!assistenteAberto;

  useEffect(() => {
    if (open) {
      setBusca('');
      setSelecionadaId(typeof assistenteAberto === 'string' ? assistenteAberto : null);
    }
  }, [open, assistenteAberto]);

  const filtradas = useMemo(() => {
    const t = normalize(busca);
    if (!t) return PERGUNTAS;
    return PERGUNTAS.filter((p) => normalize(`${p.pergunta} ${p.palavras} ${p.resposta}`).includes(t));
  }, [busca]);

  const selecionada = useMemo(
    () => PERGUNTAS.find((p) => p.id === selecionadaId) || null,
    [selecionadaId],
  );

  const irPara = (to) => {
    fecharAssistente();
    navigate(to);
  };

  return (
    <Drawer
      open={open}
      onClose={fecharAssistente}
      title="Assistente guiado"
      subtitle="Respostas diretas para as dúvidas do dia a dia do MEI."
    >
      <div className="space-y-5">
        <div className="rounded-card bg-sunken/70 p-4 flex items-start gap-3">
          <div className="icon-tile shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <p className="text-body text-ink2">
            Olá{data?.company?.nome ? `, ${data.company.nome}` : ''}! Escolha um tema abaixo ou busque sua dúvida em linguagem simples.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setSelecionadaId(null);
            }}
            placeholder="Buscar dúvida (ex.: DAS atrasado, emitir nota)..."
            className="input pl-10"
            aria-label="Buscar dúvida nas perguntas existentes"
          />
        </div>

        {selecionada ? (
          <div className="card p-5 space-y-4">
            <button
              type="button"
              onClick={() => setSelecionadaId(null)}
              className="btn btn-link text-aux inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Voltar para todas as perguntas
            </button>
            <h3 className="text-card font-semibold text-ink">{selecionada.pergunta}</h3>
            <p className="text-body text-ink2 leading-relaxed">{selecionada.resposta}</p>
            {selecionada.provisorio && <ProvisionalNote />}
            {(selecionada.acao || selecionada.missaoId) && (
              <div className="pt-1 space-y-2">
                {selecionada.acao && (
                  <button type="button" onClick={() => irPara(selecionada.acao.to)} className="btn btn-primary w-full">
                    <span>{selecionada.acao.label}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                {selecionada.missaoId && startMission && (
                  <button
                    type="button"
                    onClick={() => {
                      fecharAssistente();
                      startMission(selecionada.missaoId);
                    }}
                    className="btn btn-secondary auth-neu-btn w-full min-h-[42px]"
                  >
                    <Compass className="w-4 h-4 text-accent" aria-hidden="true" />
                    <span>Aprender na prática (Iniciar missão)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : filtradas.length === 0 ? (
          <div className="card p-5 space-y-3">
            <p className="text-body text-ink font-medium">
              Não encontrei essa dúvida. Veja os temas abaixo ou fale com um contador.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setBusca('')} className="btn btn-secondary btn-sm">
                Ver todos os temas
              </button>
              <button type="button" onClick={() => irPara('/contadores')} className="btn btn-primary btn-sm">
                Falar com um contador
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="label-caps">Perguntas frequentes</p>
            {filtradas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelecionadaId(p.id)}
                className="w-full text-left card card-hover p-3.5 flex items-center justify-between gap-3"
              >
                <span className="text-body font-medium text-ink">{p.pergunta}</span>
                <ArrowRight className="w-4 h-4 text-ink3 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    </Drawer>
  );
}

