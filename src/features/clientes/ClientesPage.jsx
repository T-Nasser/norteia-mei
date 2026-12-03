import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { Banner, Drawer, EmptyState, Field, ScreenStatus, StatusChip } from '@/components/ui';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { STATUS_SERVICO } from '@/data/fiscalConfig';
import { maskDoc } from '@/lib/cnpj';
import { money, normalize, onlyDigits } from '@/lib/format';
import { fmtDate, todayISO } from '@/lib/dates';
import { dur, ease } from '@/lib/motion';

const ABAS_CLIENTES = ['clientes', 'servicos'];

const KANBAN_COLUNAS = [
  {
    id: 'orcamentos',
    titulo: 'Orçamentos',
    Icon: Briefcase,
    badgeCls: 'bg-sunken text-ink2',
    mostrarBadgeInterno: true,
    filtro: (s) => s.situacao === 'orcamento' || s.situacao === 'aguardando',
  },
  {
    id: 'andamento',
    titulo: 'Em andamento',
    Icon: Clock,
    badgeCls: 'bg-accent-soft text-accent',
    mostrarBadgeInterno: false,
    filtro: (s) => s.situacao === 'andamento',
  },
  {
    id: 'nota_pendente',
    titulo: 'Nota pendente',
    Icon: AlertCircle,
    badgeCls: 'bg-warn-soft text-warn',
    mostrarBadgeInterno: false,
    filtro: (s) => s.situacao === 'nota_pendente',
  },
  {
    id: 'concluidos',
    titulo: 'Concluídos',
    Icon: CheckCircle2,
    badgeCls: 'bg-pos-soft text-pos',
    mostrarBadgeInterno: false,
    filtro: (s) => s.situacao === 'concluido',
  },
];

const PROXIMA_ETAPA = {
  orcamento: { situacao: 'andamento', label: 'Iniciar' },
  aguardando: { situacao: 'andamento', label: 'Iniciar' },
  andamento: { situacao: 'nota_pendente', label: 'Pedir nota' },
  nota_pendente: { situacao: 'concluido', label: 'Concluir' },
};

function buildWhatsAppUrl(telefone) {
  const digits = onlyDigits(telefone);
  if (!digits || /^0+$/.test(digits)) return null;
  if (digits.length === 10 || digits.length === 11) return `https://wa.me/55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return `https://wa.me/${digits}`;
  }
  return null;
}

