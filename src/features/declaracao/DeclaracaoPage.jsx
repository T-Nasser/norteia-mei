import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Copy, ExternalLink, CheckCircle2, Paperclip, Calendar, Eye,
} from 'lucide-react';
import { StatusChip, Banner, Field } from '@/components/ui';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { composicaoDAS, receitasDoAno, somaValores } from '@/data/calc';
import { fiscalConfig as cfg } from '@/data/fiscalConfig';
import { repository } from '@/data/repository';
import { money, uid } from '@/lib/format';
import { copyText } from '@/lib/download';
import { fmtDate, fmtDayMonth, todayISO } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function DeclaracaoPage({ embedded = false }) {
  const { data, derived, salvarDeclaracao } = useStore();
  const { baixarCalendario } = useUI();
  const { toast } = useToast();

  if (!data || !derived) return null;

  const { hoje, ano, dec, decEnviada, diasDeclaracao } = derived;

  const [anoPreparo, setAnoPreparo] = useState(dec.ano);
  const [teveEmpregado, setTeveEmpregado] = useState(false);
  const [arquivoRecibo, setArquivoRecibo] = useState(null);

  const declaracaoDoAno = data.declaracoes.find((d) => d.ano === anoPreparo) || null;
  const lancamentosAno = receitasDoAno(data.receitas, anoPreparo);
  const receitaBruta =
    declaracaoDoAno && lancamentosAno.length === 0
      ? declaracaoDoAno.receitaTotal
      : somaValores(lancamentosAno);

  const compAtiv = composicaoDAS(data.company?.atividade);
  const receitaServicos = compAtiv.regime === 'comercio_industria' ? 0 : receitaBruta;
  const receitaComercioIndustria = compAtiv.regime === 'comercio_industria' ? receitaBruta : 0;

  const copiarResumo = async () => {
    const texto = `Resumo DASN-SIMEI ${anoPreparo}\nReceita bruta (Prestação de serviços): ${money(
      receitaServicos,
    )}\nReceita bruta (Comércio/Indústria): ${money(
      receitaComercioIndustria,
    )}\nTeve empregado contratado em ${anoPreparo}: ${
      teveEmpregado ? 'Sim' : 'Não'
    }`;
    await copyText(texto);
    toast('Resumo da declaração copiado.');
  };

  const marcarComoEnviada = async () => {
    let reciboId = declaracaoDoAno?.reciboId || null;
    if (arquivoRecibo) {
      reciboId = uid('recibo');
      await repository.salvarArquivo(reciboId, arquivoRecibo);
    }
    salvarDeclaracao({
      ano: anoPreparo,
      receitaTotal: receitaBruta,
      teveEmpregado,
      situacao: 'enviada',
      dataEnvio: hoje,
      reciboId,
    });
    setArquivoRecibo(null);
    toast(`Declaração de ${anoPreparo} marcada como enviada.`);
  };

  const verRecibo = async (id) => {
    const arq = await repository.obterArquivo(id);
    if (!arq?.blob) {
      toast('Recibo não encontrado neste navegador.', 'warn');
      return;
    }
    const url = URL.createObjectURL(arq.blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          {embedded ? (
            <h2 className="text-card font-semibold text-ink">Declaração anual (DASN-SIMEI)</h2>
          ) : (
            <h1 className="text-page font-semibold text-ink mt-0.5">Declaração anual (DASN-SIMEI)</h1>
          )}
          <p className="text-body text-ink2 mt-0.5">
            Chegue a maio com todos os valores do ano consolidados e prontos para declarar.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="dasn-ano" className="text-aux text-ink3">Ano-base:</label>
          <select
            id="dasn-ano"
            value={anoPreparo}
            onChange={(e) => setAnoPreparo(Number(e.target.value))}
            className="input w-36 num"
          >
            <option value={ano}>{ano} (em curso)</option>
            <option value={ano - 1}>{ano - 1}</option>
          </select>
        </div>
      </motion.div>

      {/* Faixa de situação */}
      <motion.div variants={rise}>
        <Banner
          tone={declaracaoDoAno?.situacao === 'enviada' ? 'pos' : diasDeclaracao <= 30 ? 'warn' : 'info'}
          title={
            declaracaoDoAno?.situacao === 'enviada'
              ? `Declaração de ${anoPreparo} enviada em ${fmtDate(declaracaoDoAno.dataEnvio)}`
              : `Prazo para declarar ${dec.ano}: até ${fmtDayMonth(dec.prazo)} de ${dec.prazo.slice(0, 4)} (faltam ${diasDeclaracao} dias)`
          }
          action={
            <button type="button" onClick={baixarCalendario} className="btn btn-secondary btn-sm">
              <Calendar className="w-4 h-4 text-accent" /> Lembrar no calendário
            </button>
          }
        >
          A declaração é obrigatória mesmo que você não tenha faturado no ano.
        </Banner>
      </motion.div>

      {/* Os 4 passos da preparação guiada */}
      <motion.div variants={rise} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Passo 1: Conferir lançamentos */}
        <section className="card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="label-caps text-accent">Passo 1 de 4</span>
              <StatusChip tone="info">{lancamentosAno.length} lançamentos</StatusChip>
            </div>
            <h2 className="text-card font-semibold text-ink">Conferir seus lançamentos de {anoPreparo}</h2>
            <p className="text-body text-ink2">
              Somamos todas as receitas registradas em {anoPreparo}. Confira se não faltou nenhuma nota ou recebimento.
            </p>
          </div>

          <div className="rounded-ctl bg-sunken/60 p-4 flex items-center justify-between">
            <div>
              <p className="text-aux text-ink3">Receita total registrada em {anoPreparo}</p>
              <p className="text-stat font-semibold text-ink num mt-0.5">{money(receitaBruta)}</p>
            </div>
            <Link to="/financeiro?aba=receitas" className="btn btn-secondary btn-sm">
              Revisar ou corrigir
            </Link>
          </div>
        </section>

        {/* Passo 2: Resumo para declarar */}
        <section className="card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="label-caps text-accent">Passo 2 de 4</span>
            <h2 className="text-card font-semibold text-ink">Resumo pronto para declarar</h2>
            <p className="text-body text-ink2">
              Estes são os dois campos que o formulário oficial da Receita pede:
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="rounded-ctl bg-sunken/60 p-3.5 flex items-center justify-between">
              <span className="text-body text-ink2">Receita bruta — Prestação de serviços</span>
              <strong className="text-body font-semibold text-ink num">{money(receitaServicos)}</strong>
            </div>
            <div className="rounded-ctl bg-sunken/60 p-3.5 flex items-center justify-between">
              <span className="text-body text-ink2">Receita bruta — Comércio e indústria</span>
              <strong className="text-body font-semibold text-ink num">{money(receitaComercioIndustria)}</strong>
            </div>

            <div className="rounded-ctl bg-sunken/60 p-3.5 flex items-center justify-between gap-3">
              <span className="text-body text-ink">Você teve empregado contratado em {anoPreparo}?</span>
              <div className="inline-flex p-0.5 rounded-ctl bg-surface border border-line">
                <button
                  type="button"
                  onClick={() => setTeveEmpregado(false)}
                  className={`px-3 py-1 rounded text-aux font-medium ${
                    !teveEmpregado ? 'bg-primary text-primary-ink' : 'text-ink2'
                  }`}
                >
                  Não
                </button>
                <button
                  type="button"
                  onClick={() => setTeveEmpregado(true)}
                  className={`px-3 py-1 rounded text-aux font-medium ${
                    teveEmpregado ? 'bg-primary text-primary-ink' : 'text-ink2'
                  }`}
                >
                  Sim
                </button>
              </div>
            </div>
          </div>

          <button type="button" onClick={copiarResumo} className="btn btn-secondary w-full">
            <Copy className="w-4 h-4" /> Copiar resumo para colar
          </button>
        </section>

        {/* Passo 3: Abrir a declaração no site oficial */}
        <section className="card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="label-caps text-accent">Passo 3 de 4</span>
            <h2 className="text-card font-semibold text-ink">Transmitir no site oficial</h2>
            <p className="text-body text-ink2">
              Abra o portal oficial da DASN-SIMEI, informe seu CNPJ, escolha o ano-calendário {anoPreparo} e preencha os valores do resumo ao lado.
            </p>
          </div>

          <a
            href={cfg.links.dasnSimei}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary w-full"
          >
            <span>Abrir a declaração no site oficial</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </section>

        {/* Passo 4: Marcar como enviada */}
        <section className="card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="label-caps text-accent">Passo 4 de 4</span>
            <h2 className="text-card font-semibold text-ink">Guardar confirmação e recibo</h2>
            <p className="text-body text-ink2">
              Depois de enviar no portal oficial, marque como enviada aqui e, se quiser, guarde o recibo em PDF.
            </p>
          </div>

          <Field label="Recibo da declaração" htmlFor="dasn-recibo" optional>
            <label
              htmlFor="dasn-recibo"
              className="btn btn-secondary w-full justify-start cursor-pointer text-ink2 font-normal"
            >
              <Paperclip className="w-4 h-4 text-ink3" />
              <span className="truncate">
                {arquivoRecibo ? arquivoRecibo.name : 'Anexar recibo em PDF ou imagem'}
              </span>
              <input
                id="dasn-recibo"
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setArquivoRecibo(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </Field>

          <button type="button" onClick={marcarComoEnviada} className="btn btn-primary w-full">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {declaracaoDoAno?.situacao === 'enviada'
                ? `Atualizar declaração de ${anoPreparo}`
                : `Marcar declaração de ${anoPreparo} como enviada`}
            </span>
          </button>
        </section>
      </motion.div>

      {/* Histórico de declarações enviadas */}
      <motion.section variants={rise} className="card p-6 space-y-4">
        <div>
          <h2 className="text-card font-semibold text-ink">Histórico de declarações enviadas</h2>
          <p className="text-aux text-ink3">Registro das declarações anuais já concluídas.</p>
        </div>

        {data.declaracoes.length === 0 ? (
          <p className="text-body text-ink3">Nenhuma declaração registrada ainda.</p>
        ) : (
          <div className="divide-y divide-line">
            {data.declaracoes.map((d) => (
              <div key={d.ano} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-body font-semibold text-ink num">Ano-base {d.ano}</p>
                  <p className="text-aux text-ink3 num">
                    Receita declarada: {money(d.receitaTotal)} · Teve empregado: {d.teveEmpregado ? 'Sim' : 'Não'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusChip tone="pos">Enviada em {fmtDate(d.dataEnvio)}</StatusChip>
                  {d.reciboId && (
                    <button
                      type="button"
                      onClick={() => verRecibo(d.reciboId)}
                      className="btn btn-secondary btn-sm"
                    >
                      <Eye className="w-3.5 h-3.5" /> Ver recibo
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.section>

      {!embedded && (
        <motion.div variants={rise}>
          <FixedOrientationBlock />
        </motion.div>
      )}
    </motion.div>
  );
}

