import { useEffect, useMemo, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus, Search, Users, Building2, User, FileText, Briefcase, Edit3, Trash2, Mail, Phone, MapPin, Receipt,
} from 'lucide-react';
import { StatusChip, EmptyState, Drawer, Field } from '@/components/ui';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { STATUS_SERVICO } from '@/data/fiscalConfig';
import { maskDoc } from '@/lib/cnpj';
import { money, normalize, onlyDigits } from '@/lib/format';
import { fmtDate } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function ClientesPage() {
  const { data, derived, salvarCliente, remove } = useStore();
  const { setServicoModal } = useUI();
  const { toast } = useToast();
  const location = useLocation();

  const [aba, setAba] = useState('clientes'); // clientes | servicos
  const [busca, setBusca] = useState('');
  const [selecionadoId, setSelecionadoId] = useState(null);
  const [painelAberto, setPainelAberto] = useState(false);
  const [editando, setEditando] = useState(null);

  // Campos do painel de cadastro
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('pessoa');
  const [doc, setDoc] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cidade, setCidade] = useState('São Paulo');
  const [erro, setErro] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('aba') === 'servicos') setAba('servicos');
    const cId = params.get('cliente');
    if (cId) {
      setAba('clientes');
      setSelecionadoId(cId);
    }
  }, [location.search]);

  const clientesFiltrados = useMemo(() => {
    if (!data) return [];
    const t = normalize(busca);
    return data.clientes.filter(
      (c) => !t || normalize(`${c.nome} ${c.cidade} ${c.doc} ${c.email}`).includes(t),
    );
  }, [data, busca]);

  useEffect(() => {
    if (!selecionadoId && clientesFiltrados.length > 0) {
      setSelecionadoId(clientesFiltrados[0].id);
    }
  }, [clientesFiltrados, selecionadoId]);

  if (!data || !derived) return null;

  const { clienteById } = derived;
  const clienteAtivo = data.clientes.find((c) => c.id === selecionadoId) || null;

  const abrirNovo = () => {
    setEditando(null);
    setNome('');
    setTipo('pessoa');
    setDoc('');
    setEmail('');
    setTelefone('');
    setCidade('São Paulo');
    setErro('');
    setPainelAberto(true);
  };

  const abrirEdicao = (c) => {
    setEditando(c);
    setNome(c.nome || '');
    setTipo(c.tipo || 'pessoa');
    setDoc(maskDoc(c.doc || ''));
    setEmail(c.email || '');
    setTelefone(c.telefone || '');
    setCidade(c.cidade || '');
    setErro('');
    setPainelAberto(true);
  };

  const salvarFormulario = (e) => {
    e.preventDefault();
    if (!nome.trim()) {
      setErro('Informe o nome ou a razão social do cliente.');
      return;
    }
    const digits = onlyDigits(doc);
    const salvo = salvarCliente({
      ...(editando || {}),
      nome: nome.trim(),
      tipo: digits.length > 11 ? 'empresa' : tipo,
      doc: digits,
      email: email.trim(),
      telefone: telefone.trim(),
      cidade: cidade.trim(),
    });
    setSelecionadoId(salvo.id);
    setPainelAberto(false);
    toast(editando ? 'Cliente atualizado.' : 'Cliente cadastrado.');
  };

  // Totais e vínculos do cliente selecionado
  const receitasCliente = clienteAtivo
    ? data.receitas.filter((r) => r.clienteId === clienteAtivo.id)
    : [];
  const totalFaturado = receitasCliente
    .filter((r) => r.situacao === 'recebida')
    .reduce((a, r) => a + (Number(r.valor) || 0), 0);
  const totalAReceber = receitasCliente
    .filter((r) => r.situacao === 'a_receber')
    .reduce((a, r) => a + (Number(r.valor) || 0), 0);
  const servicosCliente = clienteAtivo
    ? data.servicos.filter((s) => s.clienteId === clienteAtivo.id)
    : [];
  const notasCliente = clienteAtivo
    ? data.notas.filter((n) => n.clienteId === clienteAtivo.id)
    : [];
  const recibosCliente = clienteAtivo
    ? (data.recibos || []).filter(
        (r) => r.clienteId === clienteAtivo.id || r.clienteNome?.toLowerCase() === clienteAtivo.nome?.toLowerCase(),
      )
    : [];

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      {/* Cabeçalho */}
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-page font-semibold text-ink mt-0.5">Clientes e serviços</h1>
          <p className="text-body text-ink2 mt-0.5">
            Cadastro simples para organizar orçamentos, entregas e notas fiscais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setServicoModal('novo')}
            className="btn btn-secondary"
          >
            <Briefcase className="w-4 h-4 text-accent" />
            <span>Novo serviço ou orçamento</span>
          </button>
          <button type="button" onClick={abrirNovo} className="btn btn-primary">
            <Plus className="w-4 h-4" />
            <span>Novo cliente</span>
          </button>
        </div>
      </motion.div>

      {/* Seletor entre Clientes e Quadro de serviços em andamento */}
      <motion.div variants={rise} className="inline-flex p-1 rounded-ctl bg-sunken" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'clientes'}
          onClick={() => setAba('clientes')}
          className={`px-3.5 py-2 rounded-ctl text-body font-medium transition-colors ${
            aba === 'clientes' ? 'bg-surface text-ink shadow-sm' : 'text-ink2 hover:text-ink'
          }`}
        >
          Clientes ({data.clientes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'servicos'}
          onClick={() => setAba('servicos')}
          className={`px-3.5 py-2 rounded-ctl text-body font-medium transition-colors ${
            aba === 'servicos' ? 'bg-surface text-ink shadow-sm' : 'text-ink2 hover:text-ink'
          }`}
        >
          Serviços e orçamentos ({data.servicos.length})
        </button>
      </motion.div>

      {aba === 'clientes' ? (
        <motion.div variants={rise}>
          {data.clientes.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Cadastre seu primeiro cliente"
              description="Guarde os dados básicos para acompanhar o que já foi faturado, o que falta receber e preparar notas."
              action={
                <button type="button" onClick={abrirNovo} className="btn btn-primary">
                  <Plus className="w-4 h-4" /> Cadastrar primeiro cliente
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Lista de clientes com busca (5 colunas) */}
              <div className="lg:col-span-5 card p-4 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar cliente por nome ou cidade..."
                    className="input pl-10"
                    aria-label="Buscar cliente"
                  />
                </div>

                <div className="space-y-1.5 max-h-[480px] overflow-y-auto pr-1 scroll-thin">
                  {clientesFiltrados.map((c) => {
                    const ativo = c.id === clienteAtivo?.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelecionadoId(c.id)}
                        className={`w-full text-left rounded-ctl p-3 transition-colors flex items-center justify-between gap-3 ${
                          ativo
                            ? 'bg-accent-soft/80 border border-accent/35'
                            : 'hover:bg-sunken/70 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="icon-tile shrink-0">
                            {c.tipo === 'empresa' ? (
                              <Building2 className="w-4 h-4" />
                            ) : (
                              <User className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-body font-semibold text-ink truncate">{c.nome}</p>
                            <p className="text-aux text-ink3 truncate">
                              {c.tipo === 'empresa' ? 'Empresa' : 'Pessoa física'}
                              {c.cidade ? ` · ${c.cidade}` : ''}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Detalhe do cliente (7 colunas) */}
              {clienteAtivo && (
                <section className="lg:col-span-7 card p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-line">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-card font-semibold text-ink">{clienteAtivo.nome}</h2>
                        <StatusChip tone={clienteAtivo.tipo === 'empresa' ? 'info' : 'neutral'}>
                          {clienteAtivo.tipo === 'empresa' ? 'Empresa (pede nota)' : 'Pessoa física'}
                        </StatusChip>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-aux text-ink3">
                        {clienteAtivo.doc && <span className="num">{maskDoc(clienteAtivo.doc)}</span>}
                        {clienteAtivo.cidade && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" /> {clienteAtivo.cidade}
                          </span>
                        )}
                        {clienteAtivo.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5" /> {clienteAtivo.email}
                          </span>
                        )}
                        {clienteAtivo.telefone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5" /> {clienteAtivo.telefone}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/notas?novo=1&clienteId=${clienteAtivo.id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        <Receipt className="w-3.5 h-3.5 text-pos" /> Novo recibo
                      </Link>
                      <button
                        type="button"
                        onClick={() => abrirEdicao(clienteAtivo)}
                        className="btn btn-secondary btn-sm"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          remove('clientes', clienteAtivo.id);
                          setSelecionadoId(null);
                          toast('Cliente removido.');
                        }}
                        aria-label="Remover cliente"
                        className="btn btn-ghost btn-sm text-risk"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Indicadores do cliente: total faturado e valores a receber */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-ctl bg-sunken/60 p-4">
                      <p className="label-caps">Total faturado com este cliente</p>
                      <p className="text-stat font-semibold text-ink num mt-1">{money(totalFaturado)}</p>
                    </div>
                    <div className="rounded-ctl bg-sunken/60 p-4">
                      <p className="label-caps">Valores a receber</p>
                      <p className="text-stat font-semibold text-pos num mt-1">{money(totalAReceber)}</p>
                    </div>
                  </div>

                  {/* Serviços ligados ao cliente */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-body font-semibold text-ink">Serviços e orçamentos</h3>
                      <button
                        type="button"
                        onClick={() => setServicoModal({ clienteId: clienteAtivo.id, situacao: 'orcamento' })}
                        className="btn btn-link text-aux"
                      >
                        + Adicionar serviço
                      </button>
                    </div>
                    {servicosCliente.length === 0 ? (
                      <p className="text-aux text-ink3">Nenhum serviço registrado para este cliente.</p>
                    ) : (
                      <div className="space-y-2">
                        {servicosCliente.map((s) => {
                          const st = STATUS_SERVICO[s.situacao] || STATUS_SERVICO.andamento;
                          return (
                            <div
                              key={s.id}
                              onClick={() => setServicoModal(s)}
                              className="cursor-pointer rounded-ctl bg-sunken/50 hover:bg-sunken p-3 flex items-center justify-between gap-2"
                            >
                              <div>
                                <p className="text-body font-medium text-ink">{s.titulo}</p>
                                <p className="text-aux text-ink3 num">
                                  Prazo: {fmtDate(s.prazo)} · {money(s.valor)}
                                </p>
                              </div>
                              <StatusChip tone={st.tone}>{st.label}</StatusChip>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Recibos ligados ao cliente */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-body font-semibold text-ink">Recibos emitidos</h3>
                      <Link to={`/notas?novo=1&clienteId=${clienteAtivo.id}`} className="btn btn-link text-aux">
                        + Novo recibo
                      </Link>
                    </div>
                    {recibosCliente.length === 0 ? (
                      <p className="text-aux text-ink3">Nenhum recibo emitido para este cliente.</p>
                    ) : (
                      <div className="space-y-2">
                        {recibosCliente.map((r) => (
                          <div
                            key={r.id}
                            className="rounded-ctl bg-sunken/50 p-3 flex items-center justify-between gap-2 text-body"
                          >
                            <span className="inline-flex items-center gap-2 text-ink">
                              <Receipt className="w-4 h-4 text-pos" />
                              <span>Recibo #{r.numero} · {r.descricao}</span>
                            </span>
                            <span className="font-semibold text-ink num">{money(r.valor)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Notas fiscais ligadas ao cliente */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-body font-semibold text-ink">Notas fiscais importadas</h3>
                      <Link to="/notas?aba=guia" className="btn btn-link text-aux">
                        Guia NFS-e
                      </Link>
                    </div>
                    {notasCliente.length === 0 ? (
                      <p className="text-aux text-ink3">Nenhuma nota registrada para este cliente.</p>
                    ) : (
                      <div className="space-y-2">
                        {notasCliente.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-ctl bg-sunken/50 p-3 flex items-center justify-between gap-2 text-body"
                          >
                            <span className="inline-flex items-center gap-2 text-ink">
                              <FileText className="w-4 h-4 text-accent" />
                              <span>Nota #{n.numero} · {n.descricao}</span>
                            </span>
                            <span className="font-semibold text-ink num">{money(n.valor)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}
        </motion.div>
      ) : (
        /* ===================================================================
           QUADRO DE SERVIÇOS E ORÇAMENTOS EM ANDAMENTO
           =================================================================== */
        <motion.div variants={rise} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            { titulo: 'Orçamentos', filtro: (s) => s.situacao === 'orcamento' || s.situacao === 'aguardando' },
            { titulo: 'Em andamento', filtro: (s) => s.situacao === 'andamento' },
            { titulo: 'Nota pendente', filtro: (s) => s.situacao === 'nota_pendente' },
            { titulo: 'Concluídos', filtro: (s) => s.situacao === 'concluido' },
          ].map((col) => {
            const itens = data.servicos.filter(col.filtro);
            return (
              <div key={col.titulo} className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-body font-semibold text-ink">{col.titulo}</h2>
                  <span className="text-aux text-ink3 num">{itens.length}</span>
                </div>
                <div className="space-y-2.5">
                  {itens.length === 0 ? (
                    <p className="text-aux text-ink3 py-6 text-center">Nenhum item</p>
                  ) : (
                    itens.map((s) => {
                      const st = STATUS_SERVICO[s.situacao] || STATUS_SERVICO.andamento;
                      return (
                        <div
                          key={s.id}
                          onClick={() => setServicoModal(s)}
                          className="cursor-pointer rounded-ctl bg-sunken/60 hover:bg-sunken p-3 space-y-1.5"
                        >
                          <p className="text-body font-semibold text-ink">{s.titulo}</p>
                          <p className="text-aux text-ink2">{clienteById[s.clienteId]?.nome || 'Sem cliente'}</p>
                          <div className="flex items-center justify-between pt-1 text-aux num">
                            <strong className="text-ink">{money(s.valor)}</strong>
                            <StatusChip tone={st.tone}>{st.label}</StatusChip>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </motion.div>
      )}

      <motion.div variants={rise}>
        <FixedOrientationBlock />
      </motion.div>

      {/* Painel de cadastro/edição de cliente */}
      <Drawer
        open={painelAberto}
        onClose={() => setPainelAberto(false)}
        title={editando ? 'Editar cliente' : 'Novo cliente'}
        subtitle="Apenas os dados essenciais para organizar seu trabalho."
      >
        <form onSubmit={salvarFormulario} className="space-y-4">
          <Field label="Nome ou razão social" htmlFor="cli-nome" error={erro}>
            <input
              id="cli-nome"
              value={nome}
              onChange={(e) => { setNome(e.target.value); setErro(''); }}
              placeholder="Ex.: Café do Ponto ou Dra. Camila"
              className="input"
            />
          </Field>

          <Field label="Tipo de cliente" htmlFor="cli-tipo">
            <select id="cli-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="input">
              <option value="pessoa">Pessoa física</option>
              <option value="empresa">Empresa (CNPJ)</option>
            </select>
          </Field>

          <Field
            label="CPF ou CNPJ do cliente"
            htmlFor="cli-doc"
            optional
            help="Necessário apenas para preparar notas."
          >
            <input
              id="cli-doc"
              value={doc}
              onChange={(e) => setDoc(maskDoc(e.target.value))}
              placeholder="000.000.000-00 ou 00.000.000/0001-00"
              className="input num"
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="E-mail" htmlFor="cli-email" optional>
              <input
                id="cli-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@email.com"
                className="input"
              />
            </Field>
            <Field label="Telefone / WhatsApp" htmlFor="cli-tel" optional>
              <input
                id="cli-tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(11) 99999-0000"
                className="input"
              />
            </Field>
          </div>

          <Field label="Cidade" htmlFor="cli-cid" optional>
            <input
              id="cli-cid"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Ex.: São Paulo"
              className="input"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-4 border-t border-line">
            <button type="button" onClick={() => setPainelAberto(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Salvar cliente
            </button>
          </div>
        </form>
      </Drawer>
    </motion.div>
  );
}

