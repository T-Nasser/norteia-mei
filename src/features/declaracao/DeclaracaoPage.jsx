import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  Paperclip,
  Calendar,
  Eye,
  X,
  Info,
} from 'lucide-react';
import { StatusChip, Banner, Field, ScreenStatus } from '@/components/ui';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import {
  composicaoDAS,
  diasAte,
  limiteDoAno,
  receitasDoAno,
  somaValores,
} from '@/data/calc';
import { fiscalConfig as cfg } from '@/data/fiscalConfig';
import { repository } from '@/data/repository';
import { maskCNPJ } from '@/lib/cnpj';
import {
  maskMoneyInput,
  money,
  moneyInputFromNumber,
  onlyDigits,
  parseBRNumber,
  uid,
} from '@/lib/format';
import { copyText, downloadBlob } from '@/lib/download';
import { fmtDate, fmtDayMonth, toISO } from '@/lib/dates';
import { dur, ease } from '@/lib/motion';

function formatarTamanhoArquivo(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function DeclaracaoPage({ embedded = false }) {
  const { data, derived, salvarDeclaracao } = useStore();
  const { baixarCalendario } = useUI();
  const { toast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [anoSelecionado, setAnoSelecionado] = useState(null);
  const [teveEmpregado, setTeveEmpregado] = useState(false);
  const [comercioValorStr, setComercioValorStr] = useState('');
  const [arquivoRecibo, setArquivoRecibo] = useState(null);
  const [erroRecibo, setErroRecibo] = useState('');
  const [copiadoTipo, setCopiadoTipo] = useState(null);
  const [resumoCopiadoUmaVez, setResumoCopiadoUmaVez] = useState(false);
  const [portalAbertoUmaVez, setPortalAbertoUmaVez] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const anoAtual = derived?.ano || Number((derived?.hoje || '').slice(0, 4)) || new Date().getFullYear();
  const anoPreparo = anoSelecionado ?? derived?.dec?.ano ?? (anoAtual - 1);

  const anosDisponiveis = useMemo(() => {
    const set = new Set([anoAtual, anoAtual - 1]);
    for (const d of data?.declaracoes || []) {
      if (Number.isFinite(d.ano)) set.add(d.ano);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [anoAtual, data?.declaracoes]);

  const declaracaoDoAno = useMemo(
    () => (data?.declaracoes || []).find((d) => d.ano === anoPreparo) || null,
    [data?.declaracoes, anoPreparo],
  );

  const declaracoesOrdenadas = useMemo(
    () => [...(data?.declaracoes || [])].sort((a, b) => b.ano - a.ano),
    [data?.declaracoes],
  );

  useEffect(() => {
    setTeveEmpregado(Boolean(declaracaoDoAno?.teveEmpregado));
    setArquivoRecibo(null);
    setErroRecibo('');
    setComercioValorStr(
      Number.isFinite(declaracaoDoAno?.comercioValor) && declaracaoDoAno.comercioValor > 0
        ? moneyInputFromNumber(declaracaoDoAno.comercioValor)
        : '',
    );
  }, [anoPreparo, declaracaoDoAno?.ano, declaracaoDoAno?.comercioValor]);

  const lancamentosAno = useMemo(
    () => (data ? receitasDoAno(data.receitas || [], anoPreparo) : []),
    [data, anoPreparo],
  );

  const receitaBruta = useMemo(() => {
    if (declaracaoDoAno && lancamentosAno.length === 0) {
      return Number(declaracaoDoAno.receitaTotal) || 0;
    }
    return somaValores(lancamentosAno);
  }, [declaracaoDoAno, lancamentosAno]);

  const compAtiv = useMemo(
    () => composicaoDAS(data?.company?.atividade, data?.company?.atividadesSecundarias),
    [data?.company?.atividade, data?.company?.atividadesSecundarias],
  );

  const limiteAnoBase = useMemo(
    () => (data ? limiteDoAno(data.company, anoPreparo) : { valor: cfg.limiteAnual, proporcional: false, meses: 12 }),
    [data, anoPreparo],
  );

  if (!data || !derived) return <ScreenStatus loading />;

  const { hoje } = derived;
  const prazoAnoBase = toISO(
    new Date(anoPreparo + 1, cfg.declaracao.mesPrazo - 1, cfg.declaracao.diaPrazo),
  );
  const diasRestantes = diasAte(prazoAnoBase, hoje);
  const emCurso = anoPreparo >= anoAtual;
  const dentroDoLimite = receitaBruta <= limiteAnoBase.valor;

  const regimeMisto = compAtiv.regime === 'ambos';
  const comercioInformado = regimeMisto ? Math.max(0, parseBRNumber(comercioValorStr) || 0) : 0;
  const receitaComercioIndustria =
    compAtiv.regime === 'comercio_industria'
      ? receitaBruta
      : regimeMisto
        ? Math.min(receitaBruta, comercioInformado)
        : 0;
  const receitaServicos = Math.max(0, receitaBruta - receitaComercioIndustria);

  const cnpjMascara = maskCNPJ(data.company?.cnpj || '');
  const cnpjNumeros = onlyDigits(data.company?.cnpj || '');

  const acionarCopiado = (tipo) => {
    setCopiadoTipo(tipo);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiadoTipo(null), 2200);
  };

  const copiarResumo = async () => {
    const texto = `Resumo DASN-SIMEI ${anoPreparo}\nCNPJ: ${cnpjMascara || 'Não informado'}\nReceita bruta (Prestação de serviços): ${money(
      receitaServicos,
    )}\nReceita bruta (Comércio/Indústria): ${money(
      receitaComercioIndustria,
    )}\nTeve empregado contratado em ${anoPreparo}: ${
      teveEmpregado ? 'Sim' : 'Não'
    }`;
    await copyText(texto);
    setResumoCopiadoUmaVez(true);
    acionarCopiado('resumo');
    toast('Resumo da declaração copiado.');
  };

  const copiarCnpj = async () => {
    await copyText(cnpjNumeros || cnpjMascara);
    acionarCopiado('cnpj');
    toast('CNPJ copiado.');
  };

  const selecionarArquivoRecibo = (e) => {
    const file = e.target.files?.[0] || null;
    e.target.value = '';
    if (!file) return;
    if (file.size > cfg.tamanhoMaxComprovanteMB * 1024 * 1024) {
      setErroRecibo(`O arquivo deve ter no máximo ${cfg.tamanhoMaxComprovanteMB} MB.`);
      setArquivoRecibo(null);
      return;
    }
    setErroRecibo('');
    setArquivoRecibo(file);
  };

  const marcarComoEnviada = async () => {
    let reciboId = declaracaoDoAno?.reciboId || null;
    if (arquivoRecibo) {
      if (arquivoRecibo.size > cfg.tamanhoMaxComprovanteMB * 1024 * 1024) {
        setErroRecibo(`O arquivo deve ter no máximo ${cfg.tamanhoMaxComprovanteMB} MB.`);
        return;
      }
      reciboId = uid('recibo');
      await repository.salvarArquivo(reciboId, arquivoRecibo);
    }
    try {
      await salvarDeclaracao({
        ano: anoPreparo,
        receitaTotal: receitaBruta,
        ...(regimeMisto ? { comercioValor: receitaComercioIndustria } : {}),
        teveEmpregado,
        situacao: 'enviada',
        dataEnvio: hoje,
        reciboId,
      });
      setArquivoRecibo(null);
      setErroRecibo('');
      toast(`Declaração de ${anoPreparo} marcada como enviada.`);
    } catch (err) {
      toast(err?.message || 'Não foi possível salvar a declaração anual.', 'warn');
    }
  };

  const verRecibo = async (id, anoRecibo = anoPreparo) => {
    const arq = await repository.obterArquivo(id);
    if (!arq?.blob) {
      toast('Recibo não encontrado neste navegador. Você pode anexar novamente no Passo 4.', 'warn');
      return;
    }
    downloadBlob(
      arq.blob,
      arq.nome || `recibo-dasn-${anoRecibo}`,
      arq.tipo || 'application/octet-stream',
    );
  };

  let bannerTone = 'info';
  let bannerTitle = `Prazo para declarar ${anoPreparo}: até ${fmtDayMonth(prazoAnoBase)} de ${anoPreparo + 1}`;
  if (declaracaoDoAno?.situacao === 'enviada') {
    bannerTone = 'pos';
    bannerTitle = `Declaração de ${anoPreparo} enviada em ${fmtDate(declaracaoDoAno.dataEnvio)}`;
  } else if (emCurso) {
    bannerTone = 'info';
    bannerTitle = `Ano-base ${anoPreparo} em preparação — entrega oficial até ${fmtDayMonth(prazoAnoBase)} de ${anoPreparo + 1}`;
  } else if (diasRestantes < 0) {
    bannerTone = 'risk';
    bannerTitle = `Prazo de ${anoPreparo} encerrado em ${fmtDate(prazoAnoBase)}`;
  } else {
    bannerTone = diasRestantes <= 30 ? 'warn' : 'info';
    bannerTitle = `Prazo para declarar ${anoPreparo}: até ${fmtDayMonth(prazoAnoBase)} de ${anoPreparo + 1} (faltam ${diasRestantes} ${diasRestantes === 1 ? 'dia' : 'dias'})`;
  }

  const enviada = declaracaoDoAno?.situacao === 'enviada';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          {embedded ? (
            <h2 className="text-card font-semibold text-ink">Declaração anual (DASN-SIMEI)</h2>
          ) : (
            <h1 className="text-page font-semibold text-ink mt-0.5">Declaração anual (DASN-SIMEI)</h1>
          )}
          <p className="text-body text-ink2 mt-0.5">
            Chegue ao prazo oficial com todos os valores do ano consolidados e prontos para declarar.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <label htmlFor="dasn-ano" className="text-aux text-ink3 whitespace-nowrap">
            Ano-base:
          </label>
          <select
            id="dasn-ano"
            value={anoPreparo}
            onChange={(e) => setAnoSelecionado(Number(e.target.value))}
            className="input w-44 min-h-[44px] num"
          >
            {anosDisponiveis.map((y) => (
              <option key={y} value={y}>
                {y} {y === anoAtual ? '(em curso)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Faixa de situação */}
      <div data-tour="dasn-prazo-oficial">
        <Banner
          tone={bannerTone}
          title={bannerTitle}
          action={
            <button
              type="button"
              onClick={baixarCalendario}
              className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
            >
              <Calendar className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Lembrar no calendário</span>
            </button>
          }
        >
          {diasRestantes < 0 && !enviada
            ? 'Você ainda pode transmitir a declaração pelo portal oficial do Simples Nacional com multa mínima por atraso.'
            : 'A declaração anual é obrigatória mesmo que você não tenha faturado no ano.'}
        </Banner>
      </div>

      {/* Os 4 passos da preparação guiada */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Passo 1: Conferir lançamentos */}
        <section className="card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 label-caps text-accent">
                {enviada && <Check className="w-3.5 h-3.5 text-pos" aria-hidden="true" />}
                Passo 1 de 4
              </span>
              <StatusChip tone="info" className="num">
                {lancamentosAno.length} {lancamentosAno.length === 1 ? 'lançamento' : 'lançamentos'}
              </StatusChip>
            </div>
            <h3 className="text-card font-semibold text-ink">Conferir seus lançamentos de {anoPreparo}</h3>
            <p className="text-body text-ink2">
              Somamos todas as receitas registradas em {anoPreparo}. Confira se não faltou nenhuma nota ou recebimento.
            </p>
          </div>

          <div className="space-y-3">
            <div className="rounded-ctl bg-sunken/50 border border-line/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-aux text-ink3">Receita total registrada em {anoPreparo}</p>
                <p className="text-stat font-semibold text-ink mt-0.5">
                  <AnimatedNumber value={receitaBruta} format={money} />
                </p>
              </div>
              <Link
                to="/financeiro?aba=receitas"
                className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] self-start sm:self-center shrink-0"
              >
                Revisar ou corrigir
              </Link>
            </div>

            <div className="flex items-center justify-between gap-2 text-aux num">
              <span className="text-ink3">Teto do ano-base ({money(limiteAnoBase.valor)}):</span>
              <StatusChip tone={dentroDoLimite ? 'pos' : 'risk'}>
                {dentroDoLimite ? 'Dentro do limite MEI' : 'Acima do teto'}
              </StatusChip>
            </div>
          </div>
        </section>

        {/* Passo 2: Resumo para declarar */}
        <section
          data-tour="dasn-resumo-somado"
          className="card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4"
        >
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 label-caps text-accent">
              {(enviada || resumoCopiadoUmaVez) && <Check className="w-3.5 h-3.5 text-pos" aria-hidden="true" />}
              Passo 2 de 4
            </span>
            <h3 className="text-card font-semibold text-ink">Resumo pronto para declarar</h3>
            <p className="text-body text-ink2">
              Estes são os valores pedidos no formulário oficial da Receita Federal:
            </p>
          </div>

          <div className="space-y-2.5">
            {regimeMisto && (
              <div className="rounded-ctl bg-accent-soft/65 border border-accent/25 p-3 space-y-2">
                <p className="text-aux text-ink2 flex items-start gap-2">
                  <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Sua atividade combina comércio e serviços. Se quiser separar quanto veio de vendas de mercadorias em {anoPreparo}, informe abaixo:
                  </span>
                </p>
                <Field
                  label="Parcela de comércio ou indústria (R$)"
                  htmlFor="dasn-comercio-parcela"
                  help="O restante do faturamento vai automaticamente para Prestação de serviços."
                >
                  <input
                    id="dasn-comercio-parcela"
                    inputMode="numeric"
                    value={comercioValorStr}
                    onChange={(e) => setComercioValorStr(maskMoneyInput(e.target.value))}
                    placeholder={moneyInputFromNumber(0)}
                    className="input num min-h-[44px]"
                  />
                </Field>
              </div>
            )}

            <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex items-center justify-between gap-3">
              <span className="text-body text-ink2">Receita bruta — Prestação de serviços</span>
              <strong className="text-body font-semibold text-ink num shrink-0">{money(receitaServicos)}</strong>
            </div>
            <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex items-center justify-between gap-3">
              <span className="text-body text-ink2">Receita bruta — Comércio e indústria</span>
              <strong className="text-body font-semibold text-ink num shrink-0">{money(receitaComercioIndustria)}</strong>
            </div>

            <div className="rounded-ctl bg-sunken/50 border border-line/60 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-body text-ink">Você teve empregado contratado em {anoPreparo}?</span>
              <div
                className="inline-flex p-1 rounded-ctl bg-sunken/90 auth-neu-inset gap-1"
                role="group"
                aria-label={`Empregado contratado em ${anoPreparo}`}
              >
                {[
                  { valor: false, label: 'Não' },
                  { valor: true, label: 'Sim' },
                ].map(({ valor, label }) => {
                  const ativo = teveEmpregado === valor;
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => setTeveEmpregado(valor)}
                      className={`relative px-3.5 min-h-[40px] rounded-[8px] text-aux font-medium transition-colors ${
                        ativo ? 'text-ink font-semibold' : 'text-ink2 hover:text-ink'
                      }`}
                    >
                      {ativo && (
                        <motion.span
                          layoutId={prefersReducedMotion ? undefined : 'dasn-empregado-pill'}
                          transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
                          className="absolute inset-0 rounded-[8px] bg-surface shadow-sm border border-line/70"
                        />
                      )}
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={copiarResumo}
              className="btn btn-secondary auth-neu-btn flex-1 min-h-[44px]"
            >
              {copiadoTipo === 'resumo' ? (
                <Check className="w-4 h-4 text-pos" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copiadoTipo === 'resumo' ? 'Resumo copiado!' : 'Copiar resumo completo'}</span>
            </button>

            {cnpjNumeros && (
              <button
                type="button"
                onClick={copiarCnpj}
                className="btn btn-secondary auth-neu-btn sm:w-auto min-h-[44px]"
              >
                {copiadoTipo === 'cnpj' ? (
                  <Check className="w-4 h-4 text-pos" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{copiadoTipo === 'cnpj' ? 'CNPJ copiado!' : 'Copiar CNPJ'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Passo 3: Abrir a declaração no site oficial */}
        <section className="card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 label-caps text-accent">
              {(enviada || portalAbertoUmaVez) && <Check className="w-3.5 h-3.5 text-pos" aria-hidden="true" />}
              Passo 3 de 4
            </span>
            <h3 className="text-card font-semibold text-ink">Transmitir no site oficial</h3>
            <p className="text-body text-ink2">
              No portal oficial da DASN-SIMEI, preencha os três dados abaixo e envie a declaração:
            </p>
            <ul className="space-y-1.5 text-aux text-ink2">
              <li className="rounded-ctl bg-sunken/50 border border-line/60 px-3 py-2 flex items-center justify-between gap-2">
                <span>1. Seu CNPJ</span>
                <strong className="text-ink num">{cnpjMascara || 'Ver perfil'}</strong>
              </li>
              <li className="rounded-ctl bg-sunken/50 border border-line/60 px-3 py-2 flex items-center justify-between gap-2">
                <span>2. Ano-calendário</span>
                <strong className="text-ink num">{anoPreparo}</strong>
              </li>
              <li className="rounded-ctl bg-sunken/50 border border-line/60 px-3 py-2 flex items-center justify-between gap-2">
                <span>3. {regimeMisto ? 'Serviços / Comércio' : 'Receita total'} + empregado</span>
                <strong className="text-ink num text-right">
                  {regimeMisto
                    ? `${money(receitaServicos)} / ${money(receitaComercioIndustria)}`
                    : money(receitaBruta)}{' '}
                  · {teveEmpregado ? 'Sim' : 'Não'}
                </strong>
              </li>
            </ul>
          </div>

          <a
            href={cfg.links.dasnSimei}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setPortalAbertoUmaVez(true)}
            className="btn btn-primary auth-neu-btn w-full min-h-[44px]"
          >
            <span>Abrir a declaração no site oficial</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </section>

        {/* Passo 4: Marcar como enviada */}
        <section className="card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 label-caps text-accent">
              {enviada && <Check className="w-3.5 h-3.5 text-pos" aria-hidden="true" />}
              Passo 4 de 4
            </span>
            <h3 className="text-card font-semibold text-ink">Guardar confirmação e recibo</h3>
            <p className="text-body text-ink2">
              Depois de transmitir no portal oficial, marque como enviada aqui e, se quiser, guarde o recibo em PDF ou imagem.
            </p>
          </div>

          <div className="space-y-4">
            <Field
              label="Recibo da declaração"
              htmlFor="dasn-recibo"
              optional
              error={erroRecibo}
              help={`Tamanho máximo de ${cfg.tamanhoMaxComprovanteMB} MB · guardado apenas neste navegador.`}
            >
              <div className="flex items-center gap-2">
                <label
                  htmlFor="dasn-recibo"
                  className="btn btn-secondary auth-neu-btn flex-1 min-w-0 justify-start cursor-pointer text-ink2 font-normal min-h-[44px]"
                >
                  <Paperclip className="w-4 h-4 text-ink3 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {arquivoRecibo
                      ? `${arquivoRecibo.name} (${formatarTamanhoArquivo(arquivoRecibo.size)})`
                      : declaracaoDoAno?.reciboId
                        ? 'Substituir recibo já salvo'
                        : 'Anexar recibo em PDF ou imagem'}
                  </span>
                  <input
                    id="dasn-recibo"
                    type="file"
                    accept=".pdf,image/*"
                    onChange={selecionarArquivoRecibo}
                    className="sr-only"
                  />
                </label>

                {arquivoRecibo && (
                  <button
                    type="button"
                    onClick={() => {
                      setArquivoRecibo(null);
                      setErroRecibo('');
                    }}
                    aria-label="Remover recibo selecionado"
                    className="btn btn-secondary auth-neu-btn px-0 min-w-[44px] min-h-[44px] text-ink3 hover:text-risk shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </Field>

            <button
              type="button"
              onClick={marcarComoEnviada}
              className="btn btn-primary auth-neu-btn w-full min-h-[44px]"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {enviada
                  ? `Atualizar declaração de ${anoPreparo}`
                  : `Marcar declaração de ${anoPreparo} como enviada`}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Histórico de declarações enviadas */}
      <section className="card auth-neu-card p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-card font-semibold text-ink">Histórico de declarações enviadas</h3>
          <p className="text-aux text-ink3">Registro das declarações anuais já concluídas.</p>
        </div>

        {declaracoesOrdenadas.length === 0 ? (
          <div className="rounded-ctl bg-sunken/45 border border-line/60 p-5 text-center space-y-1">
            <p className="text-body font-medium text-ink2">Nenhuma declaração registrada ainda</p>
            <p className="text-aux text-ink3">
              Quando você marcar uma declaração como enviada no Passo 4, o histórico e o recibo ficam salvos aqui.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {declaracoesOrdenadas.map((d) => (
              <div
                key={d.ano}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-body font-semibold text-ink num">Ano-base {d.ano}</p>
                  <p className="text-aux text-ink3 num mt-0.5">
                    Receita declarada: {money(d.receitaTotal)} · Teve empregado: {d.teveEmpregado ? 'Sim' : 'Não'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <StatusChip tone="pos" className="num">
                    Enviada em {fmtDate(d.dataEnvio)}
                  </StatusChip>
                  {d.reciboId && (
                    <button
                      type="button"
                      onClick={() => verRecibo(d.reciboId, d.ano)}
                      className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ver recibo</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {!embedded && <FixedOrientationBlock />}
    </div>
  );
}
