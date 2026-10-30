import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus, FileText, Copy, ExternalLink, Upload, CheckCircle2, ArrowRight, ChevronLeft, FileCode2,
} from 'lucide-react';
import { StatusChip, Banner, EmptyState, Field, ProvisionalNote } from '@/components/ui';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { useStore } from '@/data/store';
import { useToast } from '@/components/Toast';
import { fiscalConfig as cfg } from '@/data/fiscalConfig';
import { readFileText, parseNFSeXML } from '@/lib/parsers';
import { sampleNFSeXML } from '@/data/samples';
import { copyText } from '@/lib/download';
import { maskDoc } from '@/lib/cnpj';
import { maskMoneyInput, moneyInputFromNumber, parseBRNumber, money, onlyDigits } from '@/lib/format';
import { fmtDate, todayISO, monthKeyOf } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function NotasPage({ forceFlow = false }) {
  const { data, derived, registrarNota, salvarCliente, remove } = useStore();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const servicoParam = params.get('servico');
  const importarParam = params.get('importar') === '1';

  const [emFluxo, setEmFluxo] = useState(forceFlow || !!servicoParam || importarParam);
  const [passo, setPasso] = useState(importarParam ? 3 : 1);

  // Filtros da lista
  const [filtroPeriodo, setFiltroPeriodo] = useState('ano');
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroSituacao, setFiltroSituacao] = useState('');

  // Passo 1 e 2 (preparação)
  const [clienteId, setClienteId] = useState('');
  const [novoClienteNome, setNovoClienteNome] = useState('');
  const [novoClienteDoc, setNovoClienteDoc] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valorStr, setValorStr] = useState('');
  const [dataCompetencia, setDataCompetencia] = useState(todayISO());
  const [cidade, setCidade] = useState('São Paulo');
  const [erroFluxo, setErroFluxo] = useState('');

  // Passo 3 (importação / confirmação)
  const [numeroNota, setNumeroNota] = useState('');
  const [registrarReceita, setRegistrarReceita] = useState(true);
  const [lidoDoXml, setLidoDoXml] = useState(false);

  useEffect(() => {
    const abrir = forceFlow || !!servicoParam || importarParam;
    setEmFluxo(abrir);
    if (!abrir) return;
    setErroFluxo('');
    setLidoDoXml(false);
    setRegistrarReceita(true);

    if (servicoParam && data?.servicos) {
      const srv = data.servicos.find((s) => s.id === servicoParam);
      if (srv) {
        setClienteId(srv.clienteId || '');
        setDescricao(srv.titulo || '');
        setValorStr(moneyInputFromNumber(srv.valor));
        setDataCompetencia(todayISO());
        setPasso(1);
        return;
      }
    }
    if (importarParam) {
      setPasso(3);
    } else {
      setPasso(1);
      setClienteId(data?.clientes?.[0]?.id || '');
      setDescricao('');
      setValorStr('');
      setDataCompetencia(todayISO());
      setNumeroNota(String((data?.notas?.length || 90) + 55));
    }
  }, [forceFlow, servicoParam, importarParam, data?.servicos, data?.clientes, data?.notas?.length]);

  if (!data || !derived) return null;

  const { clienteById, mk, ano } = derived;

  const notasFiltradas = data.notas.filter((n) => {
    if (filtroPeriodo === 'mes' && monthKeyOf(n.data) !== mk) return false;
    if (filtroPeriodo === 'ano' && !String(n.data).startsWith(String(ano))) return false;
    if (filtroCliente && n.clienteId !== filtroCliente) return false;
    if (filtroSituacao && n.situacao !== filtroSituacao) return false;
    return true;
  });

  const clienteSelecionado = clienteById[clienteId] || null;

  const avancarPasso1 = (e) => {
    e.preventDefault();
    const val = parseBRNumber(valorStr);
    if (!descricao.trim()) {
      setErroFluxo('Informe a descrição do serviço prestado.');
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      setErroFluxo('Informe o valor do serviço.');
      return;
    }
    if (clienteId === '__novo__' && !novoClienteNome.trim()) {
      setErroFluxo('Informe o nome ou razão social do novo cliente.');
      return;
    }
    if (clienteId === '__novo__') {
      const docDigits = onlyDigits(novoClienteDoc);
      const criado = salvarCliente({
        nome: novoClienteNome.trim(),
        doc: docDigits,
        tipo: docDigits.length > 11 ? 'empresa' : 'pessoa',
        cidade,
      });
      setClienteId(criado.id);
    }
    setErroFluxo('');
    setNumeroNota(String((data.notas?.length || 90) + 55));
    setPasso(2);
  };

  const copiarCampo = async (rotulo, texto) => {
    await copyText(String(texto || ''));
    toast(`${rotulo} copiado`);
  };

  const lerArquivoNota = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setErroFluxo('');
    if (f.name.toLowerCase().endsWith('.xml') || f.type.includes('xml')) {
      try {
        const text = await readFileText(f);
        aplicarXml(text);
      } catch (err) {
        setErroFluxo(err.message || 'Não foi possível ler este XML.');
      }
    } else {
      // PDF: preenche número sugerido e mantém campos para conferência
      setNumeroNota(f.name.replace(/\D/g, '').slice(0, 6) || String((data.notas.length || 90) + 55));
      setLidoDoXml(true);
      toast('Arquivo recebido. Confira o número e o valor abaixo.');
    }
  };

  const aplicarXml = (xmlText) => {
    const parsed = parseNFSeXML(xmlText);
    setNumeroNota(parsed.numero || String((data.notas.length || 90) + 55));
    if (parsed.data) setDataCompetencia(parsed.data);
    if (parsed.valor) setValorStr(moneyInputFromNumber(parsed.valor));
    if (parsed.descricao) setDescricao(parsed.descricao);

    if (parsed.clienteNome || parsed.clienteDoc) {
      const existente = data.clientes.find(
        (c) =>
          (parsed.clienteDoc && onlyDigits(c.doc) === parsed.clienteDoc) ||
          c.nome.toLowerCase() === parsed.clienteNome.toLowerCase(),
      );
      if (existente) {
        setClienteId(existente.id);
      } else if (parsed.clienteNome) {
        const criado = salvarCliente({
          nome: parsed.clienteNome,
          doc: parsed.clienteDoc,
          tipo: parsed.clienteDoc.length > 11 ? 'empresa' : 'pessoa',
          cidade,
        });
        setClienteId(criado.id);
      }
    }
    setLidoDoXml(true);
    setErroFluxo('');
    toast('Dados lidos do XML. Confira abaixo e conclua.');
  };

  const concluirRegistroNota = (e) => {
    e.preventDefault();
    const valor = parseBRNumber(valorStr);
    if (!numeroNota.trim()) {
      setErroFluxo('Informe o número da nota emitida.');
      return;
    }
    if (!Number.isFinite(valor) || valor <= 0) {
      setErroFluxo('Informe o valor da nota.');
      return;
    }
    registrarNota({
      nota: {
        numero: numeroNota.trim(),
        data: dataCompetencia || todayISO(),
        clienteId: clienteId && clienteId !== '__novo__' ? clienteId : null,
        descricao: descricao.trim() || `Serviço prestado (Nota #${numeroNota.trim()})`,
        valor,
      },
      registrarReceita,
      servicoId: servicoParam || null,
      origemRegistro: lidoDoXml ? 'importada' : 'manual',
    });
    toast(
      registrarReceita
        ? 'Nota registrada, receita lançada e limite atualizado.'
        : 'Nota registrada na sua lista.',
    );
    setEmFluxo(false);
    navigate('/notas');
  };

  /* =========================================================================
     FLUXO DE 3 PASSOS (sem o bloco fixo de contadores, conforme seção 6.5/8.11)
     ========================================================================= */
  if (emFluxo) {
    const cli = clienteById[clienteId];
    const valorNum = parseBRNumber(valorStr) || 0;
    const camposFicha = [
      { rotulo: 'Data de competência', valor: fmtDate(dataCompetencia) },
      { rotulo: 'CPF ou CNPJ do tomador (cliente)', valor: cli?.doc ? onlyDigits(cli.doc) : 'Não informado' },
      { rotulo: 'Nome ou razão social do tomador', valor: cli?.nome || novoClienteNome || 'Cliente' },
      { rotulo: 'Município da prestação do serviço', valor: cidade || 'São Paulo' },
      { rotulo: 'Descrição do serviço', valor: descricao },
      { rotulo: 'Valor do serviço (R$)', valor: valorStr || '0,00' },
    ];

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setEmFluxo(false);
              navigate('/notas');
            }}
            className="btn btn-link text-body inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" /> Voltar para Notas fiscais
          </button>
          <span className="text-aux text-ink3 font-medium">Passo {passo} de 3</span>
        </div>

        <div className="card p-6 sm:p-8 space-y-6">
          {/* Barra de passos */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: 1, t: '1. Preparar dados' },
              { n: 2, t: '2. Ficha pronta' },
              { n: 3, t: '3. Importar nota' },
            ].map(({ n, t }) => (
              <button
                key={n}
                type="button"
                onClick={() => { if (n < passo || n === 3) setPasso(n); }}
                className={`py-2 px-3 rounded-ctl text-aux font-medium text-left border transition-colors ${
                  passo === n
                    ? 'border-accent bg-accent-soft/60 text-ink'
                    : passo > n
                    ? 'border-pos/35 bg-pos-soft/40 text-pos'
                    : 'border-line text-ink3'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {passo === 1 && (
            <form onSubmit={avancarPasso1} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-line">
                <div>
                  <h1 className="text-card font-semibold text-ink">Dados para a nota fiscal</h1>
                  <p className="text-aux text-ink3">Organizamos tudo para você copiar rápido no emissor nacional.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPasso(3)}
                  className="btn btn-link text-aux shrink-0"
                >
                  Já emiti a nota, quero só importar →
                </button>
              </div>

              <Field label="Cliente (tomador do serviço)" htmlFor="nf-cli">
                <select id="nf-cli" value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="input">
                  <option value="">Escolher cliente...</option>
                  {data.clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} {c.doc ? `(${maskDoc(c.doc)})` : ''}
                    </option>
                  ))}
                  <option value="__novo__">+ Cadastrar novo cliente agora</option>
                </select>
              </Field>

              {clienteId === '__novo__' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-ctl bg-sunken/60">
                  <Field label="Nome ou razão social" htmlFor="nf-novo-nome">
                    <input
                      id="nf-novo-nome"
                      value={novoClienteNome}
                      onChange={(e) => setNovoClienteNome(e.target.value)}
                      className="input"
                    />
                  </Field>
                  <Field label="CPF ou CNPJ" htmlFor="nf-novo-doc" optional>
                    <input
                      id="nf-novo-doc"
                      value={novoClienteDoc}
                      onChange={(e) => setNovoClienteDoc(maskDoc(e.target.value))}
                      placeholder="000.000.000-00 ou CNPJ"
                      className="input num"
                    />
                  </Field>
                </div>
              )}

              <Field label="Descrição do serviço" htmlFor="nf-desc">
                <textarea
                  id="nf-desc"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Criação de cardápio digital e artes para redes sociais"
                  className="input"
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Valor (R$)" htmlFor="nf-val">
                  <input
                    id="nf-val"
                    inputMode="numeric"
                    value={valorStr}
                    onChange={(e) => setValorStr(maskMoneyInput(e.target.value))}
                    placeholder="0,00"
                    className="input num font-semibold"
                  />
                </Field>
                <Field label="Data de competência" htmlFor="nf-data">
                  <input
                    id="nf-data"
                    type="date"
                    value={dataCompetencia}
                    onChange={(e) => setDataCompetencia(e.target.value)}
                    className="input num"
                  />
                </Field>
                <Field label="Cidade da prestação" htmlFor="nf-cid">
                  <input
                    id="nf-cid"
                    value={cidade}
                    onChange={(e) => setCidade(e.target.value)}
                    className="input"
                  />
                </Field>
              </div>

              {erroFluxo && <p role="alert" className="text-aux text-risk">{erroFluxo}</p>}

              <div className="flex justify-end pt-2">
                <button type="submit" className="btn btn-primary">
                  <span>Ver ficha pronta</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {passo === 2 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-card font-semibold text-ink">Ficha pronta para o emissor nacional</h1>
                <p className="text-aux text-ink3 mt-0.5">
                  Copie cada campo e cole no emissor oficial gratuito. Depois que emitir, avance para importar a nota.
                </p>
              </div>

              <div className="divide-y divide-line border border-line rounded-card">
                {camposFicha.map((c) => (
                  <div key={c.rotulo} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-aux text-ink3">{c.rotulo}</p>
                      <p className="text-body font-medium text-ink break-words">{c.valor}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copiarCampo(c.rotulo, c.valor)}
                      className="btn btn-secondary btn-sm shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copiar
                    </button>
                  </div>
                ))}
              </div>

              <ProvisionalNote>
                Rótulos genéricos dos campos — confirmar o mapeamento exato no Emissor Nacional antes de publicar.
              </ProvisionalNote>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-line">
                <a
                  href={cfg.links.emissorNacional}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  <span>Abrir emissor nacional</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setPasso(1)} className="btn btn-secondary">
                    Editar dados
                  </button>
                  <button type="button" onClick={() => setPasso(3)} className="btn btn-secondary">
                    <span>Já emiti, importar nota</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {passo === 3 && (
            <form onSubmit={concluirRegistroNota} className="space-y-4">
              <div>
                <h1 className="text-card font-semibold text-ink">Importar a nota emitida</h1>
                <p className="text-aux text-ink3 mt-0.5">
                  Envie o arquivo XML ou PDF da nota emitida (lido direto no seu navegador) ou preencha o número e o valor.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  htmlFor="nf-xml"
                  className="card card-hover p-4 border-dashed flex items-center gap-3 cursor-pointer"
                >
                  <div className="icon-tile">
                    <Upload className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-body font-semibold text-ink">Enviar XML ou PDF da nota</p>
                    <p className="text-aux text-ink3">Preenche os dados automaticamente</p>
                  </div>
                  <input id="nf-xml" type="file" accept=".xml,.pdf" onChange={lerArquivoNota} className="sr-only" />
                </label>

                <button
                  type="button"
                  onClick={() => aplicarXml(sampleNFSeXML())}
                  className="card card-hover p-4 text-left flex items-center gap-3"
                >
                  <div className="icon-tile">
                    <FileCode2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-body font-semibold text-ink">Testar com XML de exemplo</p>
                    <p className="text-aux text-ink3">Simula uma NFS-e de R$ 450,00</p>
                  </div>
                </button>
              </div>

              {lidoDoXml && (
                <div className="rounded-ctl bg-pos-soft/80 p-3 flex items-center gap-2 text-aux text-pos font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Dados preenchidos a partir do arquivo. Confira antes de concluir.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Número da nota" htmlFor="nf-num">
                  <input
                    id="nf-num"
                    value={numeroNota}
                    onChange={(e) => setNumeroNota(e.target.value)}
                    placeholder="Ex.: 142"
                    className="input num font-semibold"
                  />
                </Field>
                <Field label="Data de emissão" htmlFor="nf-dt-fim">
                  <input
                    id="nf-dt-fim"
                    type="date"
                    value={dataCompetencia}
                    onChange={(e) => setDataCompetencia(e.target.value)}
                    className="input num"
                  />
                </Field>
                <Field label="Valor (R$)" htmlFor="nf-val-fim">
                  <input
                    id="nf-val-fim"
                    inputMode="numeric"
                    value={valorStr}
                    onChange={(e) => setValorStr(maskMoneyInput(e.target.value))}
                    placeholder="0,00"
                    className="input num font-semibold"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Cliente" htmlFor="nf-cli-fim">
                  <select id="nf-cli-fim" value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="input">
                    <option value="">Sem cliente específico</option>
                    {data.clientes.map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Descrição do serviço" htmlFor="nf-desc-fim">
                  <input
                    id="nf-desc-fim"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="Serviço prestado"
                    className="input"
                  />
                </Field>
              </div>

              {/* Opção marcada por padrão "Registrar como receita" */}
              <label className="flex items-start gap-3 p-3.5 rounded-ctl bg-sunken/70 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={registrarReceita}
                  onChange={(e) => setRegistrarReceita(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-accent"
                />
                <div className="text-aux text-ink2">
                  <strong className="text-ink font-medium">Registrar como receita ({money(valorNum)})</strong>
                  <p className="mt-0.5">
                    Lança automaticamente em Receitas e atualiza o termômetro do limite anual.
                  </p>
                </div>
              </label>

              {erroFluxo && <p role="alert" className="text-aux text-risk">{erroFluxo}</p>}

              <div className="flex items-center justify-between pt-2 border-t border-line">
                <button type="button" onClick={() => setPasso(2)} className="btn btn-secondary">
                  Voltar
                </button>
                <button type="submit" className="btn btn-primary">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Concluir e registrar nota</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  /* =========================================================================
     LISTA DE NOTAS FISCAIS
     ========================================================================= */
  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-aux text-ink3">Principal › Notas fiscais</p>
          <h1 className="text-page font-semibold text-ink mt-0.5">Notas fiscais (NFS-e)</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setPasso(3);
              setEmFluxo(true);
            }}
            className="btn btn-secondary"
          >
            <Upload className="w-4 h-4 text-accent" />
            <span>Importar XML</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPasso(1);
              setEmFluxo(true);
            }}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar nova nota</span>
          </button>
        </div>
      </motion.div>

      <motion.div variants={rise}>
        <Banner tone="info" title="Emissão assistida e gratuita">
          <p>
            A nota é emitida no emissor oficial gratuito do governo. Aqui você prepara os dados e registra o resultado.
          </p>
          <p className="text-aux text-ink3 mt-1">{cfg.textos.obrigatoriedadeNFSe}</p>
        </Banner>
      </motion.div>

      {/* Filtros */}
      <motion.div variants={rise} className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="Período" htmlFor="flt-per">
          <select id="flt-per" value={filtroPeriodo} onChange={(e) => setFiltroPeriodo(e.target.value)} className="input">
            <option value="mes">Este mês</option>
            <option value="ano">Este ano ({ano})</option>
            <option value="todos">Todo o histórico</option>
          </select>
        </Field>
        <Field label="Cliente" htmlFor="flt-cli">
          <select id="flt-cli" value={filtroCliente} onChange={(e) => setFiltroCliente(e.target.value)} className="input">
            <option value="">Todos os clientes</option>
            {data.clientes.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </Field>
        <Field label="Origem do registro" htmlFor="flt-sit">
          <select id="flt-sit" value={filtroSituacao} onChange={(e) => setFiltroSituacao(e.target.value)} className="input">
            <option value="">Todas</option>
            <option value="emitida">Emitidas</option>
          </select>
        </Field>
      </motion.div>

      {/* Lista ou estado vazio */}
      <motion.div variants={rise}>
        {notasFiltradas.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Nenhuma nota registrada neste período"
            description="Prepare os dados para emitir no sistema nacional gratuito ou importe o arquivo XML de uma nota que você já emitiu."
            action={
              <button
                type="button"
                onClick={() => { setPasso(1); setEmFluxo(true); }}
                className="btn btn-primary"
              >
                <Plus className="w-4 h-4" /> Registrar nova nota
              </button>
            }
          />
        ) : (
          <div className="card p-6">
            {/* Tabela desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line text-aux text-ink3">
                    <th className="py-2.5 pr-4 font-medium">Número</th>
                    <th className="py-2.5 px-4 font-medium">Data</th>
                    <th className="py-2.5 px-4 font-medium">Cliente</th>
                    <th className="py-2.5 px-4 font-medium">Serviço</th>
                    <th className="py-2.5 px-4 font-medium text-right">Valor</th>
                    <th className="py-2.5 px-4 font-medium">Situação</th>
                    <th className="py-2.5 pl-4 font-medium text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-body">
                  {notasFiltradas.map((n) => (
                    <tr key={n.id} className="hover:bg-sunken/50">
                      <td className="py-3 pr-4 font-semibold text-ink num">#{n.numero}</td>
                      <td className="py-3 px-4 text-ink2 num">{fmtDate(n.data)}</td>
                      <td className="py-3 px-4 text-ink">{clienteById[n.clienteId]?.nome || 'Cliente'}</td>
                      <td className="py-3 px-4 text-ink2 max-w-xs truncate">{n.descricao}</td>
                      <td className="py-3 px-4 text-right font-semibold text-ink num">{money(n.valor)}</td>
                      <td className="py-3 px-4">
                        <StatusChip tone="pos">
                          Emitida {n.origemRegistro === 'importada' ? '(XML)' : ''}
                        </StatusChip>
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            remove('notas', n.id);
                            toast('Nota removida da lista.');
                          }}
                          className="btn btn-link text-aux text-ink3"
                        >
                          Remover
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cartões no celular */}
            <div className="md:hidden space-y-2.5">
              {notasFiltradas.map((n) => (
                <div key={n.id} className="rounded-ctl bg-sunken/55 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-body font-semibold text-ink num">Nota #{n.numero}</span>
                    <StatusChip tone="pos">Emitida</StatusChip>
                  </div>
                  <p className="text-body text-ink">{clienteById[n.clienteId]?.nome || 'Cliente'} · {n.descricao}</p>
                  <div className="flex items-center justify-between text-aux text-ink2 num pt-1">
                    <span>{fmtDate(n.data)}</span>
                    <strong className="text-ink">{money(n.valor)}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      <motion.div variants={rise}>
        <FixedOrientationBlock />
      </motion.div>
    </motion.div>
  );
}

