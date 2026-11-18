import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ThemeProvider } from './components/ThemeProvider';
import { ToastProvider } from './components/Toast';
import { StoreProvider, useStore } from './data/store';
import { UIProvider } from './components/UIContext';
import { Layout } from './components/Layout';
import { ScreenStatus } from './components/ui';
import { SearchDialog } from './components/SearchDialog';
import { QuickRegisterDrawer } from './components/QuickRegisterDrawer';
import { AssistantDrawer } from './components/AssistantDrawer';
import { ImportStatementModal } from './components/ImportStatementModal';
import { AccountantConsentModal } from './components/AccountantConsentModal';
import { ServiceModal } from './components/ServiceModal';
import { AuthPage } from './features/auth/AuthPage';
import { LandingPage } from './features/landing/LandingPage';
import { InicioPage } from './features/inicio/InicioPage';
import { PrecoCertoPage } from './features/precoCerto/PrecoCertoPage';
import { DasPage } from './features/das/DasPage';
import { NotasPage } from './features/notas/NotasPage';
import { FinanceiroPage } from './features/financeiro/FinanceiroPage';
import { ClientesPage } from './features/clientes/ClientesPage';
import { ContadoresPage } from './features/contadores/ContadoresPage';
import { ConfiguracoesPage } from './features/configuracoes/ConfiguracoesPage';
import { pageVariants } from './lib/motion';

function PageFrame({ children }) {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        variants={pageVariants}
        initial="initial"
        animate="enter"
        exit="exit"
        className="w-full max-w-full min-w-0"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

function AppRoutes() {
  const { sessao, status, erro, recarregar } = useStore();
  const autenticado = sessao?.logado && sessao?.onboardingConcluido;
  const emOnboarding = sessao?.logado && !sessao?.onboardingConcluido;

  if (!autenticado) {
    return (
      <Routes>
        <Route
          path="/"
          element={emOnboarding ? <Navigate to="/entrar" replace /> : <LandingPage />}
        />
        <Route path="/entrar" element={<AuthPage />} />
        <Route path="/apresentacao" element={<LandingPage />} />
        <Route path="*" element={<Navigate to={emOnboarding ? '/entrar' : '/'} replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/apresentacao" element={<LandingPage />} />
      <Route
        path="/*"
        element={
          <>
            <UIProvider>
              <Layout>
                <ScreenStatus loading={status === 'loading' || status === 'idle'} error={status === 'error' ? erro : null} onRetry={recarregar}>
                  <PageFrame>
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
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </PageFrame>
                </ScreenStatus>
              </Layout>

              {/* Painéis e janelas globais */}
              <SearchDialog />
              <QuickRegisterDrawer />
              <AssistantDrawer />
              <ImportStatementModal />
              <AccountantConsentModal />
              <ServiceModal />
            </UIProvider>
          </>
        }
      />
    </Routes>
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

