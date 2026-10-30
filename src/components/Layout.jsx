import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search, Plus, MessageSquare, Bell, Copy, Check, Home, CalendarCheck2, FileText,
  Wallet, Users, FileCheck2, HeartPulse, Gauge, Building2, Settings,
  MoreHorizontal, LogOut, Download, Shield, User, ChevronDown,
} from 'lucide-react';
import { ThemeToggle, Drawer } from './ui';
import { useStore } from '@/data/store';
import { useUI } from './UIContext';
import { useToast } from './Toast';
import { maskCNPJ } from '@/lib/cnpj';
import { onlyDigits, initials } from '@/lib/format';
import { copyText, downloadBlob, toCSV } from '@/lib/download';
import { fiscalConfig as cfg } from '@/data/fiscalConfig';
import { guiasDoAno } from '@/data/calc';
import { yearOf, todayISO } from '@/lib/dates';

export function Layout({ children }) {
  const { data, derived, sessao, sair, trocarModo, marcarNotificacoesLidas } = useStore();
  const { setBuscaAberta, abrirRegistrar, abrirAssistente } = useUI();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [rolou, setRolou] = useState(false);
  const [notifAberto, setNotifAberto] = useState(false);
  const [avatarAberto, setAvatarAberto] = useState(false);
  const [orientacaoMenuAberto, setOrientacaoMenuAberto] = useState(false);
  const [maisAberto, setMaisAberto] = useState(false);
  const [fabAberto, setFabAberto] = useState(false);
  const [cnpjCopiado, setCnpjCopiado] = useState(false);

  const notifRef = useRef(null);
  const avatarRef = useRef(null);
  const orientacaoRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setRolou(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setNotifAberto(false);
    setAvatarAberto(false);
    setOrientacaoMenuAberto(false);
    setMaisAberto(false);
    setFabAberto(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifAberto(false);
      if (avatarRef.current && !avatarRef.current.contains(e.target)) setAvatarAberto(false);
      if (orientacaoRef.current && !orientacaoRef.current.contains(e.target)) setOrientacaoMenuAberto(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const copiarCnpj = async () => {
    const limpo = onlyDigits(data?.company?.cnpj || '');
    if (!limpo) return;
    await copyText(limpo);
    setCnpjCopiado(true);
    toast('CNPJ copiado');
    setTimeout(() => setCnpjCopiado(false), 1800);
  };

  const exportarPlanilha = () => {
    if (!data) return;
    const rows = [
      ['Tipo', 'Data', 'Descrição', 'Cliente ou Categoria', 'Situação', 'Conta', 'Valor (R$)'],
      ...data.receitas.map((r) => [
        'Receita',
        r.data,
        r.descricao,
        derived?.clienteById?.[r.clienteId]?.nome || '',
        r.situacao === 'recebida' ? 'Recebida' : 'A receber',
        r.origem,
        String(r.valor).replace('.', ','),
      ]),
      ...data.despesas.map((d) => [
        'Despesa',
        d.data,
        d.descricao,
        d.categoria,
        d.situacao === 'paga' ? 'Paga' : 'A pagar',
        d.origem,
        String(-d.valor).replace('.', ','),
      ]),
    ];
    downloadBlob(toCSV(rows), `norteia-mei-lancamentos-${todayISO()}.csv`, 'text/csv;charset=utf-8');
    toast('Planilha exportada com seus lançamentos.');
  };

  const ano = yearOf(todayISO());
  const guiasAbertasCount = data
    ? guiasDoAno(ano, data.dasPagamentos, data.company).filter(
        (g) => g.status === 'aberta' || g.status === 'atrasada',
      ).length
    : 0;
  const clientesCount = data?.clientes?.length || 0;
  const orientacoesCount = derived?.orientacoes?.length || 0;
  const notificacoes = derived?.notificacoes || [];
  const naoLidas = notificacoes.filter((n) => !n.lida).length;

  // Abas principais dentro da pílula central (idênticas à referência visual)
  const ABAS_HEADER = [
    {
      to: '/',
      label: 'Visão Geral',
      match: (p) => p === '/',
    },
    {
      to: '/das',
      label: 'Faturamento & DAS',
      badge: guiasAbertasCount,
      badgeTone: 'warn',
      match: (p) => p.startsWith('/das'),
    },
    {
      to: '/notas',
      label: 'Notas Fiscais (NFS-e)',
      match: (p) => p.startsWith('/notas'),
    },
    {
      to: '/clientes',
      label: 'Clientes',
      badge: clientesCount,
      badgeTone: 'neutral',
      match: (p) => p.startsWith('/clientes'),
    },
    {
      to: '/financeiro',
      label: 'Despesas',
      match: (p) => p.startsWith('/financeiro'),
    },
    {
      to: '/declaracao',
      label: 'Declaração DASN',
      match: (p) => p.startsWith('/declaracao'),
    },
  ];

  const emOrientacao = ['/saude', '/simulador', '/contadores'].some((p) =>
    location.pathname.startsWith(p),
  );

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      {/* =====================================================================
          HEADER ESTILO PÍLULA (conforme imagem de referência enviada)
         ===================================================================== */}
      <header
        className={`sticky top-0 z-40 transition-all duration-200 ${
          rolou ? 'glass py-2.5 shadow-sm' : 'bg-transparent py-4'
        }`}
        style={rolou ? { borderBottom: '1px solid var(--glass-border)' } : undefined}
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Esquerda: Logo com texto ao lado + selo Exemplo ao lado da logo + dados do usuário abaixo */}
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <div className="inline-grid items-start shrink-0">
              <div className="col-start-1 row-start-1 flex items-center gap-2">
                <Link
                  to="/"
                  aria-label="Norteia MEI — Ir para Visão Geral"
                  className="block select-none shrink-0"
                >
                  <img
                    src="/brand/logo-full-light.png"
                    alt="Norteia MEI"
                    className="block dark:hidden h-[58px] sm:h-[66px] w-auto object-contain opacity-90"
                  />
                  <img
                    src="/brand/logo-full-dark.png"
                    alt="Norteia MEI"
                    className="hidden dark:block h-[58px] sm:h-[66px] w-auto object-contain opacity-95"
                  />
                </Link>

                {/* Indicador de sincronização e selo Exemplo ao lado da logo, acima dos dados do usuário */}
                <div className="hidden sm:flex items-center gap-1.5 mt-2 sm:mt-0.5">
                  <span
                    className="w-2 h-2 ml-1 rounded-full bg-pos shrink-0"
                    title="Dados sincronizados no navegador"
                  />
                  {sessao?.modo === 'demo' && (
                    <button
                      type="button"
                      onClick={() => trocarModo('real')}
                      title="Alternar para seus dados"
                      className="inline-flex items-center rounded-full bg-accent-soft text-accent px-2 py-0.5 text-[10px] font-medium"
                    >
                      Exemplo
                    </button>
                  )}
                </div>
              </div>

              {/* Dados do usuário posicionados exatamente abaixo da barra horizontal da logo */}
              <div className="col-start-1 row-start-1 pl-[58px] sm:pl-[66px] pt-[42px] sm:pt-[48px] pointer-events-none">
                <button
                  type="button"
                  onClick={copiarCnpj}
                  title="Clique para copiar seu CNPJ (apenas números)"
                  className="pointer-events-auto text-[10.5px] sm:text-[11px] leading-none text-ink2 hover:text-ink mt-1.5 flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <span className="max-w-[110px] sm:max-w-[130px] truncate font-medium">
                    {data?.company?.nomeFantasia || 'Lucas Silva Design'}
                  </span>
                  <span className="opacity-60">•</span>
                  <span className="num">{maskCNPJ(data?.company?.cnpj || '')}</span>
                  {cnpjCopiado ? (
                    <Check className="w-3 h-3 text-pos shrink-0" />
                  ) : (
                    <Copy className="w-2.5 h-2.5 opacity-65 shrink-0" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Centro: Pílula horizontal ampliada com as 6 abas + item extra de Orientação */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center justify-center shrink-0 rounded-full px-2 py-1.5 glass shadow-sm gap-0.5"
            style={{
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-highlight), var(--card-shadow)',
            }}
          >
            {ABAS_HEADER.map((tab) => {
              const ativo = tab.match(location.pathname);
              return (
                <Link
                  key={tab.to}
                  to={tab.to}
                  className={`relative px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap select-none ${
                    ativo ? 'text-ink dark:text-white font-semibold' : 'text-ink2 hover:text-ink'
                  }`}
                >
                  {ativo && (
                    <motion.span
                      layoutId="header-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-[#DFE5EC] border border-[#CBD4DF] dark:bg-[#22324C] dark:border-accent/35 shadow-sm"
                      style={{ zIndex: 0 }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`relative z-10 num text-[11px] font-semibold min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center ${
                        tab.badgeTone === 'warn'
                          ? 'bg-[#E86A33] text-white'
                          : ativo
                          ? 'bg-surface/90 text-ink dark:bg-white/20 dark:text-white'
                          : 'bg-sunken text-ink2'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Item extra "Orientação" dentro da pílula para Saúde do MEI, Simulador e Contadores */}
            <div className="relative" ref={orientacaoRef}>
              <button
                type="button"
                onClick={() => setOrientacaoMenuAberto((v) => !v)}
                aria-expanded={orientacaoMenuAberto}
                className={`relative px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap select-none ${
                  emOrientacao ? 'text-ink dark:text-white font-semibold' : 'text-ink2 hover:text-ink'
                }`}
              >
                {emOrientacao && (
                  <motion.span
                    layoutId="header-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[#DFE5EC] border border-[#CBD4DF] dark:bg-[#22324C] dark:border-accent/35 shadow-sm"
                    style={{ zIndex: 0 }}
                  />
                )}
                <span className="relative z-10">Orientação</span>
                {orientacoesCount > 0 && (
                  <span className="relative z-10 w-2 h-2 rounded-full bg-pos" />
                )}
                <ChevronDown className="relative z-10 w-3.5 h-3.5 opacity-75" />
              </button>

              <AnimatePresence>
                {orientacaoMenuAberto && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2.5 w-60 glass rounded-card p-1.5 shadow-xl z-50"
                    style={{ border: '1px solid var(--glass-border)' }}
                  >
                    {[
                      { to: '/saude', label: 'Saúde do MEI', Icon: HeartPulse, badge: orientacoesCount },
                      { to: '/simulador', label: 'Simulador de limite', Icon: Gauge },
                      { to: '/contadores', label: 'Contadores', Icon: Building2 },
                    ].map(({ to, label, Icon, badge }) => (
                      <Link
                        key={to}
                        to={to}
                        className="px-3 py-2.5 rounded-ctl text-body text-ink2 hover:text-ink hover:bg-sunken/70 flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-accent" />
                          <span>{label}</span>
                        </span>
                        {badge > 0 && (
                          <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent">
                            {badge}
                          </span>
                        )}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          {/* Direita: Botões circulares (Sino com bolinha amarela + Avatar LS; busca/tema no mobile) */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Busca no celular/tablet */}
            <button
              type="button"
              onClick={() => setBuscaAberta(true)}
              aria-label="Buscar notas, clientes e lançamentos (Ctrl+K)"
              title="Buscar (Ctrl+K)"
              className="xl:hidden w-10 h-10 rounded-full bg-surface text-ink2 hover:text-ink flex items-center justify-center transition-all"
              style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Alternar modo no celular/tablet (no desktop fica no menu lateral) */}
            <div
              className="xl:hidden w-10 h-10 rounded-full bg-surface flex items-center justify-center overflow-hidden"
              style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
            >
              <ThemeToggle className="!min-w-0 !min-h-0 w-10 h-10 !rounded-full" />
            </div>

            {/* Notificações: botão circular com bolinha âmbar no sino (idêntico à imagem) */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifAberto((v) => !v)}
                aria-label={naoLidas > 0 ? `Notificações (${naoLidas} novas)` : 'Notificações'}
                aria-expanded={notifAberto}
                className="relative w-10 h-10 rounded-full bg-surface text-ink2 hover:text-ink flex items-center justify-center transition-all"
                style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
              >
                <Bell className="w-4 h-4" />
                {naoLidas > 0 && (
                  <span className="absolute top-2 right-2.5 w-2.5 h-2.5 rounded-full bg-[#F59E0B] ring-2 ring-surface" />
                )}
              </button>

              <AnimatePresence>
                {notifAberto && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2.5 w-80 sm:w-96 glass rounded-card p-4 shadow-xl z-50"
                    style={{ border: '1px solid var(--glass-border)' }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-line">
                      <span className="text-body font-semibold text-ink">Avisos da plataforma</span>
                      {naoLidas > 0 && (
                        <button
                          type="button"
                          onClick={() => marcarNotificacoesLidas(notificacoes.map((n) => n.id))}
                          className="btn btn-link text-aux"
                        >
                          Marcar como lidos
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-line scroll-thin">
                      {notificacoes.length === 0 ? (
                        <p className="text-aux text-ink3 py-6 text-center">Tudo em dia por aqui.</p>
                      ) : (
                        notificacoes.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              marcarNotificacoesLidas([n.id]);
                              setNotifAberto(false);
                              navigate(n.to);
                            }}
                            className="w-full text-left py-3 px-2 hover:bg-sunken/60 rounded-ctl transition-colors flex items-start gap-2.5"
                          >
                            <span
                              className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                                n.gravidade === 'risco' ? 'bg-risk' : n.gravidade === 'atencao' ? 'bg-warn' : 'bg-accent'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className={`text-body ${n.lida ? 'text-ink2' : 'font-semibold text-ink'}`}>
                                {n.titulo}
                              </p>
                              <p className="text-aux text-ink3 line-clamp-2 mt-0.5">{n.texto}</p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Avatar circular LS (idêntico à imagem) */}
            <div className="relative" ref={avatarRef}>
              <button
                type="button"
                onClick={() => setAvatarAberto((v) => !v)}
                aria-label="Menu da conta"
                aria-expanded={avatarAberto}
                className="w-10 h-10 rounded-full bg-sunken dark:bg-[#1E2D45] text-ink text-aux font-semibold inline-flex items-center justify-center select-none transition-all hover:opacity-90"
                style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
              >
                {initials(data?.company?.nomeFantasia || data?.company?.nome || 'Lucas Silva')}
              </button>

              <AnimatePresence>
                {avatarAberto && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2.5 w-64 glass rounded-card p-2 shadow-xl z-50"
                    style={{ border: '1px solid var(--glass-border)' }}
                  >
                    <div className="px-3 py-2.5 border-b border-line">
                      <p className="text-body font-semibold text-ink truncate">{data?.company?.nome || 'Lucas'}</p>
                      <p className="text-aux text-ink3 truncate">{data?.company?.email || sessao?.email}</p>
                    </div>
                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => { setAvatarAberto(false); navigate('/configuracoes?secao=perfil'); }}
                        className="w-full text-left px-3 py-2 rounded-ctl text-body text-ink2 hover:text-ink hover:bg-sunken/60 flex items-center gap-2.5"
                      >
                        <User className="w-4 h-4" /> Perfil e empresa
                      </button>
                      <button
                        type="button"
                        onClick={() => { setAvatarAberto(false); navigate('/configuracoes?secao=privacidade'); }}
                        className="w-full text-left px-3 py-2 rounded-ctl text-body text-ink2 hover:text-ink hover:bg-sunken/60 flex items-center gap-2.5"
                      >
                        <Shield className="w-4 h-4" /> Privacidade
                      </button>
                      <button
                        type="button"
                        onClick={() => { setAvatarAberto(false); exportarPlanilha(); }}
                        className="w-full text-left px-3 py-2 rounded-ctl text-body text-ink2 hover:text-ink hover:bg-sunken/60 flex items-center gap-2.5"
                      >
                        <Download className="w-4 h-4" /> Exportar meus dados
                      </button>
                    </div>
                    <div className="pt-1 border-t border-line">
                      <button
                        type="button"
                        onClick={() => { setAvatarAberto(false); sair(); navigate('/entrar'); }}
                        className="w-full text-left px-3 py-2 rounded-ctl text-body text-risk hover:bg-risk-soft/60 flex items-center gap-2.5"
                      >
                        <LogOut className="w-4 h-4" /> Sair
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* =====================================================================
          CONTAINER CENTRAL (max-w-7xl): MENU LATERAL RENTE AOS ELEMENTOS + CONTEÚDO
         ===================================================================== */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pb-20 lg:pb-0 flex items-start gap-3.5">
        <aside
          aria-label="Ações rápidas"
          className="hidden xl:flex flex-col items-center gap-2.5 sticky top-[calc(50vh-156px)] z-30 shrink-0 rounded-[28px] p-2 bg-[#E3E8EF]/95 text-ink dark:bg-[#101B2D]/95 dark:text-white backdrop-blur-xl shadow-lg"
          style={{ border: '1px solid var(--glass-border)' }}
        >
          <button
            type="button"
            onClick={() => setBuscaAberta(true)}
            aria-label="Buscar notas, clientes e lançamentos (Ctrl+K)"
            title="Buscar (Ctrl+K)"
            className="w-10 h-10 rounded-full text-ink2 hover:text-ink hover:bg-black/5 dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => abrirRegistrar('receita')}
            aria-label="Registrar receita ou despesa"
            title="Registrar movimentação (+)"
            className="w-10 h-10 rounded-full bg-pos/15 hover:bg-pos/25 dark:bg-white/15 dark:hover:bg-white/25 text-pos flex items-center justify-center transition-transform active:scale-95"
          >
            <Plus className="w-5 h-5" />
          </button>

          <NavLink
            to="/simulador"
            aria-label="Simulador de limite anual"
            title="Simulador de limite"
            className={({ isActive }) =>
              `w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                isActive
                  ? 'bg-[#CFD7E3] text-ink dark:bg-white/20 dark:text-white'
                  : 'text-ink2 hover:text-ink hover:bg-black/5 dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10'
              }`
            }
          >
            <Gauge className="w-4 h-4" />
          </NavLink>

          <button
            type="button"
            onClick={() => abrirAssistente(true)}
            aria-label="Abrir assistente guiado"
            title="Assistente guiado"
            className="w-10 h-10 rounded-full text-pos hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {/* Alternar modo claro e escuro acima do botão de configuração */}
          <ThemeToggle className="!min-w-0 !min-h-0 w-10 h-10 !rounded-full text-ink2 hover:text-ink hover:bg-black/5 dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10" />

          <NavLink
            to="/configuracoes"
            aria-label="Configurações e privacidade"
            title="Configurações e privacidade"
            className={({ isActive }) =>
              `w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                isActive
                  ? 'bg-[#CFD7E3] text-ink dark:bg-white/20 dark:text-white'
                  : 'text-ink2 hover:text-ink hover:bg-black/5 dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10'
              }`
            }
          >
            <Settings className="w-4 h-4" />
          </NavLink>
        </aside>

        {/* Área de conteúdo principal + rodapé alinhados à grade max-w-7xl */}
        <div className="flex-1 min-w-0 flex flex-col min-h-[calc(100vh-80px)]">
          <main className="flex-1 w-full py-4 md:py-6">
            {children}
          </main>

          <footer className="w-full py-6 border-t border-line text-aux text-ink2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <p>
              Norteia MEI © {ano} • Ferramenta independente. Não é um serviço oficial do governo.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href={cfg.links.regrasMei}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ink underline-offset-4 hover:underline"
              >
                Regras MEI
              </a>
              <button
                type="button"
                onClick={() => abrirAssistente('sem-faturar')}
                className="hover:text-ink underline-offset-4 hover:underline"
              >
                Previdência (INSS)
              </button>
              <Link to="/configuracoes?secao=privacidade" className="hover:text-ink underline-offset-4 hover:underline">
                Segurança & Privacidade
              </Link>
            </div>
          </footer>
        </div>
      </div>

      {/* =====================================================================
          CELULAR / TABLET (<1024 px): botão "+" flutuante e barra inferior
         ===================================================================== */}
      <div className="lg:hidden fixed bottom-20 right-4 z-30 flex flex-col items-end gap-2">
        <AnimatePresence>
          {fabAberto && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col items-end gap-2"
            >
              <button
                type="button"
                onClick={() => { setFabAberto(false); abrirAssistente(true); }}
                className="glass rounded-full px-4 py-2.5 shadow-lg text-body font-medium text-ink flex items-center gap-2"
                style={{ border: '1px solid var(--glass-border)' }}
              >
                <MessageSquare className="w-4 h-4 text-accent" /> Assistente
              </button>
              <button
                type="button"
                onClick={() => { setFabAberto(false); abrirRegistrar('receita'); }}
                className="glass rounded-full px-4 py-2.5 shadow-lg text-body font-medium text-ink flex items-center gap-2"
                style={{ border: '1px solid var(--glass-border)' }}
              >
                <Plus className="w-4 h-4 text-pos" /> Registrar movimentação
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <button
          type="button"
          onClick={() => setFabAberto((v) => !v)}
          aria-label="Ações rápidas: Registrar e Assistente"
          aria-expanded={fabAberto}
          className="w-12 h-12 rounded-full bg-primary text-primary-ink shadow-lg flex items-center justify-center"
        >
          <Plus className={`w-6 h-6 transition-transform duration-150 ${fabAberto ? 'rotate-45' : ''}`} />
        </button>
      </div>

      <nav
        aria-label="Navegação inferior"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 glass grid grid-cols-5 items-center px-1"
        style={{ borderTop: '1px solid var(--glass-border)' }}
      >
        {[
          { to: '/', label: 'Início', Icon: Home, end: true },
          { to: '/das', label: 'DAS', Icon: CalendarCheck2, badge: guiasAbertasCount },
          { to: '/notas', label: 'Notas', Icon: FileText },
          { to: '/financeiro', label: 'Despesas', Icon: Wallet },
        ].map(({ to, label, Icon, badge, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-ctl text-[11px] font-medium ${
                isActive ? 'text-accent' : 'text-ink3 hover:text-ink'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
            {badge > 0 && (
              <span className="absolute top-1 right-4 w-4 h-4 rounded-full bg-[#E86A33] text-white text-[10px] font-semibold flex items-center justify-center num">
                {badge}
              </span>
            )}
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setMaisAberto(true)}
          className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-ctl text-[11px] font-medium text-ink3 hover:text-ink"
        >
          <MoreHorizontal className="w-5 h-5" />
          <span>Mais</span>
        </button>
      </nav>

      {/* Gaveta "Mais" em telas menores */}
      <Drawer
        open={maisAberto}
        onClose={() => setMaisAberto(false)}
        title="Mais áreas"
        subtitle={`${data?.company?.nomeFantasia || 'Meu MEI'} · ${maskCNPJ(data?.company?.cnpj || '')}`}
      >
        <div className="space-y-2">
          {[
            { to: '/clientes', label: 'Clientes', Icon: Users },
            { to: '/declaracao', label: 'Declaração DASN', Icon: FileCheck2 },
            { to: '/saude', label: 'Saúde do MEI', Icon: HeartPulse },
            { to: '/simulador', label: 'Simulador de limite', Icon: Gauge },
            { to: '/contadores', label: 'Contadores', Icon: Building2 },
            { to: '/configuracoes', label: 'Configurações e privacidade', Icon: Settings },
          ].map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMaisAberto(false)}
              className="card p-3.5 flex items-center gap-3 text-body font-medium text-ink"
            >
              <Icon className="w-5 h-5 text-accent" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
