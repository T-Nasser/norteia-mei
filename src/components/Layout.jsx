import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Search, Plus, MessageSquare, Bell, Copy, Check, Home, CalendarCheck2,
  Wallet, Users, Settings, LayoutGrid, LogOut, Download, Shield, User,
  ChevronDown, ChevronRight, Calculator, Receipt, Smartphone, Compass,
} from 'lucide-react';
import { ThemeToggle, Drawer } from './ui';
import { useStore } from '@/data/store';
import { repository } from '@/data/repository';
import { useUI } from './UIContext';
import { useMissions } from '@/features/missoes/MissionsContext';
import { useToast } from './Toast';
import { maskCNPJ } from '@/lib/cnpj';
import { onlyDigits, initials } from '@/lib/format';
import { copyText, downloadBlob, toCSV } from '@/lib/download';
import { fiscalConfig as cfg } from '@/data/publicConfig';
import { guiasDoAno } from '@/data/calc';
import { yearOf, todayISO } from '@/lib/dates';

export function Layout({ children }) {
  const { data, derived, sessao, sair, limparDadosExemplo, marcarNotificacoesLidas } = useStore();
  const { setBuscaAberta, abrirRegistrar, abrirAssistente } = useUI();
  const {
    openDrawer: abrirMissoes,
    completedCount: missoesConcluidas,
    totalMissions: totalMissoes,
    hasPendingMissions: temMissoesPendentes,
    allCompleted: todasMissoesConcluidas,
    shouldShowPulse: pulsarMissoes,
  } = useMissions() || {
    completedCount: 0,
    totalMissions: 7,
    hasPendingMissions: true,
    allCompleted: false,
    shouldShowPulse: false,
  };
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();

  const [rolou, setRolou] = useState(false);
  const [notifAberto, setNotifAberto] = useState(false);
  const [avatarAberto, setAvatarAberto] = useState(false);
  const [orientacaoMenuAberto, setOrientacaoMenuAberto] = useState(false);
  const [maisAberto, setMaisAberto] = useState(false);
  const [fabAberto, setFabAberto] = useState(false);
  const [cnpjCopiado, setCnpjCopiado] = useState(false);
  const [precoCertoNovoVisto, setPrecoCertoNovoVisto] = useState(() => repository.getPrecoCertoNovoVisto());
  // Quantidade de itens movidos da pílula para "Mais" quando falta largura (0 a 3: Despesas, Clientes, Recibos)
  const [itensMovidosCount, setItensMovidosCount] = useState(0);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true),
  );

  const notifRef = useRef(null);
  const avatarRef = useRef(null);
  const orientacaoRef = useRef(null);
  const headerContainerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setRolou((prev) => (prev ? y > 4 : y > 16));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      toast('Norteia MEI instalado como aplicativo!');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [toast]);

  const instalarApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    toast('No menu do seu navegador, toque em "Adicionar à tela inicial" ou "Instalar app".', 'info');
  };

  useEffect(() => {
    setNotifAberto(false);
    setAvatarAberto(false);
    setOrientacaoMenuAberto(false);
    setMaisAberto(false);
    setFabAberto(false);
    if (location.pathname.startsWith('/preco-certo')) {
      repository.setPrecoCertoNovoVisto(true);
      setPrecoCertoNovoVisto(true);
    } else {
      setPrecoCertoNovoVisto(repository.getPrecoCertoNovoVisto());
    }
  }, [location.pathname, location.search]);

  // Regra de falta de espaço na pílula: padrão de 6 pílulas principais + submenu Orientação no desktop.
  // Conforme a tela for reduzindo de largura, move proporcionalmente Despesas, Clientes e Recibos para o submenu Orientação.
  useEffect(() => {
    const calcularOverflow = () => {
      const w = window.innerWidth;
      if (w >= 1060) {
        setItensMovidosCount(0); // Exibe sempre as 6 pílulas principais + Orientação no desktop
      } else if (w >= 940) {
        setItensMovidosCount(1); // 1º: Move Despesas para Orientação ao reduzir a largura
      } else if (w >= 820) {
        setItensMovidosCount(2); // 2º: Move Despesas + Clientes para Orientação
      } else {
        setItensMovidosCount(3); // 3º: Move Despesas + Clientes + Recibos para Orientação
      }
    };
    calcularOverflow();
    window.addEventListener('resize', calcularOverflow);
    return () => window.removeEventListener('resize', calcularOverflow);
  }, []);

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

  // Abas principais dentro da pílula central (pilares protegidos: Visão Geral, Financeiro, Preço Certo, Meu CNPJ)
  // Ordem: 1. Visão Geral, 2. Financeiro, 3. Preço Certo, 4. Meu CNPJ, 5. Clientes, 6. Recibos
  const TODAS_ABAS_HEADER = [
    {
      id: 'visao',
      to: '/',
      label: 'Visão Geral',
      protegida: true,
      match: (p) => p === '/',
    },
    {
      id: 'financeiro',
      to: '/financeiro',
      label: 'Financeiro',
      Icon: Wallet,
      protegida: true,
      match: (p) => p.startsWith('/financeiro'),
    },
    {
      id: 'preco-certo',
      to: '/preco-certo',
      label: 'Preço Certo',
      title: 'Calcule o preço do seu produto ou serviço',
      isNovo: !precoCertoNovoVisto,
      protegida: true,
      match: (p) => p.startsWith('/preco-certo'),
    },
    {
      id: 'das',
      to: '/das',
      label: 'Meu CNPJ',
      badge: guiasAbertasCount,
      badgeTone: 'warn',
      protegida: true,
      match: (p) => ['/das', '/declaracao', '/saude', '/simulador'].some((prefix) => p.startsWith(prefix)),
    },
    {
      id: 'clientes',
      to: '/clientes',
      label: 'Clientes',
      Icon: Users,
      badge: clientesCount,
      badgeTone: 'neutral',
      ordemOverflow: 1, // 1º a ser movido para Mais caso falte largura
      match: (p) => p.startsWith('/clientes'),
    },
    {
      id: 'notas',
      to: '/notas',
      label: 'Recibos',
      Icon: Receipt,
      ordemOverflow: 2, // 2º a ser movido para Mais se tela for muito reduzida
      match: (p) => p.startsWith('/notas'),
    },
  ];

  const ABAS_HEADER = TODAS_ABAS_HEADER.filter(
    (tab) => tab.protegida || tab.ordemOverflow > itensMovidosCount,
  );
  const ABAS_MOVIDAS = TODAS_ABAS_HEADER.filter(
    (tab) => !tab.protegida && tab.ordemOverflow <= itensMovidosCount,
  );

  const orientacaoTotalPendentes = ABAS_MOVIDAS.reduce((acc, t) => acc + (t.badge || 0), 0);

  const emOrientacao = ABAS_MOVIDAS.some((t) => t.match(location.pathname));

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink w-full max-w-full overflow-x-hidden">
      {/* =====================================================================
          HEADER ESTILO PÍLULA (conforme imagem de referência enviada)
         ===================================================================== */}
      <header
        className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-200 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 sm:pt-[calc(0.875rem+env(safe-area-inset-top))] sm:pb-3.5 ${
          rolou ? 'glass shadow-sm' : 'bg-transparent border-transparent'
        }`}
        style={rolou ? { borderBottomColor: 'var(--glass-border)' } : undefined}
      >
        <div
          ref={headerContainerRef}
          className="w-full max-w-7xl mx-auto pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-6 flex items-center justify-between gap-2 sm:gap-3 min-w-0"
        >
          {/* Esquerda: Logo com texto ao lado + selo Exemplo ao lado da logo + dados do usuário abaixo */}
          <div className="flex items-center gap-2 shrink-0">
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
                    className="block dark:hidden h-10 sm:h-[58px] md:h-[66px] w-auto max-w-[135px] sm:max-w-none object-contain opacity-90"
                  />
                  <img
                    src="/brand/logo-full-dark.png"
                    alt="Norteia MEI"
                    className="hidden dark:block h-10 sm:h-[58px] md:h-[66px] w-auto max-w-[135px] sm:max-w-none object-contain opacity-95"
                  />
                </Link>

                {/* Indicador de sincronização e selo Exemplo ao lado da logo, acima dos dados do usuário */}
                <div className="hidden sm:flex items-center gap-1.5 mt-2 sm:mt-0.5">
                  <span
                    className="w-2 h-2 ml-1 rounded-full bg-pos shrink-0"
                    title="Dados sincronizados no navegador"
                  />
                  {derived?.temDadosExemplo && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await limparDadosExemplo();
                          toast('Dados de exemplo removidos! Seus registros reais foram preservados.');
                        } catch (err) {
                          toast(err?.message || 'Não foi possível remover os dados de exemplo.', 'warn');
                        }
                      }}
                      title="Remover registros fictícios de exemplo em 1 clique"
                      className="inline-flex items-center rounded-full bg-accent-soft text-accent px-2 py-0.5 text-[10px] font-medium hover:opacity-90 transition-opacity"
                    >
                      Exemplo · Limpar
                    </button>
                  )}
                </div>
              </div>

              {/* Dados do usuário posicionados exatamente abaixo da barra horizontal da logo */}
              <div className="col-start-1 row-start-1 pl-[42px] sm:pl-[58px] md:pl-[66px] pt-[30px] sm:pt-[42px] md:pt-[48px] pointer-events-none">
                <button
                  type="button"
                  onClick={copiarCnpj}
                  title="Clique para copiar seu CNPJ (apenas números)"
                  className="pointer-events-auto text-[10px] sm:text-[11px] leading-none text-ink2 hover:text-ink mt-1 flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <span className="max-w-[80px] xs:max-w-[110px] sm:max-w-[140px] truncate font-medium">
                    {data?.company?.nomeFantasia || 'Lucas Silva Design'}
                  </span>
                  <span className="opacity-60">•</span>
                  <span className="num whitespace-nowrap">{maskCNPJ(data?.company?.cnpj || '')}</span>
                  {cnpjCopiado ? (
                    <Check className="w-3 h-3 text-pos shrink-0" />
                  ) : (
                    <Copy className="w-2.5 h-2.5 opacity-65 shrink-0" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Centro: Pílula horizontal ampliada com as abas + item extra de Orientação */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center justify-center shrink-0 rounded-full px-1.5 xl:px-2 py-1.5 glass shadow-sm gap-0.5"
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
                  title={tab.title}
                  className={`relative px-2.5 xl:px-3.5 py-1.5 xl:py-2 rounded-full text-[12px] xl:text-[13px] font-medium transition-colors flex items-center gap-1 xl:gap-1.5 whitespace-nowrap select-none ${
                    ativo ? 'text-ink dark:text-white font-semibold' : 'text-ink2 hover:text-ink'
                  }`}
                >
                  {ativo && (
                    <motion.span
                      layoutId={prefersReducedMotion ? undefined : 'header-nav-pill'}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 34 }
                      }
                      className="absolute inset-0 rounded-full bg-[#DFE5EC] border border-[#CBD4DF] dark:bg-[#22324C] dark:border-accent/35 shadow-sm"
                      style={{ zIndex: 0 }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  {tab.isNovo && (
                    <span className="relative z-10 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                      Novo
                    </span>
                  )}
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

            {/* Submenu dinâmico "Mais" na pílula somente quando a tela reduzir e mover abas */}
            {ABAS_MOVIDAS.length > 0 && (
              <div className="relative" ref={orientacaoRef}>
                <button
                  type="button"
                  onClick={() => setOrientacaoMenuAberto((v) => !v)}
                  aria-expanded={orientacaoMenuAberto}
                  className={`relative px-2.5 xl:px-3 py-1.5 xl:py-2 rounded-full text-[12px] xl:text-[13px] font-medium transition-colors flex items-center gap-1 xl:gap-1.5 whitespace-nowrap select-none ${
                    emOrientacao ? 'text-ink dark:text-white font-semibold' : 'text-ink2 hover:text-ink'
                  }`}
                >
                  {emOrientacao && (
                    <motion.span
                      layoutId={prefersReducedMotion ? undefined : 'header-nav-pill'}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 34 }
                      }
                      className="absolute inset-0 rounded-full bg-[#DFE5EC] border border-[#CBD4DF] dark:bg-[#22324C] dark:border-accent/35 shadow-sm"
                      style={{ zIndex: 0 }}
                    />
                  )}
                  <span className="relative z-10">Mais</span>
                  {orientacaoTotalPendentes > 0 && (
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
                      {ABAS_MOVIDAS.map(({ to, label, Icon, badge }) => (
                        <Link
                          key={to}
                          to={to}
                          className="px-3 py-2.5 rounded-ctl text-body text-ink2 hover:text-ink hover:bg-sunken/70 flex items-center justify-between gap-2"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            {Icon && <Icon className="w-4 h-4 text-accent" />}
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
            )}
          </nav>

          {/* Direita: Botões circulares (Missões desktop + Sino com bolinha amarela + Avatar LS; busca/tema no mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Atalho dinâmico de Missões no desktop (>= lg): visível enquanto houver pendentes */}
            {abrirMissoes && temMissoesPendentes && (
              <button
                type="button"
                onClick={abrirMissoes}
                aria-label={`Abrir Missões do MEI (${missoesConcluidas} de ${totalMissoes} concluídas)`}
                title={`Missões do MEI (${missoesConcluidas}/${totalMissoes})`}
                className="relative hidden lg:inline-flex items-center gap-2 h-10 px-2.5 xl:px-3.5 rounded-full bg-surface text-ink2 hover:text-ink transition-all shrink-0"
                style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
              >
                <Compass className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline text-aux font-medium text-ink">Missões</span>
                <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                  {missoesConcluidas}/{totalMissoes}
                </span>
                {pulsarMissoes && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-surface"
                  />
                )}
              </button>
            )}

            {/* Busca no celular/tablet */}
            <button
              type="button"
              onClick={() => setBuscaAberta(true)}
              aria-label="Buscar notas, clientes e lançamentos (Ctrl+K)"
              title="Buscar (Ctrl+K)"
              className="xl:hidden w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-surface text-ink2 hover:text-ink flex items-center justify-center transition-all"
              style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            {/* Alternar modo no celular/tablet (no desktop fica na barra lateral vertical) */}
            <div className="xl:hidden flex items-center">
              <ThemeToggle />
            </div>

            {/* Notificações: botão circular com bolinha âmbar no sino (idêntico à imagem) */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifAberto((v) => !v)}
                aria-label={naoLidas > 0 ? `Notificações (${naoLidas} novas)` : 'Notificações'}
                aria-expanded={notifAberto}
                className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-surface text-ink2 hover:text-ink flex items-center justify-center transition-all"
                style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
              >
                <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                {naoLidas > 0 && (
                  <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2.5 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#F59E0B] ring-2 ring-surface" />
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

            {/* Avatar circular LS (desktop; no mobile fica no menu "Mais") */}
            <div className="hidden lg:block relative" ref={avatarRef}>
              <button
                type="button"
                onClick={() => setAvatarAberto((v) => !v)}
                aria-label="Menu da conta"
                aria-expanded={avatarAberto}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-sunken dark:bg-[#1E2D45] text-ink text-[11px] sm:text-aux font-semibold inline-flex items-center justify-center select-none transition-all hover:opacity-90"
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
                      {abrirMissoes && (
                        <button
                          type="button"
                          onClick={() => { setAvatarAberto(false); abrirMissoes(); }}
                          className="w-full text-left px-3 py-2 rounded-ctl text-body text-ink2 hover:text-ink hover:bg-sunken/60 flex items-center justify-between gap-2"
                        >
                          <span className="inline-flex items-center gap-2.5 min-w-0">
                            <Compass className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                            <span className="truncate">Missões do MEI</span>
                          </span>
                          <span
                            className={`num text-[11px] font-semibold px-1.5 py-0.5 rounded-full leading-none shrink-0 ${
                              todasMissoesConcluidas
                                ? 'bg-pos-soft text-pos'
                                : 'bg-accent-soft text-accent'
                            }`}
                          >
                            {todasMissoesConcluidas
                              ? 'Concluído'
                              : `${missoesConcluidas}/${totalMissoes}`}
                          </span>
                        </button>
                      )}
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
                      {!isStandalone && (
                        <button
                          type="button"
                          onClick={() => { setAvatarAberto(false); instalarApp(); }}
                          className="w-full text-left px-3 py-2 rounded-ctl text-body text-accent hover:bg-accent-soft/50 flex items-center gap-2.5 font-medium"
                        >
                          <Smartphone className="w-4 h-4" /> Instalar aplicativo
                        </button>
                      )}
                    </div>
                    <div className="pt-1 border-t border-line">
                      <button
                        type="button"
                        onClick={async () => { setAvatarAberto(false); await sair(); navigate('/'); }}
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
      {(() => {
        const searchParams = new URLSearchParams(location.search);
        const temBarraPrecoCerto =
          location.pathname.startsWith('/preco-certo') &&
          searchParams.get('aba') !== 'salvos';
        return (
      <div
        className={`flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:pb-0 flex items-start gap-3.5 min-w-0 ${
          temBarraPrecoCerto
            ? 'pb-[calc(10rem+env(safe-area-inset-bottom))]'
            : 'pb-24'
        }`}
      >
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

          <button
            type="button"
            onClick={() => abrirAssistente(true)}
            aria-label="Abrir assistente guiado"
            title="Assistente guiado"
            className="w-10 h-10 rounded-full text-pos hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {/* Switch Dia/Noite vertical encaixado na barra lateral */}
          <ThemeToggle orientation="vertical" className="my-0.5" />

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

          <footer className="w-full pt-7 border-t border-line text-aux text-ink2 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
            <p className="text-ink3 leading-relaxed">
              Norteia MEI © {ano} · Ferramenta independente. Não é um serviço oficial do governo.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 sm:gap-5 shrink-0">
              <a
                href={cfg.links.regrasMei}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent sm:text-ink2 hover:text-ink underline-offset-4 hover:underline"
              >
                Regras MEI
              </a>
              <span aria-hidden="true" className="sm:hidden text-ink3">·</span>
              <button
                type="button"
                onClick={() => abrirAssistente()}
                className="text-accent sm:text-ink2 hover:text-ink underline-offset-4 hover:underline"
              >
                Tirar dúvidas
              </button>
              <span aria-hidden="true" className="sm:hidden text-ink3">·</span>
              <Link
                to="/configuracoes?secao=privacidade"
                className="text-accent sm:text-ink2 hover:text-ink underline-offset-4 hover:underline"
              >
                <span className="sm:hidden">Privacidade</span>
                <span className="hidden sm:inline">Segurança & Privacidade</span>
              </Link>
            </div>
          </footer>
        </div>
      </div>
        );
      })()}

      {/* =====================================================================
          CELULAR / TABLET (<1024 px): botão "+" flutuante e barra inferior
         ===================================================================== */}
      {(() => {
        if (location.pathname.startsWith('/financeiro')) return null;
        const searchParams = new URLSearchParams(location.search);
        const temBarraPrecoCerto =
          location.pathname.startsWith('/preco-certo') &&
          searchParams.get('aba') !== 'salvos';
        return (
          <div
            className={`lg:hidden fixed right-4 z-30 flex flex-col items-end gap-2 transition-all duration-200 ${
              temBarraPrecoCerto
                ? 'bottom-[calc(130px+env(safe-area-inset-bottom))]'
                : 'bottom-[calc(5rem+env(safe-area-inset-bottom))]'
            }`}
          >
            <AnimatePresence>
              {fabAberto && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="flex flex-col items-end gap-2"
                >
                  {abrirMissoes && temMissoesPendentes && (
                    <button
                      type="button"
                      onClick={() => { setFabAberto(false); abrirMissoes(); }}
                      className="glass rounded-full px-4 py-2.5 min-h-[44px] shadow-lg text-body font-medium text-ink flex items-center gap-2"
                      style={{ border: '1px solid var(--glass-border)' }}
                    >
                      <Compass className="w-4 h-4 text-accent" aria-hidden="true" />
                      <span>Missões do MEI</span>
                      <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                        {missoesConcluidas}/{totalMissoes}
                      </span>
                    </button>
                  )}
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
                    onClick={() => { setFabAberto(false); navigate('/notas?novo=1'); }}
                    className="glass rounded-full px-4 py-2.5 shadow-lg text-body font-medium text-ink flex items-center gap-2"
                    style={{ border: '1px solid var(--glass-border)' }}
                  >
                    <Receipt className="w-4 h-4 text-accent" /> Novo recibo
                  </button>
                  <button
                    type="button"
                    onClick={() => { setFabAberto(false); abrirRegistrar('receita'); }}
                    className="glass rounded-full px-4 py-2.5 shadow-lg text-body font-medium text-ink flex items-center gap-2"
                    style={{ border: '1px solid var(--glass-border)' }}
                  >
                    <Plus className="w-4 h-4 text-pos" /> Registrar venda / movimentação
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            <button
              type="button"
              onClick={() => setFabAberto((v) => !v)}
              aria-label="Ações rápidas: Missões, Registrar venda, Novo recibo e Assistente"
              aria-expanded={fabAberto}
              className="relative w-12 h-12 rounded-full bg-primary text-primary-ink shadow-lg flex items-center justify-center"
            >
              <Plus className={`w-6 h-6 transition-transform duration-150 ${fabAberto ? 'rotate-45' : ''}`} />
            </button>
          </div>
        );
      })()}

      {(() => {
        const menuAtivo =
          maisAberto ||
          location.pathname.startsWith('/clientes') ||
          location.pathname.startsWith('/notas');
        const bottomItems = [
          { to: '/', label: 'Início', Icon: Home, end: true },
          { to: '/financeiro', label: 'Financeiro', Icon: Wallet },
          {
            to: '/preco-certo',
            label: 'Preço Certo',
            Icon: Calculator,
            isNovo: !precoCertoNovoVisto,
          },
          {
            to: '/das',
            label: 'Meu CNPJ',
            Icon: CalendarCheck2,
            badge: guiasAbertasCount,
            extraMatch: (p) =>
              ['/das', '/declaracao', '/saude', '/simulador'].some((prefix) =>
                p.startsWith(prefix),
              ),
          },
        ];

        return (
          <nav
            aria-label="Navegação inferior"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[4rem] h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] glass grid grid-cols-5 items-stretch px-1"
            style={{ borderTop: '1px solid var(--glass-border)' }}
          >
            {bottomItems.map(({ to, label, Icon, badge, isNovo, end, extraMatch }) => {
              const routeMatch = end
                ? location.pathname === to
                : location.pathname.startsWith(to) ||
                  (extraMatch ? extraMatch(location.pathname) : false);
              const ativo = !menuAtivo && routeMatch;

              return (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className="relative flex flex-col items-center justify-center min-h-[44px] px-0.5 select-none"
                >
                  {ativo && (
                    <motion.span
                      layoutId={prefersReducedMotion ? undefined : 'mobile-bottom-nav-indicator'}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 460, damping: 34 }
                      }
                      className="absolute top-0 h-[2.5px] w-8 rounded-b-full bg-accent"
                      aria-hidden="true"
                    />
                  )}
                  <motion.div
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                    className={`relative z-10 flex flex-col items-center justify-center gap-1 transition-colors ${
                      ativo ? 'text-accent font-semibold' : 'text-ink3 hover:text-ink font-medium'
                    }`}
                  >
                    <div className="relative inline-flex items-center justify-center">
                      <Icon
                        className="w-5 h-5"
                        strokeWidth={ativo ? 2.2 : 1.8}
                        aria-hidden="true"
                      />
                      {isNovo && !badge && (
                        <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-accent ring-2 ring-page" />
                      )}
                      {badge > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E86A33] text-white text-[10px] font-semibold flex items-center justify-center num shadow-sm">
                          {badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] sm:text-[11px] leading-none whitespace-nowrap">
                      {label}
                    </span>
                  </motion.div>
                </NavLink>
              );
            })}

            <button
              type="button"
              onClick={() => setMaisAberto(true)}
              aria-expanded={maisAberto}
              aria-label="Abrir menu com Clientes, Recibos e Perfil"
              className="relative flex flex-col items-center justify-center min-h-[44px] px-0.5 select-none"
            >
              {menuAtivo && (
                <motion.span
                  layoutId={prefersReducedMotion ? undefined : 'mobile-bottom-nav-indicator'}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 460, damping: 34 }
                  }
                  className="absolute top-0 h-[2.5px] w-8 rounded-b-full bg-accent"
                  aria-hidden="true"
                />
              )}
              <motion.div
                whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                className={`relative z-10 flex flex-col items-center justify-center gap-1 transition-colors ${
                  menuAtivo ? 'text-accent font-semibold' : 'text-ink3 hover:text-ink font-medium'
                }`}
              >
                <div className="relative inline-flex items-center justify-center">
                  <LayoutGrid
                    className="w-5 h-5"
                    strokeWidth={menuAtivo ? 2.2 : 1.8}
                    aria-hidden="true"
                  />
                  {pulsarMissoes && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-accent ring-2 ring-page"
                    />
                  )}
                </div>
                <span className="text-[10.5px] sm:text-[11px] leading-none whitespace-nowrap">
                  Menu
                </span>
              </motion.div>
            </button>
          </nav>
        );
      })()}

      {/* Gaveta "Menu" mobile com cabeçalho de perfil compacto e hierarquia nativa */}
      <Drawer
        open={maisAberto}
        onClose={() => setMaisAberto(false)}
        ariaLabel="Menu e conta"
        header={
          <Link
            to="/configuracoes?secao=perfil"
            onClick={() => setMaisAberto(false)}
            className="flex items-center gap-3 min-w-0 group rounded-ctl -ml-1 px-1 py-0.5 hover:bg-sunken/50 transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-sunken dark:bg-[#1E2D45] text-ink text-body font-semibold flex items-center justify-center shrink-0 border border-line">
              {initials(data?.company?.nomeFantasia || data?.company?.nome || 'Lucas Silva')}
            </div>
            <div className="min-w-0">
              <h2 className="text-card font-semibold text-ink truncate group-hover:text-accent transition-colors">
                {data?.company?.nomeFantasia || data?.company?.nome || 'Meu MEI'}
              </h2>
              <p className="text-aux text-ink3 truncate num">
                {data?.company?.cnpj
                  ? maskCNPJ(data.company.cnpj)
                  : data?.company?.email || sessao?.email || 'Perfil da empresa'}
              </p>
            </div>
          </Link>
        }
      >
        <div className="min-h-full flex flex-col justify-between gap-6">
          <div className="space-y-6">
            {/* 1. Ação principal + Destaque Modo de Missões */}
            <div className="space-y-2.5">
              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                onClick={() => {
                  setMaisAberto(false);
                  abrirRegistrar('receita');
                }}
                className="btn btn-primary auth-neu-btn w-full justify-center min-h-[44px] py-3"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Registrar nova venda</span>
              </motion.button>

              {abrirMissoes && (
                <motion.button
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                  onClick={() => {
                    setMaisAberto(false);
                    abrirMissoes();
                  }}
                  className="w-full text-left card p-3.5 border-accent/40 bg-accent-soft/35 hover:bg-accent-soft/50 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="icon-tile w-9 h-9 shrink-0 text-white dark:text-page">
                      <Compass className="w-4 h-4 text-accent" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-body font-semibold text-ink truncate">
                          Missões do MEI
                        </p>
                        <span
                          className={`num text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full leading-none shrink-0 ${
                            todasMissoesConcluidas
                              ? 'bg-pos-soft text-pos'
                              : 'bg-accent-soft text-accent'
                          }`}
                        >
                          {todasMissoesConcluidas
                            ? 'Concluído'
                            : `${missoesConcluidas}/${totalMissoes}`}
                        </span>
                      </div>
                      <p className="text-aux text-ink2 truncate">
                        {todasMissoesConcluidas
                          ? 'Trilha concluída · rever ou refazer passos'
                          : 'Aprenda passo a passo no seu ritmo'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                </motion.button>
              )}
            </div>

            {/* 2. Ferramentas comerciais */}
            <div className="space-y-2.5">
              <p className="label-caps text-ink3 px-1">Ferramentas comerciais</p>
              <div className="space-y-2">
                {[
                  {
                    to: '/clientes',
                    label: 'Clientes e Serviços',
                    desc: 'Cadastro de clientes, orçamentos e entregas',
                    Icon: Users,
                    badge: clientesCount,
                  },
                  {
                    to: '/notas',
                    label: 'Recibos',
                    desc: 'Emitir e acompanhar recibos enviados',
                    Icon: Receipt,
                  },
                ].map(({ to, label, desc, Icon, badge }) => {
                  const ativo = location.pathname.startsWith(to);
                  return (
                    <motion.div
                      key={to}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                    >
                      <Link
                        to={to}
                        onClick={() => setMaisAberto(false)}
                        className={`card p-3.5 min-h-[60px] flex items-center justify-between gap-3 transition-colors ${
                          ativo
                            ? 'bg-accent-soft/50 border-accent/35'
                            : 'hover:bg-sunken/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="icon-tile w-9 h-9 shrink-0">
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-body font-semibold text-ink truncate">{label}</p>
                            <p className="text-aux text-ink3 truncate">{desc}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {badge > 0 && (
                            <span className="num text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent">
                              {badge}
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-ink3" aria-hidden="true" />
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* 3. Conta e aplicativo (bloco único agrupado) */}
            <div className="space-y-2.5">
              <p className="label-caps text-ink3 px-1">Conta e aplicativo</p>
              <div className="card divide-y divide-line">
                <motion.div whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}>
                  <Link
                    to="/configuracoes?secao=perfil"
                    onClick={() => setMaisAberto(false)}
                    className="px-4 min-h-[48px] py-3 flex items-center justify-between gap-3 text-body font-medium text-ink hover:bg-sunken/50 transition-colors"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <User className="w-4 h-4 text-ink2 shrink-0" aria-hidden="true" />
                      <span className="truncate">Meu perfil e empresa</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-ink3 shrink-0" aria-hidden="true" />
                  </Link>
                </motion.div>

                <motion.div whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}>
                  <Link
                    to="/configuracoes?secao=privacidade"
                    onClick={() => setMaisAberto(false)}
                    className="px-4 min-h-[48px] py-3 flex items-center justify-between gap-3 text-body font-medium text-ink hover:bg-sunken/50 transition-colors"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Shield className="w-4 h-4 text-ink2 shrink-0" aria-hidden="true" />
                      <span className="truncate">Configurações e privacidade</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-ink3 shrink-0" aria-hidden="true" />
                  </Link>
                </motion.div>

                {!isStandalone && (
                  <motion.button
                    type="button"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                    onClick={() => {
                      setMaisAberto(false);
                      instalarApp();
                    }}
                    className="w-full text-left px-4 min-h-[48px] py-3 flex items-center justify-between gap-3 text-body font-medium text-accent hover:bg-accent-soft/35 transition-colors"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">Instalar aplicativo (PWA)</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-accent/70 shrink-0" aria-hidden="true" />
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                  onClick={() => {
                    setMaisAberto(false);
                    exportarPlanilha();
                  }}
                  className="w-full text-left px-4 min-h-[48px] py-3 flex items-center justify-between gap-3 text-body font-medium text-ink hover:bg-sunken/50 transition-colors"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Download className="w-4 h-4 text-ink2 shrink-0" aria-hidden="true" />
                    <span className="truncate">Exportar meus dados (CSV)</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-ink3 shrink-0" aria-hidden="true" />
                </motion.button>
              </div>
            </div>
          </div>

          {/* 4. Rodapé isolado: Sair da conta */}
          <div className="pt-3 border-t border-line">
            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
              onClick={async () => {
                setMaisAberto(false);
                await sair();
                navigate('/');
              }}
              className="w-full min-h-[48px] px-4 py-3 rounded-card flex items-center justify-center gap-2.5 text-body font-medium text-risk hover:bg-risk-soft/45 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sair da conta</span>
            </motion.button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
