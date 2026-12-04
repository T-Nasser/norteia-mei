import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import { ThemeProvider } from './components/ThemeProvider';
import { ToastProvider } from './components/Toast';
import { StoreProvider, useStore } from './data/store';
import { UIProvider } from './components/UIContext';
import { MissionsProvider, useMissions } from './features/missoes/MissionsContext';
import { ScreenStatus } from './components/ui';
import { LandingPage } from './features/landing/LandingPage';
import { pageVariants } from './lib/motion';
import { buildAuthUrl, isProtectedAppPath } from './lib/redirect';

const Layout = lazy(() => import('./components/Layout').then((m) => ({ default: m.Layout })));
const SearchDialog = lazy(() => import('./components/SearchDialog').then((m) => ({ default: m.SearchDialog })));
const QuickRegisterDrawer = lazy(() => import('./components/QuickRegisterDrawer').then((m) => ({ default: m.QuickRegisterDrawer })));
const AssistantDrawer = lazy(() => import('./components/AssistantDrawer').then((m) => ({ default: m.AssistantDrawer })));
const ImportStatementModal = lazy(() => import('./components/ImportStatementModal').then((m) => ({ default: m.ImportStatementModal })));
const AccountantConsentModal = lazy(() => import('./components/AccountantConsentModal').then((m) => ({ default: m.AccountantConsentModal })));
const ServiceModal = lazy(() => import('./components/ServiceModal').then((m) => ({ default: m.ServiceModal })));
const MissionsDrawer = lazy(() => import('./features/missoes/MissionsDrawer').then((m) => ({ default: m.MissionsDrawer })));
const MissionsWelcomeModal = lazy(() => import('./features/missoes/MissionsWelcomeModal').then((m) => ({ default: m.MissionsWelcomeModal })));
const MissionsDiscoveryCallout = lazy(() => import('./features/missoes/MissionsDiscoveryCallout').then((m) => ({ default: m.MissionsDiscoveryCallout })));
const MissionsCompletedModal = lazy(() => import('./features/missoes/MissionsCompletedModal').then((m) => ({ default: m.MissionsCompletedModal })));

const AuthPage = lazy(() => import('./features/auth/AuthPage').then((m) => ({ default: m.AuthPage })));
const InicioPage = lazy(() => import('./features/inicio/InicioPage').then((m) => ({ default: m.InicioPage })));
const PrecoCertoPage = lazy(() => import('./features/precoCerto/PrecoCertoPage').then((m) => ({ default: m.PrecoCertoPage })));
const DasPage = lazy(() => import('./features/das/DasPage').then((m) => ({ default: m.DasPage })));
const NotasPage = lazy(() => import('./features/notas/NotasPage').then((m) => ({ default: m.NotasPage })));
const FinanceiroPage = lazy(() => import('./features/financeiro/FinanceiroPage').then((m) => ({ default: m.FinanceiroPage })));
const ClientesPage = lazy(() => import('./features/clientes/ClientesPage').then((m) => ({ default: m.ClientesPage })));
const ContadoresPage = lazy(() => import('./features/contadores/ContadoresPage').then((m) => ({ default: m.ContadoresPage })));
const ConfiguracoesPage = lazy(() => import('./features/configuracoes/ConfiguracoesPage').then((m) => ({ default: m.ConfiguracoesPage })));

function RouteFallback() {
  return (
    <div className="min-h-screen bg-page text-ink3 flex items-center justify-center text-aux">
      Carregando...
    </div>
  );
}

function MissionsOverlays() {
  const {
    drawerMounted,
    shouldMountWelcome,
    calloutMounted,
    showCompletedModal,
  } = useMissions() || {};

  return (
    <>
      {drawerMounted && <MissionsDrawer />}
      {shouldMountWelcome && <MissionsWelcomeModal />}
      {calloutMounted && <MissionsDiscoveryCallout />}
      {showCompletedModal && <MissionsCompletedModal />}
    </>
  );
}

