import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search, Plus, MessageSquare, Bell, Copy, Check, Home, CalendarCheck2,
  Wallet, Users, Settings, MoreHorizontal, LogOut, Download, Shield, User,
  ChevronDown, Calculator, Receipt, Smartphone,
} from 'lucide-react';
import { ThemeToggle, Drawer } from './ui';
import { useStore } from '@/data/store';
import { repository } from '@/data/repository';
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
  }, [location.pathname]);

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

  // Abas principais dentro da pílula central (máximo de 6 pílulas + submenu Orientação)
  // Ordem: 1. Visão Geral, 2. Preço Certo, 3. Faturamento & DAS, 4. Notas Fiscais (NFS-e),
  // 5. Clientes, 6. Despesas (+ Orientação, que abriga Declaração DASN, Saúde do MEI, Simulador e Contadores)
  const TODAS_ABAS_HEADER = [
    {
      id: 'visao',
      to: '/',
      label: 'Visão Geral',
      protegida: true,
      match: (p) => p === '/',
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
      label: 'Faturamento & DAS',
      badge: guiasAbertasCount,
      badgeTone: 'warn',
      protegida: true,
      match: (p) => ['/das', '/declaracao', '/saude', '/simulador'].some((prefix) => p.startsWith(prefix)),
    },
    {
      id: 'notas',
      to: '/notas',
      label: 'Recibos',
      Icon: Receipt,
      ordemOverflow: 3, // 3º a ser movido para Orientação se tela for muito reduzida
      match: (p) => p.startsWith('/notas'),
    },
    {
      id: 'clientes',
      to: '/clientes',
      label: 'Clientes',
      Icon: Users,
      badge: clientesCount,
      badgeTone: 'neutral',
      ordemOverflow: 2, // 2º a ser movido para Orientação caso falte largura
      match: (p) => p.startsWith('/clientes'),
    },
    {
      id: 'despesas',
      to: '/financeiro',
      label: 'Despesas',
      Icon: Wallet,
      ordemOverflow: 1, // 1º a ser movido para Orientação caso falte largura
      match: (p) => p.startsWith('/financeiro'),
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
                      layoutId="header-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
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
                      layoutId="header-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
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

          {/* Direita: Botões circulares (Sino com bolinha amarela + Avatar LS; busca/tema no mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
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

            {/* Alternar modo no celular/tablet (no desktop fica no menu lateral) */}
            <div
              className="xl:hidden w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-surface flex items-center justify-center overflow-hidden"
              style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
            >
              <ThemeToggle className="!min-w-0 !min-h-0 w-8 h-8 sm:w-10 sm:h-10 !rounded-full p-0" />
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
                        onClick={() => { setAvatarAberto(false); sair(); navigate('/'); }}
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
      <div className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pb-20 lg:pb-0 flex items-start gap-3.5 min-w-0">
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
      {(() => {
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
              aria-label="Ações rápidas: Registrar venda, Novo recibo e Assistente"
              aria-expanded={fabAberto}
              className="w-12 h-12 rounded-full bg-primary text-primary-ink shadow-lg flex items-center justify-center"
            >
              <Plus className={`w-6 h-6 transition-transform duration-150 ${fabAberto ? 'rotate-45' : ''}`} />
            </button>
          </div>
        );
      })()}

      <nav
        aria-label="Navegação inferior"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[4rem] h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] glass grid grid-cols-5 items-center px-1"
        style={{ borderTop: '1px solid var(--glass-border)' }}
      >
        {[
          { to: '/', label: 'Início', Icon: Home, end: true },
          { to: '/preco-certo', label: 'Preço Certo', Icon: Calculator, isNovo: !precoCertoNovoVisto },
          {
            to: '/das',
            label: 'DAS',
            Icon: CalendarCheck2,
            badge: guiasAbertasCount,
            extraMatch: (p) => ['/das', '/declaracao', '/saude', '/simulador'].some((prefix) => p.startsWith(prefix)),
          },
          { to: '/notas', label: 'Recibos', Icon: Receipt },
        ].map(({ to, label, Icon, badge, isNovo, end, extraMatch }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => {
              const ativo = isActive || (extraMatch ? extraMatch(location.pathname) : false);
              return `flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-ctl text-[11px] font-medium transition-colors ${
                ativo ? 'text-accent' : 'text-ink3 hover:text-ink'
              }`;
            }}
          >
            <div className="relative inline-flex items-center justify-center">
              <Icon className="w-5 h-5" />
              {isNovo && !badge && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-accent ring-2 ring-page" />
              )}
              {badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E86A33] text-white text-[10px] font-semibold flex items-center justify-center num shadow-sm">
                  {badge}
                </span>
              )}
            </div>
            <span>{label}</span>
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

      {/* Gaveta "Mais" em telas menores (perfil, ações rápidas e áreas complementares) */}
      <Drawer
        open={maisAberto}
        onClose={() => setMaisAberto(false)}
        title="Menu e perfil"
        subtitle={`${data?.company?.nomeFantasia || 'Meu MEI'} · ${maskCNPJ(data?.company?.cnpj || '')}`}
      >
        <div className="space-y-5">
          {/* Ação rápida de venda no topo do menu */}
          <button
            type="button"
            onClick={() => { setMaisAberto(false); abrirRegistrar('receita'); }}
            className="btn btn-primary w-full justify-center py-3"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar nova venda</span>
          </button>

          {/* Bloco de Perfil e Conta */}
          <div className="card p-4 space-y-3">
            <div className="flex items-center gap-3 pb-3 border-b border-line">
              <div className="w-11 h-11 rounded-full bg-sunken dark:bg-[#1E2D45] text-ink text-body font-semibold flex items-center justify-center shrink-0">
                {initials(data?.company?.nomeFantasia || data?.company?.nome || 'Lucas Silva')}
              </div>
              <div className="min-w-0">
                <p className="text-body font-semibold text-ink truncate">
                  {data?.company?.nome || 'Empreendedor'}
                </p>
                <p className="text-aux text-ink3 truncate">
                  {data?.company?.email || sessao?.email}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <Link
                to="/configuracoes?secao=perfil"
                onClick={() => setMaisAberto(false)}
                className="px-2.5 py-2 rounded-ctl text-body font-medium text-ink2 hover:text-ink hover:bg-sunken/60 flex items-center gap-2.5"
              >
                <User className="w-4 h-4 text-accent" />
                <span>Meu perfil e empresa</span>
              </Link>
              <Link
                to="/configuracoes?secao=privacidade"
                onClick={() => setMaisAberto(false)}
                className="px-2.5 py-2 rounded-ctl text-body font-medium text-ink2 hover:text-ink hover:bg-sunken/60 flex items-center gap-2.5"
              >
                <Shield className="w-4 h-4 text-accent" />
                <span>Configurações e privacidade</span>
              </Link>
            </div>
          </div>

          {/* Áreas complementares (sem duplicar as opções da tela principal) */}
          <div className="space-y-2">
            <p className="label-caps text-ink3 px-1">Outras áreas</p>
            {[
              { to: '/financeiro', label: 'Receitas e Despesas', Icon: Wallet },
              { to: '/clientes', label: 'Clientes e Orçamentos', Icon: Users },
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

          {/* Ações de aplicativo, exportação e saída */}
          <div className="pt-3 border-t border-line space-y-2">
            {!isStandalone && (
              <button
                type="button"
                onClick={() => { setMaisAberto(false); instalarApp(); }}
                className="card p-3.5 w-full flex items-center gap-3 text-body font-medium text-accent hover:bg-accent-soft/40"
              >
                <Smartphone className="w-5 h-5" />
                <span>Instalar aplicativo (PWA)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => { setMaisAberto(false); exportarPlanilha(); }}
              className="card p-3.5 w-full flex items-center gap-3 text-body font-medium text-ink2 hover:text-ink"
            >
              <Download className="w-5 h-5 text-accent" />
              <span>Exportar meus dados (CSV)</span>
            </button>
            <button
              type="button"
              onClick={() => { setMaisAberto(false); sair(); navigate('/'); }}
              className="card p-3.5 w-full flex items-center gap-3 text-body font-medium text-risk hover:bg-risk-soft/40"
            >
              <LogOut className="w-5 h-5" />
              <span>Sair da conta</span>
            </button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
