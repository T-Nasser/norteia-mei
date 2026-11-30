import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  Eye, EyeOff, ShieldCheck, CheckCircle2, Gauge, CalendarCheck2, Wallet,
  ArrowRight, Sparkles, Lock, Mail, Check, Circle, ArrowLeft, AlertCircle,
} from 'lucide-react';
import { ThemeToggle, Field, Modal } from '@/components/ui';
import { useStore } from '@/data/store';
import { useToast } from '@/components/Toast';
import { maskCNPJ, isValidCNPJ } from '@/lib/cnpj';
import { onlyDigits } from '@/lib/format';
import { todayISO } from '@/lib/dates';
import { ATIVIDADES } from '@/data/fiscalConfig';
import { DEMO_COMPANY } from '@/data/mock';
import { ease, dur } from '@/lib/motion';
import {
  consumePostLoginRedirect,
  describeRedirectTarget,
  readPostLoginRedirect,
  savePostLoginRedirect,
} from '@/lib/redirect';

// Ative para `true` (ou defina VITE_ENABLE_GOOGLE_AUTH=true) quando a autenticação OAuth do backend for integrada.
const ENABLE_GOOGLE_AUTH = import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';
const STORAGE_KEY_MANTER_CONECTADO = 'norteia_manter_conectado';

function lerPreferenciaManterConectado() {
  try {
    return window.localStorage.getItem(STORAGE_KEY_MANTER_CONECTADO) === 'true';
  } catch {
    return false;
  }
}

/** Validação dos requisitos de senha do cadastro */
function avaliarSenha(senha = '') {
  const min8 = senha.length >= 8;
  const temNumero = /\d/.test(senha);
  const temEspecial = /[^A-Za-z0-9\s]/.test(senha);
  const valida = min8 && temNumero && temEspecial;
  const pontos = [min8, temNumero, temEspecial].filter(Boolean).length;
  return { min8, temNumero, temEspecial, valida, pontos };
}

/** Ícone oficial do Google (4 cores originais dentro de viewBox 0 0 24 24) */
function GoogleIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

/**
 * Login, cadastro (seção 8.1) e Onboarding de 3 passos (seção 8.2 + escolha do modo de uso na v2.0).
 */