function PageFrame({ children }) {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <motion.div
      key={location.pathname}
      variants={pageVariants}
      initial="initial"
      animate="enter"
      className="w-full max-w-full min-w-0"
    >
      {children}
    </motion.div>
  );
}

function UnauthenticatedFallback({ emOnboarding }) {
  const location = useLocation();
  if (emOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }
  if (isProtectedAppPath(location.pathname)) {
    return <Navigate to={buildAuthUrl(`${location.pathname}${location.search}`)} replace />;
  }
  return <Navigate to="/" replace />;
}

function AppRoutes() {
  const {
    sessao,
    verificandoSessao,
    publicConfigStatus,
    publicConfigErro,
    recarregarPublicConfig,
    status,
    erro,
    recarregar,
  } = useStore();
  const autenticado = sessao?.logado && sessao?.onboardingConcluido;
  const emOnboarding = sessao?.logado && !sessao?.onboardingConcluido;

  if (publicConfigStatus === 'loading' || verificandoSessao) {
    return <RouteFallback />;
  }

  if (publicConfigStatus === 'error') {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center p-4">
        <ScreenStatus error={publicConfigErro} onRetry={recarregarPublicConfig} />
      </div>
    );
  }

  if (!autenticado) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route
            path="/"
            element={emOnboarding ? <Navigate to="/onboarding" replace /> : <LandingPage />}
          />
          <Route
            path="/entrar"
            element={emOnboarding ? <Navigate to="/onboarding" replace /> : <AuthPage />}
          />
          <Route
            path="/onboarding"
            element={emOnboarding ? <AuthPage /> : <Navigate to="/entrar" replace />}
          />
          <Route path="/apresentacao" element={<LandingPage />} />
          <Route path="*" element={<UnauthenticatedFallback emOnboarding={emOnboarding} />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
      <Route path="/apresentacao" element={<LandingPage />} />
      <Route
        path="/*"
        element={
          <>
            <UIProvider>
              <MissionsProvider>
                <Layout>
                  <ScreenStatus loading={status === 'loading' || status === 'idle'} error={status === 'error' ? erro : null} onRetry={recarregar}>
                    <PageFrame>
                      <Suspense fallback={<ScreenStatus loading />}>
                        <Routes>
                          <Route path="/" element={<InicioPage />} />
                          <Route path="/preco-certo" element={<PrecoCertoPage />} />
                          <Route path="/das" element={<DasPage />} />
                          <Route path="/notas" element={<NotasPage />} />
                          <Route path="/notas/nova" element={<NotasPage forceFlow />} />
                          <Route path="/financeiro" element={<FinanceiroPage />} />
                          <Route path="/clientes" element={<ClientesPage />} />
                          <Route path="/declaracao" element={<DasPage abaInicial="declaracao" />} />
                          <Route path="/saude" element={<DasPage abaInicial="saude" />} />
                          <Route path="/simulador" element={<DasPage abaInicial="simulador" />} />
                          <Route path="/contadores" element={<ContadoresPage />} />
                          <Route path="/configuracoes" element={<ConfiguracoesPage />} />
                          <Route path="/entrar" element={<Navigate to="/" replace />} />
                          <Route path="/onboarding" element={<Navigate to="/" replace />} />
                          <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                      </Suspense>
                    </PageFrame>
                  </ScreenStatus>
                </Layout>

                {/* Painéis e janelas globais isolados em Suspense próprio */}
                <Suspense fallback={null}>
                  <SearchDialog />
                  <QuickRegisterDrawer />
                  <AssistantDrawer />
                  <ImportStatementModal />
                  <AccountantConsentModal />
                  <ServiceModal />
                  <MissionsOverlays />
                </Suspense>
              </MissionsProvider>
            </UIProvider>
          </>
        }
      />
    </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <StoreProvider>
            <AppRoutes />
          </StoreProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