export function ClientesPage() {
  const { data, derived, salvarCliente, salvarServico, remove, buscarClientes } = useStore();
  const { setServicoModal } = useUI();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [aba, setAba] = useState(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('cliente')) return 'clientes';
    return params.get('aba') === 'servicos' ? 'servicos' : 'clientes';
  });
  const [busca, setBusca] = useState('');
  const [selecionadoId, setSelecionadoId] = useState(() => {
    return new URLSearchParams(location.search).get('cliente') || null;
  });
  const [detalheMobileAberto, setDetalheMobileAberto] = useState(() => {
    return Boolean(new URLSearchParams(location.search).get('cliente'));
  });
  const [painelAberto, setPainelAberto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [confirmarExclusaoCliente, setConfirmarExclusaoCliente] = useState(false);
  const [ultimoClienteRemovido, setUltimoClienteRemovido] = useState(null);
  const [kanbanColAtiva, setKanbanColAtiva] = useState('orcamentos');
  const kanbanScrollRef = useRef(null);
  const kanbanColsRef = useRef({});
  const telInputRef = useRef(null);

  // Campos do painel de cadastro
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('pessoa');
  const [doc, setDoc] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cidade, setCidade] = useState('');
  const [erros, setErros] = useState({});

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const a = params.get('aba');
    const cId = params.get('cliente');
    if (cId) {
      setAba('clientes');
      setSelecionadoId(cId);
      setDetalheMobileAberto(true);
    } else if (a === 'servicos') {
      setAba('servicos');
    } else if (a === 'clientes') {
      setAba('clientes');
    }
  }, [location.search]);

  useEffect(() => {
    const termo = busca.trim();
    if (!termo) return;
    const timer = setTimeout(() => {
      buscarClientes({ search: termo }).catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [busca, buscarClientes]);

  useEffect(() => {
    setConfirmarExclusaoCliente(false);
  }, [selecionadoId]);

  const clientesLista = data?.clientes;
  const receitasLista = data?.receitas;
  const servicosLista = data?.servicos;

  const clientesFiltrados = useMemo(() => {
    if (!clientesLista) return [];
    const t = normalize(busca);
    return clientesLista.filter(
      (c) => !t || normalize(`${c.nome} ${c.cidade} ${c.doc} ${c.email} ${c.telefone}`).includes(t),
    );
  }, [clientesLista, busca]);

  const resumoPorCliente = useMemo(() => {
    const map = {};
    if (!receitasLista && !servicosLista) return map;
    for (const r of receitasLista || []) {
      if (!r.clienteId) continue;
      if (!map[r.clienteId]) map[r.clienteId] = { faturado: 0, servicosAbertos: 0 };
      if (r.situacao === 'recebida') map[r.clienteId].faturado += Number(r.valor) || 0;
    }
    for (const s of servicosLista || []) {
      if (!s.clienteId) continue;
      if (!map[s.clienteId]) map[s.clienteId] = { faturado: 0, servicosAbertos: 0 };
      if (s.situacao !== 'concluido') map[s.clienteId].servicosAbertos += 1;
    }
    return map;
  }, [receitasLista, servicosLista]);

  useEffect(() => {
    const existeSelecionado = selecionadoId && clientesLista?.some((c) => c.id === selecionadoId);
    if (!existeSelecionado && clientesFiltrados.length > 0) {
      setSelecionadoId(clientesFiltrados[0].id);
      setDetalheMobileAberto(false);
    }
  }, [clientesLista, clientesFiltrados, selecionadoId]);

  const selecionarAba = useCallback(
    (novaAba) => {
      if (!ABAS_CLIENTES.includes(novaAba)) return;
      setAba(novaAba);
      const next = new URLSearchParams(location.search);
      if (novaAba === 'servicos') {
        next.set('aba', 'servicos');
        next.delete('cliente');
      } else {
        next.delete('aba');
      }
      const qs = next.toString();
      navigate(qs ? `/clientes?${qs}` : '/clientes', { replace: true });
    },
    [location.search, navigate],
  );

  const handleTabKeyDown = useCallback(
    (e, currentId) => {
      const idx = ABAS_CLIENTES.indexOf(currentId);
      if (idx === -1) return;
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % ABAS_CLIENTES.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + ABAS_CLIENTES.length) % ABAS_CLIENTES.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = ABAS_CLIENTES.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        const targetId = ABAS_CLIENTES[nextIdx];
        selecionarAba(targetId);
        document.getElementById(`cli-tab-${targetId}`)?.focus();
      }
    },
    [selecionarAba],
  );

  if (!data || !derived) return <ScreenStatus loading />;

  const { clienteById } = derived;
  const clienteAtivo = data.clientes.find((c) => c.id === selecionadoId) || null;
  const whatsappUrl = clienteAtivo ? buildWhatsAppUrl(clienteAtivo.telefone) : null;

  const abrirNovo = () => {
    setEditando(null);
    setNome('');
    setTipo('pessoa');
    setDoc('');
    setEmail('');
    setTelefone('');
    setCidade(data.company?.cidade || '');
    setErros({});
    setPainelAberto(true);
  };

  const abrirEdicao = (c, opcoes = {}) => {
    setEditando(c);
    setNome(c.nome || '');
    setTipo(c.tipo || 'pessoa');
    setDoc(maskDoc(c.doc || ''));
    setEmail(c.email || '');
    setTelefone(c.telefone || '');
    setCidade(c.cidade || '');
    setErros({});
    setPainelAberto(true);
    if (opcoes.focarTelefone) {
      setTimeout(() => telInputRef.current?.focus(), 140);
    }
  };

  const limparErro = (campo) => {
    setErros((prev) => {
      if (!prev[campo]) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
  };

  const salvarFormulario = async (e) => {
    e.preventDefault();
    const digits = onlyDigits(doc);
    const novosErros = {};

    if (!nome.trim()) {
      novosErros.nome = 'Informe o nome ou a razão social do cliente.';
    }
    if (digits.length > 0 && digits.length !== 11 && digits.length !== 14) {
      novosErros.doc = 'Informe 11 dígitos para CPF ou 14 para CNPJ.';
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros);
      return;
    }

    const tipoFinal =
      digits.length === 14 ? 'empresa' : digits.length === 11 ? 'pessoa' : tipo;

    try {
      const salvo = await salvarCliente({
        ...(editando || {}),
        nome: nome.trim(),
        tipo: tipoFinal,
        doc: digits,
        email: email.trim(),
        telefone: telefone.trim(),
        cidade: cidade.trim(),
      });
      setSelecionadoId(salvo.id);
      setPainelAberto(false);
      toast(editando ? 'Cliente atualizado.' : 'Cliente cadastrado.');
    } catch (err) {
      toast(err?.message || 'Não foi possível salvar o cliente.', 'warn');
    }
  };

  const removerClienteAtivo = async () => {
    if (!clienteAtivo) return;
    try {
      await remove('clientes', clienteAtivo.id);
      setUltimoClienteRemovido({ ...clienteAtivo });
      setConfirmarExclusaoCliente(false);
      setSelecionadoId(null);
      setDetalheMobileAberto(false);
      toast('Cliente removido.');
    } catch (err) {
      toast(err?.message || 'Não foi possível remover o cliente.', 'warn');
    }
  };

  const desfazerRemocaoCliente = async () => {
    if (!ultimoClienteRemovido) return;
    const { id: _ignoredId, ...semId } = ultimoClienteRemovido;
    try {
      const restaurado = await salvarCliente(semId);
      setSelecionadoId(restaurado.id);
      setUltimoClienteRemovido(null);
      toast('Cliente restaurado.');
    } catch (err) {
      toast(err?.message || 'Não foi possível restaurar o cliente.', 'warn');
    }
  };

  const avancarEtapaServico = async (servico, destino) => {
    if (!destino) return;
    try {
      await salvarServico({
        ...servico,
        situacao: destino.situacao,
        dataConclusao:
          destino.situacao === 'concluido' ? todayISO() : servico.dataConclusao || null,
      });
      toast(`Movido para ${STATUS_SERVICO[destino.situacao]?.label || destino.situacao}.`);
    } catch (err) {
      toast(err?.message || 'Não foi possível atualizar o serviço.', 'warn');
    }
  };

  const focarColunaMobile = (colId) => {
    setKanbanColAtiva(colId);
    const el = kanbanColsRef.current[colId];
    el?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  const handleKanbanScroll = () => {
    const container = kanbanScrollRef.current;
    if (!container) return;
    const centerX = container.scrollLeft + container.clientWidth / 2;
    let closestId = null;
    let minDist = Infinity;
    for (const col of KANBAN_COLUNAS) {
      const el = kanbanColsRef.current[col.id];
      if (!el) continue;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(elCenter - centerX);
      if (dist < minDist) {
        minDist = dist;
        closestId = col.id;
      }
    }
    if (closestId && closestId !== kanbanColAtiva) {
      setKanbanColAtiva(closestId);
    }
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
        (r) =>
          r.clienteId === clienteAtivo.id ||
          (!r.clienteId && r.clienteNome?.toLowerCase() === clienteAtivo.nome?.toLowerCase()),
      )
    : [];
  const vinculosClienteCount = servicosCliente.length + recibosCliente.length + notasCliente.length;

  return (
    <div className="space-y-6">
      {/* Cabeçalho e ações principais (ordem fixa entre abas) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-page font-semibold text-ink mt-0.5">Clientes e serviços</h1>
          <p className="text-body text-ink2 mt-0.5">
            Cadastro simples para organizar orçamentos, entregas e notas fiscais.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
          <motion.button
            type="button"
            whileHover={prefersReducedMotion ? undefined : { y: -1 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
            onClick={() => setServicoModal('novo')}
            className="btn btn-secondary auth-neu-btn min-h-[44px] justify-center order-2 sm:order-1"
          >
            <Briefcase className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <span>Novo serviço ou orçamento</span>
          </motion.button>
          <motion.button
            type="button"
            data-tour="cli-btn-novo"
            whileHover={prefersReducedMotion ? undefined : { y: -1 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
            onClick={abrirNovo}
            className="btn btn-primary auth-neu-btn min-h-[44px] justify-center order-1 sm:order-2"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Novo cliente</span>
          </motion.button>
        </div>
      </div>

      {/* Barra de 2 abas com indicador deslizante e cavidade neumórfica */}
      <div
        className="inline-flex p-1 rounded-ctl page-neu-inset gap-1 w-full sm:w-auto max-w-full"
        role="tablist"
        aria-label="Seções de clientes e serviços"
      >
        {[
          { id: 'clientes', label: 'Clientes', Icon: Users, badge: data.clientes.length },
          { id: 'servicos', label: 'Serviços e orçamentos', Icon: Briefcase, badge: data.servicos.length },
        ].map(({ id, label, Icon, badge }) => {
          const ativa = aba === id;
          return (
            <button
              key={id}
              id={`cli-tab-${id}`}
              type="button"
              role="tab"
              data-tour={id === 'servicos' ? 'cli-aba-servicos' : undefined}
              aria-selected={ativa}
              aria-controls={`cli-panel-${id}`}
              tabIndex={ativa ? 0 : -1}
              onClick={() => selecionarAba(id)}
              onKeyDown={(e) => handleTabKeyDown(e, id)}
              className={`relative flex-auto sm:flex-initial justify-center px-2.5 sm:px-4 min-h-[40px] py-1.5 rounded-ctl text-[13px] sm:text-body font-medium transition-colors duration-150 inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                ativa ? 'text-ink font-semibold' : 'text-ink2 hover:text-ink'
              }`}
            >
              {ativa && (
                <motion.span
                  layoutId={prefersReducedMotion ? undefined : 'clientes-tab-pill'}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 32 }
                  }
                  className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={`relative z-10 w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                  ativa ? 'text-accent' : 'text-ink3'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10">{label}</span>
              <span className="relative z-10 num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                {badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Banner para desfazer remoção acidental de cliente */}
      <AnimatePresence initial={false}>
        {ultimoClienteRemovido && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
          >
            <Banner
              tone="info"
              title={`Cliente "${ultimoClienteRemovido.nome}" removido.`}
              onDismiss={() => setUltimoClienteRemovido(null)}
              action={
                <button
                  type="button"
                  onClick={desfazerRemocaoCliente}
                  className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Desfazer</span>
                </button>
              }
            >
              Se foi por engano, restaure o cadastro com o histórico vinculado.
            </Banner>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Conteúdo das abas (transição enter-only sem bloqueio de AnimatePresence mode="wait") */}
      <motion.div
        key={aba}
        id={`cli-panel-${aba}`}
        role="tabpanel"
        aria-labelledby={`cli-tab-${aba}`}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease }}
      >
        {aba === 'clientes' ? (
          data.clientes.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Cadastre seu primeiro cliente"
              description="Guarde os dados básicos para acompanhar o que já foi faturado, o que falta receber e preparar notas."
              className="auth-neu-card"
              action={
                <button type="button" onClick={abrirNovo} className="btn btn-primary auth-neu-btn min-h-[44px]">
                  <Plus className="w-4 h-4" aria-hidden="true" /> Cadastrar primeiro cliente
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              {/* Lista de clientes (no mobile fica oculta enquanto a ficha dedicada está aberta) */}
              <div
                data-tour="cli-lista-cards"
                className={`${
                  detalheMobileAberto ? 'hidden lg:flex' : 'flex'
                } flex-col lg:col-span-5 card auth-neu-card p-4 space-y-3`}
              >
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por nome, cidade ou documento..."
                    className="input pl-10 min-h-[44px]"
                    aria-label="Buscar cliente"
                  />
                </div>

                {clientesFiltrados.length === 0 ? (
                  <div className="rounded-ctl bg-sunken/50 border border-line/60 p-6 text-center space-y-2.5">
                    <p className="text-body font-medium text-ink">
                      Nenhum cliente encontrado para &ldquo;{busca.trim()}&rdquo;
                    </p>
                    <p className="text-aux text-ink3">
                      Tente outro nome, cidade ou limpe o filtro.
                    </p>
                    <button
                      type="button"
                      onClick={() => setBusca('')}
                      className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px]"
                    >
                      Limpar busca
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1 scroll-thin">
                    {clientesFiltrados.map((c) => {
                      const ativo = c.id === clienteAtivo?.id;
                      const resumo = resumoPorCliente[c.id] || { faturado: 0, servicosAbertos: 0 };
                      return (
                        <motion.button
                          key={c.id}
                          type="button"
                          aria-current={ativo ? 'true' : undefined}
                          whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                          whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                          transition={{ duration: prefersReducedMotion ? 0 : 0.14, ease }}
                          onClick={() => {
                            setSelecionadoId(c.id);
                            setDetalheMobileAberto(true);
                          }}
                          className={`w-full text-left rounded-ctl p-3 min-h-[56px] transition-colors flex items-center justify-between gap-3 ${
                            ativo
                              ? 'bg-accent-soft/85 border border-accent/35'
                              : 'hover:bg-sunken/70 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="icon-tile shrink-0">
                              {c.tipo === 'empresa' ? (
                                <Building2 className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <User className="w-4 h-4" aria-hidden="true" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-body font-semibold text-ink truncate">{c.nome}</p>
                              <p className="text-aux text-ink3 truncate">
                                {c.tipo === 'empresa' ? 'Empresa' : 'Pessoa física'}
                                {c.cidade ? ` · ${c.cidade}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              {resumo.servicosAbertos > 0 && (
                                <p className="text-[11px] font-semibold text-accent num leading-tight">
                                  {resumo.servicosAbertos} em aberto
                                </p>
                              )}
                              {resumo.faturado > 0 && (
                                <p className="text-aux font-medium text-ink2 num leading-tight">
                                  {money(resumo.faturado)}
                                </p>
                              )}
                            </div>
                            <ChevronRight
                              className="w-4 h-4 text-ink3 lg:hidden"
                              aria-hidden="true"
                            />
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Painel de detalhes do cliente (no mobile abre em visão dedicada com botão Voltar) */}
              {clienteAtivo && (
                <div className={`${detalheMobileAberto ? 'block' : 'hidden lg:block'} lg:col-span-7 min-w-0`}>
                  <div className="lg:hidden mb-3">
                    <button
                      type="button"
                      onClick={() => setDetalheMobileAberto(false)}
                      className="btn btn-secondary auth-neu-btn min-h-[44px] px-3.5 inline-flex items-center gap-2 text-body font-medium text-ink2 hover:text-ink"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Voltar para clientes</span>
                    </button>
                  </div>

                  <motion.section
                    key={clienteAtivo.id}
                    initial={
                      prefersReducedMotion
                        ? false
                        : {
                            opacity: 0,
                            x: detalheMobileAberto ? 18 : 0,
                            y: detalheMobileAberto ? 0 : 8,
                          }
                    }
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease }}
                    className="card auth-neu-card p-5 sm:p-6 space-y-6"
                  >
                    <div className="space-y-3 pb-4 border-b border-line">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-card font-semibold text-ink break-words">
                              {clienteAtivo.nome}
                            </h2>
                            <StatusChip tone={clienteAtivo.tipo === 'empresa' ? 'info' : 'neutral'}>
                              {clienteAtivo.tipo === 'empresa' ? 'Empresa (pede nota)' : 'Pessoa física'}
                            </StatusChip>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-aux text-ink3">
                            {clienteAtivo.doc && <span className="num">{maskDoc(clienteAtivo.doc)}</span>}
                            {clienteAtivo.cidade && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{clienteAtivo.cidade}</span>
                              </span>
                            )}
                            {clienteAtivo.email && (
                              <span className="inline-flex items-center gap-1 break-all">
                                <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{clienteAtivo.email}</span>
                              </span>
                            )}
                            {clienteAtivo.telefone && (
                              <span className="inline-flex items-center gap-1 num">
                                <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{clienteAtivo.telefone}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {whatsappUrl ? (
                            <a
                              href={whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Abrir conversa no WhatsApp"
                              aria-label={`Abrir conversa no WhatsApp com ${clienteAtivo.nome}`}
                              className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] px-3 text-pos hover:text-pos"
                            >
                              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => abrirEdicao(clienteAtivo, { focarTelefone: true })}
                              className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] px-3 text-ink2 hover:text-ink"
                            >
                              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Adicionar WhatsApp</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => abrirEdicao(clienteAtivo)}
                            className="btn btn-secondary auth-neu-btn btn-sm min-h-[40px] px-3"
                          >
                            <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmarExclusaoCliente((v) => !v)}
                            aria-label="Remover cliente"
                            aria-expanded={confirmarExclusaoCliente}
                            title="Remover cliente"
                            className="btn btn-ghost btn-sm min-h-[40px] min-w-[40px] text-risk"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* Confirmação explícita para exclusão de cliente */}
                      {confirmarExclusaoCliente && (
                        <div
                          role="alert"
                          className="rounded-ctl bg-risk-soft border border-risk/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <p className="text-aux text-ink">
                            Excluir <strong>{clienteAtivo.nome}</strong>?
                            {vinculosClienteCount > 0 && (
                              <span className="text-ink2">
                                {' '}
                                ({vinculosClienteCount}{' '}
                                {vinculosClienteCount === 1
                                  ? 'item vinculado ficará sem cliente'
                                  : 'itens vinculados ficarão sem cliente'}
                                ).
                              </span>
                            )}
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmarExclusaoCliente(false)}
                              className="btn btn-secondary btn-sm min-h-[40px]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={removerClienteAtivo}
                              className="btn btn-danger btn-sm min-h-[40px]"
                            >
                              Confirmar exclusão
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Indicadores do cliente: total faturado e valores a receber */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                      <div className="rounded-ctl bg-sunken/60 border border-line/60 p-4">
                        <p className="label-caps">Total faturado com este cliente</p>
                        <p className="text-stat font-semibold text-ink num mt-1">
                          <AnimatedNumber value={totalFaturado} format={money} />
                        </p>
                      </div>
                      <div className="rounded-ctl bg-sunken/60 border border-line/60 p-4">
                        <p className="label-caps">Valores a receber</p>
                        <p className="text-stat font-semibold text-pos num mt-1">
                          <AnimatedNumber value={totalAReceber} format={money} />
                        </p>
                      </div>
                    </div>

                    {/* Serviços ligados ao cliente */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-body font-semibold text-ink">Serviços e orçamentos</h3>
                        <button
                          type="button"
                          onClick={() => setServicoModal({ clienteId: clienteAtivo.id, situacao: 'orcamento' })}
                          className="btn-link text-aux min-h-[40px] inline-flex items-center"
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
                              <motion.button
                                key={s.id}
                                type="button"
                                whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                                whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                                transition={{ duration: prefersReducedMotion ? 0 : 0.14, ease }}
                                onClick={() => setServicoModal(s)}
                                className="w-full text-left rounded-ctl bg-sunken/50 hover:bg-sunken border border-line/50 p-3 flex items-center justify-between gap-2.5 transition-colors"
                              >
                                <div className="min-w-0">
                                  <p className="text-body font-medium text-ink truncate">{s.titulo}</p>
                                  <p className="text-aux text-ink3 num">
                                    Prazo: {fmtDate(s.prazo)} · {money(s.valor)}
                                  </p>
                                </div>
                                <StatusChip
                                  tone={st.tone}
                                  icon={s.situacao === 'nota_pendente' ? AlertCircle : undefined}
                                  className="shrink-0"
                                >
                                  {st.label}
                                </StatusChip>
                              </motion.button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Recibos ligados ao cliente */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-body font-semibold text-ink">Recibos emitidos</h3>
                        <Link
                          to={`/notas?novo=1&clienteId=${clienteAtivo.id}`}
                          className="btn-link text-aux min-h-[40px] inline-flex items-center"
                        >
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
                              className="rounded-ctl bg-sunken/50 border border-line/50 p-3 flex items-center justify-between gap-2.5 text-body"
                            >
                              <span className="inline-flex items-center gap-2 text-ink min-w-0">
                                <Receipt className="w-4 h-4 text-pos shrink-0" aria-hidden="true" />
                                <span className="truncate">
                                  <span className="num">Recibo #{r.numero}</span> · {r.descricao}
                                </span>
                              </span>
                              <span className="font-semibold text-ink num shrink-0">{money(r.valor)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Notas fiscais ligadas ao cliente */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-body font-semibold text-ink">Notas fiscais importadas</h3>
                        <Link
                          to="/notas?aba=guia"
                          className="btn-link text-aux min-h-[40px] inline-flex items-center"
                        >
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
                              className="rounded-ctl bg-sunken/50 border border-line/50 p-3 flex items-center justify-between gap-2.5 text-body"
                            >
                              <span className="inline-flex items-center gap-2 text-ink min-w-0">
                                <FileText className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                                <span className="truncate">
                                  <span className="num">Nota #{n.numero}</span> · {n.descricao}
                                </span>
                              </span>
                              <span className="font-semibold text-ink num shrink-0">{money(n.valor)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.section>
                </div>
              )}
            </div>
          )
        ) : data.servicos.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="Nenhum serviço ou orçamento ainda"
            description="Organize orçamentos enviados, serviços em andamento e notas pendentes em um só quadro."
            className="auth-neu-card"
            action={
              <button
                type="button"
                onClick={() => setServicoModal('novo')}
                className="btn btn-primary auth-neu-btn min-h-[44px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" /> Adicionar primeiro serviço
              </button>
            }
          />
        ) : (
          /* =================================================================
             QUADRO KANBAN DE SERVIÇOS E ORÇAMENTOS
             ================================================================= */
          <div className="space-y-3">
            {/* Atalhos rápidos por coluna no mobile */}
            <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1 scroll-thin -mx-4 px-4">
              {KANBAN_COLUNAS.map((col) => {
                const qtd = data.servicos.filter(col.filtro).length;
                const ativa = kanbanColAtiva === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    aria-pressed={ativa}
                    onClick={() => focarColunaMobile(col.id)}
                    className={`min-h-[40px] px-3 py-1 rounded-full text-aux font-medium whitespace-nowrap transition-colors border shrink-0 ${
                      ativa
                        ? 'bg-surface text-ink border-accent/40 shadow-sm font-semibold'
                        : 'bg-sunken/80 text-ink2 border-line/60 hover:text-ink'
                    }`}
                  >
                    {col.titulo} <span className="num text-ink3">({qtd})</span>
                  </button>
                );
              })}
            </div>

            <div
              ref={kanbanScrollRef}
              onScroll={handleKanbanScroll}
              className="flex md:grid md:grid-cols-2 xl:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-3 -mx-4 px-4 md:mx-0 md:px-0 scroll-thin items-stretch"
            >
              {KANBAN_COLUNAS.map((col) => {
                const itens = data.servicos.filter(col.filtro);
                const somaColuna = itens.reduce((acc, s) => acc + (Number(s.valor) || 0), 0);
                const ColIcon = col.Icon;

                return (
                  <section
                    key={col.id}
                    ref={(el) => {
                      kanbanColsRef.current[col.id] = el;
                    }}
                    aria-label={`${col.titulo}: ${itens.length} itens`}
                    className="card auth-neu-card p-3.5 sm:p-4 w-[85vw] max-w-[340px] md:w-auto md:max-w-none shrink-0 snap-center flex flex-col gap-3"
                  >
                    <header className="pb-2.5 border-b border-line/70 space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-7 h-7 rounded-ctl inline-flex items-center justify-center shrink-0 ${col.badgeCls}`}
                        >
                          <ColIcon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="text-body font-semibold text-ink leading-snug">
                            {col.titulo}{' '}
                            <span className="text-aux font-medium text-ink3 num whitespace-nowrap">
                              ({itens.length}) · {money(somaColuna)}
                            </span>
                          </h2>
                        </div>
                      </div>
                      {col.id === 'nota_pendente' && (
                        <p className="text-aux text-ink3 pl-9">
                          Emitiu o serviço para empresa?{' '}
                          <Link to="/notas?aba=guia" className="btn-link text-aux">
                            Ver guia NFS-e
                          </Link>
                        </p>
                      )}
                    </header>

                    <div className="space-y-2.5 flex-1">
                      {itens.length === 0 ? (
                        <div className="rounded-ctl border border-dashed border-line/80 py-8 px-3 text-center">
                          <p className="text-aux text-ink3">Nenhum item nesta etapa</p>
                        </div>
                      ) : (
                        itens.map((s) => {
                          const st = STATUS_SERVICO[s.situacao] || STATUS_SERVICO.andamento;
                          const proxima = PROXIMA_ETAPA[s.situacao];
                          return (
                            <motion.div
                              key={s.id}
                              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                              transition={{ duration: prefersReducedMotion ? 0 : 0.15, ease }}
                              className="w-full min-w-0 overflow-hidden rounded-ctl bg-sunken/60 hover:bg-sunken border border-line/60 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => setServicoModal(s)}
                                className="w-full min-w-0 text-left p-3.5 space-y-2"
                              >
                                <div className="space-y-0.5 min-w-0">
                                  <p className="text-body font-semibold text-ink leading-snug break-words">
                                    {s.titulo}
                                  </p>
                                  <p className="text-aux text-ink2 truncate">
                                    {clienteById[s.clienteId]?.nome || 'Sem cliente'}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 pt-1 text-aux">
                                  <strong className="text-ink num font-semibold whitespace-nowrap">
                                    {money(s.valor)}
                                  </strong>
                                  {col.mostrarBadgeInterno ? (
                                    <StatusChip tone={st.tone} className="max-w-full">
                                      {st.label}
                                    </StatusChip>
                                  ) : (
                                    s.prazo && (
                                      <span className="text-ink3 num whitespace-nowrap">
                                        Prazo: {fmtDate(s.prazo)}
                                      </span>
                                    )
                                  )}
                                </div>
                              </button>

                              {proxima && (
                                <div className="border-t border-line/50 px-3.5 py-1.5 flex items-center justify-between gap-2 bg-surface/40">
                                  {s.situacao === 'nota_pendente' ? (
                                    <Link
                                      to="/notas?aba=guia"
                                      className="text-aux text-ink2 hover:text-ink underline underline-offset-2 min-h-[36px] inline-flex items-center"
                                    >
                                      Guia NFS-e
                                    </Link>
                                  ) : (
                                    <span className="text-aux text-ink3">Próximo passo</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => avancarEtapaServico(s, proxima)}
                                    aria-label={`Avançar ${s.titulo} para ${STATUS_SERVICO[proxima.situacao]?.label}`}
                                    className="btn-link text-aux min-h-[36px] inline-flex items-center gap-1"
                                  >
                                    <span>{proxima.label}</span>
                                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  </button>
                                </div>
                              )}
                            </motion.div>
                          );
                        })
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </motion.div>

      <FixedOrientationBlock />

      {/* Painel de cadastro/edição de cliente */}
      <Drawer
        open={painelAberto}
        onClose={() => setPainelAberto(false)}
        title={editando ? 'Editar cliente' : 'Novo cliente'}
        subtitle="Apenas os dados essenciais para organizar seu trabalho."
      >
        <form onSubmit={salvarFormulario} className="space-y-4">
          <Field label="Nome ou razão social" htmlFor="cli-nome" error={erros.nome}>
            <input
              id="cli-nome"
              value={nome}
              onChange={(e) => {
                setNome(e.target.value);
                limparErro('nome');
              }}
              aria-invalid={Boolean(erros.nome)}
              aria-describedby={erros.nome ? 'cli-nome-feedback' : undefined}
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
            error={erros.doc}
            help="Necessário apenas para preparar notas."
          >
            <input
              id="cli-doc"
              value={doc}
              onChange={(e) => {
                setDoc(maskDoc(e.target.value));
                limparErro('doc');
              }}
              aria-invalid={Boolean(erros.doc)}
              aria-describedby={erros.doc ? 'cli-doc-feedback' : undefined}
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
                ref={telInputRef}
                id="cli-tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(11) 99999-0000"
                className="input num"
              />
            </Field>
          </div>

          <Field label="Cidade" htmlFor="cli-cid" optional>
            <input
              id="cli-cid"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Ex.: Belo Horizonte"
              className="input"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-4 border-t border-line">
            <button type="button" onClick={() => setPainelAberto(false)} className="btn btn-secondary auth-neu-btn min-h-[44px]">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary auth-neu-btn min-h-[44px]">
              Salvar cliente
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