export function AuthPage() {
  const { sessao, entrar, criarConta, verDemonstracao, concluirOnboarding, sair } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const emOnboarding = sessao?.logado && !sessao?.onboardingConcluido;
  const destinoPosLogin = readPostLoginRedirect(location.search);
  const destinoLabel = describeRedirectTarget(destinoPosLogin);

  useEffect(() => {
    const paramRedirect = new URLSearchParams(location.search).get('redirect');
    if (paramRedirect) {
      savePostLoginRedirect(paramRedirect);
    }
  }, [location.search]);

  const [aba, setAba] = useState(() => {
    const param = new URLSearchParams(location.search).get('aba');
    return param === 'criar' ? 'criar' : 'entrar';
  });

  useEffect(() => {
    const param = new URLSearchParams(location.search).get('aba');
    if (param === 'criar' || param === 'entrar') {
      setAba(param);
      setErros({});
      setConfirmarSenha('');
    }
  }, [location.search]);

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [manterConectado, setManterConectado] = useState(() => lerPreferenciaManterConectado());
  const [carregando, setCarregando] = useState(false);
  const [erros, setErros] = useState({});
  const [shakeKey, setShakeKey] = useState(0);
  const [esqueciAberto, setEsqueciAberto] = useState(false);
  const [emailRecuperacao, setEmailRecuperacao] = useState('');
  const [erroRecuperacao, setErroRecuperacao] = useState(null);
  const [googleBreveAberto, setGoogleBreveAberto] = useState(false);

  // Onboarding (3 passos)
  const [passo, setPasso] = useState(1);
  const [cnpj, setCnpj] = useState('');
  const [ultimoCnpjConsultado, setUltimoCnpjConsultado] = useState('');
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [avisoManualCnpj, setAvisoManualCnpj] = useState(false);
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [atividade, setAtividade] = useState('servicos');
  const [dataAbertura, setDataAbertura] = useState('');
  const [nome, setNome] = useState('');
  const [modoEscolhido, setModoEscolhido] = useState('real');

  const reqSenha = avaliarSenha(senha);
  const senhasCoincidem = confirmarSenha.length > 0 && senha === confirmarSenha;

  const alternarAba = (novaAba) => {
    if (novaAba === aba) return;
    setAba(novaAba);
    setErros({});
    setConfirmarSenha('');
  };

  const validarLogin = async (e) => {
    e.preventDefault();
    if (carregando) return;
    const next = {};
    const emailLimpo = email.trim();
    if (!emailLimpo) {
      next.email = 'Informe seu e-mail para continuar (ex.: voce@exemplo.com.br).';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo)) {
      next.email = 'Confira o formato do e-mail digitado (ex.: voce@exemplo.com.br).';
    }

    if (aba === 'entrar') {
      if (!senha) {
        next.senha = 'Digite sua senha para entrar. Se não lembrar, use "Esqueci minha senha".';
      } else if (senha.length < 8) {
        next.senha = 'Sua senha tem pelo menos 8 caracteres. Confira se digitou tudo ou recupere o acesso em "Esqueci minha senha".';
      }
    } else {
      if (!reqSenha.valida) {
        const faltam = [];
        if (!reqSenha.min8) faltam.push('mínimo de 8 caracteres');
        if (!reqSenha.temNumero) faltam.push('1 número');
        if (!reqSenha.temEspecial) faltam.push('1 caractere especial');
        next.senha = `A senha precisa conter: ${faltam.join(', ')}.`;
      }
      if (!confirmarSenha) {
        next.confirmarSenha = 'Confirme sua senha.';
      } else if (confirmarSenha !== senha) {
        next.confirmarSenha = 'As senhas não coincidem. Verifique e tente novamente.';
      }
    }

    if (Object.keys(next).length) {
      setErros(next);
      setShakeKey((k) => k + 1);
      return;
    }

    setErros({});
    setCarregando(true);
    await new Promise((r) => setTimeout(r, 360));
    setCarregando(false);

    if (aba === 'entrar' && senha === 'errada123') {
      setErros({ credenciais: 'Não foi possível entrar. Confira o e-mail e a senha e tente novamente.' });
      setShakeKey((k) => k + 1);
      return;
    }

    if (aba === 'criar') {
      setPasso(1);
      criarConta(email.trim());
      toast('Conta criada! Agora informe os dados básicos do seu MEI.');
    } else {
      try {
        window.localStorage.setItem(STORAGE_KEY_MANTER_CONECTADO, manterConectado ? 'true' : 'false');
      } catch {
        // Ignora falha de gravação em contexto restrito
      }
      entrar(email.trim(), { manterConectado });
      const destino = consumePostLoginRedirect(location.search);
      toast('Bem-vindo de volta ao Norteia MEI.');
      navigate(destino, { replace: true });
    }
  };

  const handleAuthTabKeyDown = (e, id) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const next =
        e.key === 'Home' ? 'entrar' : e.key === 'End' ? 'criar' : id === 'entrar' ? 'criar' : 'entrar';
      alternarAba(next);
      document.getElementById(`auth-tab-${next}`)?.focus();
    }
  };

  const confirmarPasso1 = async (e) => {
    e.preventDefault();
    if (buscandoCnpj) return;
    if (!isValidCNPJ(cnpj)) {
      setErros({ cnpj: 'CNPJ inválido. Confira os 14 números ou preencha um CNPJ de exemplo abaixo.' });
      return;
    }
    setErros({});
    setBuscandoCnpj(true);
    await new Promise((r) => setTimeout(r, 420));
    setBuscandoCnpj(false);

    const digits = onlyDigits(cnpj);
    const isDemoCnpj = digits === onlyDigits(DEMO_COMPANY.cnpj);

    if (digits !== ultimoCnpjConsultado) {
      if (isDemoCnpj) {
        setAvisoManualCnpj(false);
        setRazaoSocial(DEMO_COMPANY.razaoSocial);
        setNomeFantasia(DEMO_COMPANY.nomeFantasia);
        setAtividade(DEMO_COMPANY.atividade || 'servicos');
        setDataAbertura(DEMO_COMPANY.dataAbertura);
        setNome(DEMO_COMPANY.nome);
        setModoEscolhido('demo');
      } else {
        setAvisoManualCnpj(true);
        setRazaoSocial('');
        setNomeFantasia('');
        setDataAbertura('');
        setNome('');
        setModoEscolhido('real');
      }
      setUltimoCnpjConsultado(digits);
    }
    setPasso(2);
  };

  const resetarOnboarding = () => {
    sair();
    setErros({});
    setPasso(1);
    setCnpj('');
    setUltimoCnpjConsultado('');
    setAvisoManualCnpj(false);
    setRazaoSocial('');
    setNomeFantasia('');
    setAtividade('servicos');
    setDataAbertura('');
    setNome('');
    setModoEscolhido('real');
  };

  const confirmarPasso2 = (e) => {
    e.preventDefault();
    const next = {};
    if (!razaoSocial.trim()) next.razaoSocial = 'Informe a razão social.';
    if (!nomeFantasia.trim()) next.nomeFantasia = 'Informe o nome fantasia.';
    if (!nome.trim()) next.nome = 'Informe como prefere ser chamado.';
    if (!dataAbertura) {
      next.dataAbertura = 'Informe a data de abertura.';
    } else if (dataAbertura > todayISO()) {
      next.dataAbertura = 'A data de abertura não pode estar no futuro.';
    }
    if (Object.keys(next).length) {
      setErros(next);
      return;
    }
    setErros({});
    setPasso(3);
  };

  const finalizarOnboarding = async () => {
    if (carregando) return;
    setCarregando(true);
    try {
      await concluirOnboarding(
        {
          email: sessao?.email || 'contato@norteia.app',
          cnpj: onlyDigits(cnpj),
          razaoSocial: razaoSocial.trim(),
          nomeFantasia: nomeFantasia.trim(),
          atividade,
          dataAbertura,
          nome: nome.trim(),
        },
        modoEscolhido,
      );
      const destino = consumePostLoginRedirect(location.search);
      toast('Tudo pronto! Bem-vindo ao Norteia MEI.');
      navigate(destino, { replace: true });
    } finally {
      setCarregando(false);
    }
  };

  const abrirDemoDireto = () => {
    const destino = consumePostLoginRedirect(location.search);
    verDemonstracao();
    toast('Você está explorando com dados de exemplo.');
    navigate(destino, { replace: true });
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-page text-ink flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:py-4 sm:px-6 relative overflow-hidden">
      {/* Iluminação sutil de fundo para dar profundidade sem perder a sobriedade */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div
          className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full opacity-50 dark:opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgb(var(--accent) / 0.16), transparent 70%)' }}
        />
        <div
          className="absolute -bottom-36 -right-24 w-[440px] h-[440px] rounded-full opacity-50 dark:opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgb(var(--pos) / 0.14), transparent 70%)' }}
        />
      </div>

      {/* Topo com marca idêntica ao Header da Visão Geral, retorno à apresentação e tema */}
      <header className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between gap-4 py-1">
        <Link
          to="/"
          aria-label="Norteia MEI — Voltar à apresentação"
          className="inline-flex items-center select-none shrink-0"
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

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className="btn btn-ghost btn-sm inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span className="sm:hidden">Voltar</span>
            <span className="hidden sm:inline">Voltar à apresentação</span>
          </Link>

          <ThemeToggle />
        </div>
      </header>

      <main className="relative z-10 w-full max-w-6xl mx-auto my-2 sm:my-3 flex-1 flex items-center">
        {!emOnboarding ? (
          <motion.div
            key="login-grid"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur.base, ease }}
            className="w-full max-w-[500px] mx-auto flex flex-col gap-3"
          >
            {/* CARTÃO DE LOGIN/CADASTRO + EXPLORAR EXEMPLO */}
            <LayoutGroup>
            <div className="flex flex-col gap-3">
                <motion.div
                  layout="position"
                  key={shakeKey}
                  animate={shakeKey > 0 ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                  transition={{ duration: dur.base, ease }}
                  className="card auth-neu-card p-5 sm:p-6 flex flex-col justify-between gap-4"
                >
                <div className="space-y-4">
                  {/* Seletor deslizante de modo: Entrar | Criar conta */}
                  <div
                    role="tablist"
                    aria-label="Acesso à conta"
                    className="grid grid-cols-2 p-1 rounded-ctl bg-sunken auth-neu-inset relative"
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-ctl bg-surface auth-neu-btn transition-transform duration-200 ease-out ${
                        aba === 'criar' ? 'translate-x-full left-1' : 'translate-x-0 left-1'
                      }`}
                    />
                    {[
                      { id: 'entrar', label: 'Entrar na conta' },
                      { id: 'criar', label: 'Criar conta' },
                    ].map((item) => {
                      const ativo = aba === item.id;
                      return (
                        <button
                          key={item.id}
                          id={`auth-tab-${item.id}`}
                          type="button"
                          role="tab"
                          aria-selected={ativo}
                          aria-controls="auth-tabpanel"
                          tabIndex={ativo ? 0 : -1}
                          onClick={() => alternarAba(item.id)}
                          onKeyDown={(e) => handleAuthTabKeyDown(e, item.id)}
                          className={`relative z-10 min-h-[44px] sm:min-h-[40px] flex items-center justify-center rounded-ctl text-body font-medium transition-colors select-none ${
                            ativo ? 'text-ink font-semibold' : 'text-ink2 hover:text-ink'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <div id="auth-tabpanel" role="tabpanel" aria-labelledby={`auth-tab-${aba}`} className="space-y-3.5">
                    {destinoLabel && (
                      <div className="rounded-ctl bg-accent-soft/65 border border-accent/25 px-3 py-2 text-[12.5px] text-ink2 flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                        <span>
                          Entre para abrir <strong className="text-ink font-semibold">{destinoLabel}</strong>.
                        </span>
                      </div>
                    )}

                    {/* Título contextual animado */}
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={aba}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: dur.fast, ease }}
                      >
                        <h1 className="text-page font-semibold text-ink">
                          {aba === 'entrar' ? 'Bem-vindo de volta' : 'Crie sua conta gratuita'}
                        </h1>
                        <p className="text-body text-ink2 mt-1">
                          {aba === 'entrar'
                            ? 'Acesse seu painel para acompanhar seu MEI hoje.'
                            : 'Informe seu e-mail e crie uma senha segura para começar.'}
                        </p>
                      </motion.div>
                    </AnimatePresence>

                    {/* Botão Google via feature flag: oculto até a integração OAuth no backend */}
                    {ENABLE_GOOGLE_AUTH && (
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => setGoogleBreveAberto(true)}
                          title="Integração em desenvolvimento"
                          className="btn btn-secondary auth-neu-btn w-full opacity-75 hover:opacity-100 cursor-pointer"
                        >
                          <GoogleIcon className="w-4 h-4 shrink-0" />
                          <span>
                            {aba === 'entrar' ? 'Continuar com Google' : 'Cadastrar com Google'}
                          </span>
                          <span className="text-aux font-semibold px-2 py-0.5 rounded-full bg-sunken text-ink3 ml-auto">
                            Em breve
                          </span>
                        </button>

                        <div className="flex items-center gap-3 text-aux text-ink3">
                          <span className="h-px flex-1 bg-line" />
                          <span>ou com seu e-mail</span>
                          <span className="h-px flex-1 bg-line" />
                        </div>
                      </div>
                    )}

                    {/* Formulário de Login / Cadastro */}
                    <form onSubmit={validarLogin} className="space-y-3" noValidate>
                      <Field label="E-mail" htmlFor="auth-email" error={erros.email}>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-email"
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            autoCapitalize="none"
                            spellCheck={false}
                            maxLength={120}
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              setErros((p) => ({ ...p, email: null, credenciais: null }));
                            }}
                            placeholder="voce@exemplo.com.br"
                            className="input auth-neu-inset pl-10"
                            aria-invalid={!!erros.email}
                            aria-describedby={erros.email ? 'auth-email-feedback' : undefined}
                          />
                        </div>
                      </Field>

                      <div className={aba === 'criar' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 items-start' : 'grid grid-cols-1'}>
                        <motion.div layout transition={{ duration: dur.base, ease }}>
                          <Field
                            htmlFor="auth-senha"
                            error={erros.senha}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label htmlFor="auth-senha" className="text-body font-medium text-ink">
                                Senha
                              </label>
                              {aba === 'entrar' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setErroRecuperacao(null);
                                    if (!emailRecuperacao.trim() && email.trim()) {
                                      setEmailRecuperacao(email.trim());
                                    }
                                    setEsqueciAberto(true);
                                  }}
                                  className="btn btn-link text-aux py-0 min-h-[24px] px-1 -mr-1 inline-flex items-center"
                                >
                                  Esqueci minha senha
                                </button>
                              )}
                            </div>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                id="auth-senha"
                                type={mostrarSenha ? 'text' : 'password'}
                                autoComplete={aba === 'entrar' ? 'current-password' : 'new-password'}
                                maxLength={128}
                                value={senha}
                                onChange={(e) => {
                                  setSenha(e.target.value);
                                  setErros((p) => ({ ...p, senha: null, credenciais: null }));
                                }}
                                placeholder="••••••••"
                                className="input auth-neu-inset pl-10 pr-12"
                                aria-invalid={!!erros.senha}
                                aria-describedby={erros.senha ? 'auth-senha-feedback' : undefined}
                              />
                              <button
                                type="button"
                                onClick={() => setMostrarSenha((v) => !v)}
                                aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                                className="w-11 h-11 sm:w-10 sm:h-10 absolute right-0.5 sm:right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-ink3 hover:text-ink rounded-ctl"
                              >
                                {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </Field>
                        </motion.div>

                        <AnimatePresence mode="popLayout" initial={false}>
                          {aba === 'criar' && (
                            <motion.div
                              key="campo-confirmar-senha"
                              layout
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: dur.fast, ease }}
                            >
                              <Field
                                label="Confirmar senha"
                                htmlFor="auth-confirmar-senha"
                                error={erros.confirmarSenha}
                              >
                                <div className="relative">
                                  <Lock className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    id="auth-confirmar-senha"
                                    type={mostrarConfirmarSenha ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    maxLength={128}
                                    value={confirmarSenha}
                                    onChange={(e) => {
                                      setConfirmarSenha(e.target.value);
                                      setErros((p) => ({ ...p, confirmarSenha: null }));
                                    }}
                                    placeholder="Repita a senha"
                                    className="input auth-neu-inset pl-10 pr-12"
                                    aria-invalid={!!erros.confirmarSenha}
                                    aria-describedby={erros.confirmarSenha ? 'auth-confirmar-senha-feedback' : undefined}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setMostrarConfirmarSenha((v) => !v)}
                                    aria-label={
                                      mostrarConfirmarSenha ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'
                                    }
                                    className="w-11 h-11 sm:w-10 sm:h-10 absolute right-0.5 sm:right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-ink3 hover:text-ink rounded-ctl"
                                  >
                                    {mostrarConfirmarSenha ? (
                                      <EyeOff className="w-4 h-4" />
                                    ) : (
                                      <Eye className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>
                                {confirmarSenha.length > 0 && !erros.confirmarSenha && (
                                  <p
                                    aria-live="polite"
                                    className={`text-aux inline-flex items-center gap-1.5 mt-0.5 ${
                                      senhasCoincidem ? 'text-pos' : 'text-warn'
                                    }`}
                                  >
                                    {senhasCoincidem ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    ) : (
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    )}
                                    <span>
                                      {senhasCoincidem
                                        ? 'As senhas coincidem.'
                                        : 'Digite a mesma senha.'}
                                    </span>
                                  </p>
                                )}
                              </Field>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Bloco exclusivo de "Criar conta": medidor compacto dos requisitos da senha */}
                      <AnimatePresence initial={false}>
                        {aba === 'criar' && (
                          <motion.div
                            key="cadastro-extra"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: dur.base, ease }}
                            className="overflow-hidden"
                          >
                            <div className="rounded-ctl bg-sunken/60 p-2.5 space-y-1.5 border border-line/70">
                              <div className="flex items-center justify-between text-aux">
                                <span className="text-ink2 font-medium">Requisitos da senha</span>
                                <span className="num text-ink3" aria-live="polite">{reqSenha.pontos} de 3 atendidos</span>
                              </div>

                              <div className="grid grid-cols-3 gap-1.5 h-1.5">
                                {[1, 2, 3].map((n) => (
                                  <div
                                    key={n}
                                    className={`rounded-full transition-colors duration-200 ${
                                      reqSenha.pontos >= n
                                        ? reqSenha.pontos === 3
                                          ? 'bg-pos'
                                          : 'bg-accent'
                                        : 'bg-line'
                                    }`}
                                  />
                                ))}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-0.5">
                                {[
                                  { ok: reqSenha.min8, label: 'Mín. 8 caracteres' },
                                  { ok: reqSenha.temNumero, label: '1 número' },
                                  { ok: reqSenha.temEspecial, label: '1 caractere especial' },
                                ].map((r) => (
                                  <div
                                    key={r.label}
                                    className={`inline-flex items-center gap-1.5 text-[11px] transition-colors ${
                                      r.ok ? 'text-pos font-medium' : 'text-ink3'
                                    }`}
                                  >
                                    {r.ok ? (
                                      <Check className="w-3.5 h-3.5 shrink-0 text-pos" />
                                    ) : (
                                      <Circle className="w-3 h-3 shrink-0 opacity-50" />
                                    )}
                                    <span className="truncate">{r.label}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {erros.credenciais && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 text-aux text-risk bg-risk-soft border border-risk/30 p-3 rounded-ctl"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{erros.credenciais}</span>
                        </div>
                      )}

                      <AnimatePresence initial={false}>
                        {aba === 'entrar' && (
                          <motion.div
                            key="manter-conectado"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: dur.base, ease }}
                            className="overflow-hidden"
                          >
                            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none min-h-[36px] py-0.5 group">
                              <input
                                type="checkbox"
                                checked={manterConectado}
                                onChange={(e) => {
                                  const next = e.target.checked;
                                  setManterConectado(next);
                                  try {
                                    window.localStorage.setItem(
                                      STORAGE_KEY_MANTER_CONECTADO,
                                      next ? 'true' : 'false',
                                    );
                                  } catch {
                                    // Ignora falha de gravação em contexto restrito
                                  }
                                }}
                                className="sr-only peer"
                              />
                              <span
                                aria-hidden="true"
                                className={`w-5 h-5 rounded-[6px] border inline-flex items-center justify-center shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50 ${
                                  manterConectado
                                    ? 'bg-pos border-pos text-white'
                                    : 'bg-surface border-line text-transparent group-hover:border-accent/50'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                              </span>
                              <span className="text-aux text-ink2 group-hover:text-ink transition-colors">
                                Manter conectado
                              </span>
                            </label>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <motion.button
                        whileTap={{ scale: 0.99 }}
                        type="submit"
                        disabled={carregando}
                        className="btn btn-primary auth-neu-btn w-full group"
                      >
                        <span>
                          {carregando
                            ? aba === 'entrar'
                              ? 'Entrando no painel...'
                              : 'Criando sua conta...'
                            : aba === 'entrar'
                            ? 'Entrar no painel'
                            : 'Criar conta e continuar'}
                        </span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </motion.button>
                    </form>
                  </div>
                </div>

                {/* Rodapé de segurança do cartão */}
                <div className="pt-3 border-t border-line flex items-start gap-2.5 text-aux text-ink3">
                  <ShieldCheck className="w-4 h-4 text-pos shrink-0 mt-0.5" />
                  <span>
                    Pedimos só o necessário. Nunca solicitamos senha do gov.br, certificado digital ou senhas bancárias.
                  </span>
                </div>
              </motion.div>

              {/* Atalho rápido para explorar a demonstração — agrupado logo abaixo do login/criar conta */}
              <motion.div
                layout="position"
                whileHover={{ y: -2 }}
                transition={{ duration: dur.base, ease }}
                className="card card-hover auth-neu-card p-3.5 sm:p-4 bg-accent-soft/65 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-body font-semibold text-ink flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-accent shrink-0" />
                    <span>Quer testar o painel preenchido agora?</span>
                  </p>
                  <p className="text-aux text-ink2">
                    Acesse imediatamente com dados de exemplo sem precisar digitar nada.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={abrirDemoDireto}
                  className="btn btn-secondary auth-neu-btn btn-sm shrink-0 group self-start sm:self-auto"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Explorar exemplo</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </motion.div>
            </div>
            </LayoutGroup>
          </motion.div>
          ) : (
            /* =================================================================
               ONBOARDING DE 3 PASSOS (seção 8.2 — após criar uma nova conta)
               ================================================================= */
            <motion.div
              key={`onb-${passo}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: dur.base, ease }}
              className="w-full max-w-xl mx-auto card p-6 sm:p-8 space-y-6"
            >
              {/* Indicador de progresso no topo + botão para voltar ao login */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-aux text-ink3">
                  <span className="font-medium text-accent">Passo {passo} de 3 · Configuração inicial</span>
                  <button
                    type="button"
                    onClick={resetarOnboarding}
                    className="btn btn-link text-aux min-h-[36px] px-1 -mx-1 inline-flex items-center gap-1 shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar para o login</span>
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-sunken overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(passo / 3) * 100}%` }}
                    transition={{ duration: dur.slow, ease }}
                    className="h-full bg-accent rounded-full"
                  />
                </div>
              </div>

              {passo === 1 && (
                <form onSubmit={confirmarPasso1} className="space-y-5">
                  <div>
                    <h1 className="text-page font-semibold text-ink">Qual é o CNPJ do seu MEI?</h1>
                    <p className="text-body text-ink2 mt-1">
                      Usamos o CNPJ para buscar o nome da sua empresa e facilitar a cópia na hora de gerar o DAS.
                    </p>
                  </div>

                  <Field
                    label="CNPJ"
                    htmlFor="onb-cnpj"
                    help="Digite apenas os 14 números; colocamos os pontos e a barra automaticamente."
                    error={erros.cnpj}
                  >
                    <input
                      id="onb-cnpj"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={18}
                      value={cnpj}
                      onChange={(e) => {
                        setCnpj(maskCNPJ(e.target.value));
                        setErros({});
                      }}
                      placeholder="00.000.000/0001-00"
                      className="input num text-card font-semibold"
                      aria-invalid={!!erros.cnpj}
                      aria-describedby="onb-cnpj-feedback"
                    />
                  </Field>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-aux text-ink3">
                    <span>Não está com o CNPJ em mãos?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCnpj(maskCNPJ(DEMO_COMPANY.cnpj));
                        setErros({});
                      }}
                      className="btn btn-link text-aux min-h-[36px] px-1 -mx-1 inline-flex items-center self-start sm:self-auto"
                    >
                      Preencher CNPJ de exemplo válido
                    </button>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button type="submit" disabled={buscandoCnpj} className="btn btn-primary w-full sm:w-auto">
                      <span>{buscandoCnpj ? 'Consultando CNPJ...' : 'Confirmar e avançar'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}

              {passo === 2 && (
                <form onSubmit={confirmarPasso2} className="space-y-4">
                  <div>
                    <h1 className="text-page font-semibold text-ink">Confirme os dados da empresa</h1>
                    <p className="text-body text-ink2 mt-1">
                      {avisoManualCnpj
                        ? 'CNPJ validado! Preencha os dados básicos da sua empresa abaixo.'
                        : 'Preenchemos os dados de exemplo para você testar. Você pode editar qualquer campo.'}
                    </p>
                  </div>

                  <Field
                    label="Razão social"
                    htmlFor="onb-razao"
                    help="Nome oficial de registro do seu CNPJ."
                    error={erros.razaoSocial}
                  >
                    <input
                      id="onb-razao"
                      maxLength={120}
                      value={razaoSocial}
                      onChange={(e) => {
                        setRazaoSocial(e.target.value);
                        setErros((p) => ({ ...p, razaoSocial: null }));
                      }}
                      placeholder="Ex.: LUCAS SILVA 12345678900"
                      className="input"
                      aria-invalid={!!erros.razaoSocial}
                      aria-describedby="onb-razao-feedback"
                    />
                  </Field>

                  <Field
                    label="Nome fantasia"
                    htmlFor="onb-fantasia"
                    help="Nome comercial do seu negócio (aparece nos seus recibos)."
                    error={erros.nomeFantasia}
                  >
                    <input
                      id="onb-fantasia"
                      maxLength={80}
                      value={nomeFantasia}
                      onChange={(e) => {
                        setNomeFantasia(e.target.value);
                        setErros((p) => ({ ...p, nomeFantasia: null }));
                      }}
                      placeholder="Ex.: Lucas Silva Design"
                      className="input"
                      aria-invalid={!!erros.nomeFantasia}
                      aria-describedby="onb-fantasia-feedback"
                    />
                  </Field>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field
                      label="Atividade principal (CNAE)"
                      htmlFor="onb-ativ"
                      help="Define o valor exato do seu DAS mensal. Você pode adicionar outras atividades depois no perfil."
                    >
                      <select
                        id="onb-ativ"
                        value={atividade}
                        onChange={(e) => setAtividade(e.target.value)}
                        className="input"
                        aria-describedby="onb-ativ-feedback"
                      >
                        {ATIVIDADES.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.cnae ? `${a.cnae} — ${a.nome || a.label}` : a.label}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field
                      label="Data de abertura"
                      htmlFor="onb-abertura"
                      help="Se o seu MEI abriu neste ano, calculamos o limite anual proporcional automaticamente."
                      error={erros.dataAbertura}
                    >
                      <input
                        id="onb-abertura"
                        type="date"
                        max={todayISO()}
                        value={dataAbertura}
                        onChange={(e) => {
                          setDataAbertura(e.target.value);
                          setErros((p) => ({ ...p, dataAbertura: null }));
                        }}
                        className="input num"
                        aria-invalid={!!erros.dataAbertura}
                        aria-describedby="onb-abertura-feedback"
                      />
                    </Field>
                  </div>

                  <Field label="Como você quer ser chamado?" htmlFor="onb-nome" error={erros.nome}>
                    <input
                      id="onb-nome"
                      maxLength={60}
                      value={nome}
                      onChange={(e) => {
                        setNome(e.target.value);
                        setErros((p) => ({ ...p, nome: null }));
                      }}
                      placeholder="Ex.: Lucas"
                      className="input"
                      aria-invalid={!!erros.nome}
                      aria-describedby={erros.nome ? 'onb-nome-feedback' : undefined}
                    />
                  </Field>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setErros({});
                        setPasso(1);
                      }}
                      className="btn btn-secondary flex-1 sm:flex-initial"
                    >
                      Voltar
                    </button>
                    <button type="submit" className="btn btn-primary flex-1 sm:flex-initial">
                      <span>Continuar</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}

              {passo === 3 && (
                <div className="space-y-5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-pos-soft text-pos flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h1 className="text-page font-semibold text-ink break-words">
                        Tudo pronto, {nome || 'empreendedor'}!
                      </h1>
                      <p className="text-body text-ink2 mt-0.5">
                        Veja o que você encontra no seu painel todos os dias:
                      </p>
                    </div>
                  </div>

                  {/* Mini tour de três cartões */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { Icon: Gauge, titulo: 'Acompanhe seu limite', texto: 'Termômetro anual claro com três faixas e projeção.' },
                      { Icon: CalendarCheck2, titulo: 'Gere seu DAS sem erro', texto: 'Copie o CNPJ com um toque e siga os 5 passos.' },
                      { Icon: Wallet, titulo: 'Registre o que entra e sai', texto: 'Toques rápidos ou importação de XML e extrato.' },
                    ].map(({ Icon, titulo, texto }) => (
                      <div key={titulo} className="rounded-card bg-sunken/60 p-3.5 space-y-1.5">
                        <Icon className="w-4 h-4 text-accent" />
                        <p className="text-body font-semibold text-ink">{titulo}</p>
                        <p className="text-aux text-ink2">{texto}</p>
                      </div>
                    ))}
                  </div>

                  {/* Escolha do modo de uso (v2.0 seção 4.1) */}
                  <div className="space-y-2 pt-1">
                    <p className="text-body font-medium text-ink">Como prefere começar agora?</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        aria-pressed={modoEscolhido === 'demo'}
                        onClick={() => setModoEscolhido('demo')}
                        className={`text-left rounded-ctl p-3.5 border transition-colors ${
                          modoEscolhido === 'demo'
                            ? 'border-accent bg-accent-soft/50'
                            : 'border-line bg-sunken/40 hover:bg-sunken/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-body font-semibold text-ink">Explorar com dados de exemplo</p>
                          {modoEscolhido === 'demo' ? (
                            <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                          ) : (
                            <Circle className="w-4 h-4 text-ink3/50 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="text-aux text-ink2 mt-0.5">
                          Painel já preenchido para testar todas as funções.
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-pressed={modoEscolhido === 'real'}
                        onClick={() => setModoEscolhido('real')}
                        className={`text-left rounded-ctl p-3.5 border transition-colors ${
                          modoEscolhido === 'real'
                            ? 'border-accent bg-accent-soft/50'
                            : 'border-line bg-sunken/40 hover:bg-sunken/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-body font-semibold text-ink">Começar com meus dados</p>
                          {modoEscolhido === 'real' ? (
                            <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                          ) : (
                            <Circle className="w-4 h-4 text-ink3/50 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="text-aux text-ink2 mt-0.5">
                          Começa do zero e guarda tudo só no seu navegador.
                        </p>
                      </button>
                    </div>
                    <p className="text-aux text-ink3">Você pode alternar entre os dois modos a qualquer momento em Configurações.</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      disabled={carregando}
                      onClick={() => {
                        setErros({});
                        setPasso(2);
                      }}
                      className="btn btn-secondary flex-1 sm:flex-initial"
                    >
                      Voltar
                    </button>
                    <button
                      type="button"
                      disabled={carregando}
                      onClick={finalizarOnboarding}
                      className="btn btn-primary flex-1 sm:flex-initial"
                    >
                      <span>{carregando ? 'Preparando painel...' : 'Ir para o início'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )}
      </main>

      <footer className="relative z-10 text-center text-aux text-ink3 py-1">
        Norteia MEI · Ferramenta independente, sem vínculo com o governo, e não substitui contabilidade.
      </footer>

      {/* Modal "Esqueci minha senha" */}
      <Modal
        open={esqueciAberto}
        onClose={() => {
          setEsqueciAberto(false);
          setErroRecuperacao(null);
        }}
        title="Recuperar acesso"
        subtitle="Informe o e-mail da sua conta para receber o link de redefinição."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const recLimpo = emailRecuperacao.trim();
            if (!recLimpo) {
              setErroRecuperacao('Informe seu e-mail para continuar (ex.: voce@exemplo.com.br).');
              return;
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recLimpo)) {
              setErroRecuperacao('Confira o formato do e-mail digitado (ex.: voce@exemplo.com.br).');
              return;
            }
            setErroRecuperacao(null);
            toast('Pronto! Se o e-mail estiver cadastrado, enviaremos o link para redefinir sua senha.');
            setEsqueciAberto(false);
          }}
          noValidate
          className="space-y-4"
        >
          <Field label="Seu e-mail de cadastro" htmlFor="rec-email" error={erroRecuperacao}>
            <input
              id="rec-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              maxLength={120}
              value={emailRecuperacao}
              onChange={(e) => {
                setEmailRecuperacao(e.target.value);
                setErroRecuperacao(null);
              }}
              placeholder="voce@exemplo.com.br"
              className="input"
              aria-invalid={!!erroRecuperacao}
              aria-describedby={erroRecuperacao ? 'rec-email-feedback' : undefined}
            />
          </Field>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEsqueciAberto(false);
                setErroRecuperacao(null);
              }}
              className="btn btn-secondary w-full sm:w-auto"
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary w-full sm:w-auto">
              Enviar instruções
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal de aviso: Conectar com Google em breve (renderizado apenas com a feature flag ativa) */}
      {ENABLE_GOOGLE_AUTH && (
        <Modal
          open={googleBreveAberto}
          onClose={() => setGoogleBreveAberto(false)}
          title="Conexão com Google em breve"
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-ctl bg-sunken/60 border border-line">
              <div className="w-10 h-10 rounded-full bg-surface border border-line flex items-center justify-center shrink-0">
                <GoogleIcon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-body font-medium text-ink">Login com 1 clique</p>
                <p className="text-aux text-ink3">Acesso rápido e seguro com sua conta Google</p>
              </div>
            </div>

            <p className="text-body text-ink2 leading-relaxed">
              Estamos concluindo a conexão com o Google para você entrar com apenas um toque, sem precisar decorar mais uma senha.
            </p>

            <p className="text-aux text-ink3">
              Por enquanto, por favor utilize seu <strong>e-mail e senha</strong> para acessar ou criar sua conta no Norteia MEI.
            </p>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setGoogleBreveAberto(false)}
                className="btn btn-primary w-full sm:w-auto"
              >
                Entendi, vou usar e-mail e senha
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
