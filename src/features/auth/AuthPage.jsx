import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Eye, EyeOff, ShieldCheck, CheckCircle2, Gauge, CalendarCheck2, Wallet,
  ArrowRight, Sparkles, Lock, Mail, Check, Circle, ArrowLeft, TrendingUp, Calculator,
} from 'lucide-react';
import { BrandText, ThemeToggle, Field, Modal, StatusChip } from '@/components/ui';
import { useStore } from '@/data/store';
import { useToast } from '@/components/Toast';
import { maskCNPJ, isValidCNPJ } from '@/lib/cnpj';
import { onlyDigits, money } from '@/lib/format';
import { ATIVIDADES } from '@/data/fiscalConfig';
import { DEMO_COMPANY } from '@/data/mock';
import { calcularPrecoCerto, EXEMPLOS_PRECO_CERTO } from '@/features/precoCerto/calcPrecoCerto';

const EXEMPLO_SLIDE_PRECO = calcularPrecoCerto(EXEMPLOS_PRECO_CERTO.A);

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

const PILARES = [
  {
    id: 'limite',
    Icon: Gauge,
    tag: 'Teto anual do MEI',
    titulo: 'Termômetro claro do limite anual',
    texto: 'Acompanhe em tempo real quanto falta para o teto de R$ 81.000 e simule suas vendas até dezembro.',
  },
  {
    id: 'das',
    Icon: CalendarCheck2,
    tag: 'Imposto mensal em dia',
    titulo: 'Seu DAS em dia, sem sustos',
    texto: 'Saiba o valor exato do mês, copie seu CNPJ com um toque e siga o passo a passo oficial.',
  },
  {
    id: 'preco-certo',
    Icon: Calculator,
    tag: 'Preço certo em segundos',
    titulo: 'Preço certo, sem prejuízo',
    isNovo: true,
    texto: 'Some material e mão de obra e veja o preço mínimo e quanto sobra de lucro, em 4 passos rápidos.',
  },
  {
    id: 'caixa',
    Icon: Wallet,
    tag: 'Organização diária',
    titulo: 'O que entrou e saiu, sem termos contábeis',
    texto: 'Registre em poucos toques ou importe o XML ou PDF das notas e o extrato do banco direto no navegador.',
  },
];

/**
 * Login, cadastro (seção 8.1) e Onboarding de 3 passos (seção 8.2 + escolha do modo de uso na v2.0).
 */
export function AuthPage() {
  const { sessao, entrar, criarConta, verDemonstracao, concluirOnboarding, sair } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();

  const emOnboarding = sessao?.logado && !sessao?.onboardingConcluido;

  const [aba, setAba] = useState('entrar'); // entrar | criar
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erros, setErros] = useState({});
  const [shakeKey, setShakeKey] = useState(0);
  const [esqueciAberto, setEsqueciAberto] = useState(false);
  const [emailRecuperacao, setEmailRecuperacao] = useState('');
  const [googleBreveAberto, setGoogleBreveAberto] = useState(false);

  // Carrossel interativo de demonstração na coluna à esquerda
  const [pilarAtivo, setPilarAtivo] = useState(0);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (emOnboarding || pausado) return undefined;
    const t = setInterval(() => {
      setPilarAtivo((prev) => (prev + 1) % PILARES.length);
    }, 4800);
    return () => clearInterval(t);
  }, [emOnboarding, pausado]);

  // Onboarding (3 passos)
  const [passo, setPasso] = useState(1);
  const [cnpj, setCnpj] = useState('');
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [avisoManualCnpj, setAvisoManualCnpj] = useState(false);
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [atividade, setAtividade] = useState('servicos');
  const [dataAbertura, setDataAbertura] = useState('2023-03-10');
  const [nome, setNome] = useState('');
  const [modoEscolhido, setModoEscolhido] = useState('demo');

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
    const next = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Digite um e-mail válido.';
    }

    if (aba === 'entrar') {
      if (senha.length < 8) {
        next.senha = 'A senha precisa ter pelo menos 8 caracteres.';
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
      entrar(email.trim());
      toast('Bem-vindo de volta ao Norteia MEI.');
      navigate('/');
    }
  };

  const entrarComGoogle = async () => {
    setCarregando(true);
    await new Promise((r) => setTimeout(r, 320));
    setCarregando(false);
    if (aba === 'criar') {
      setPasso(1);
      criarConta('empreendedor@gmail.com');
      toast('Conta Google vinculada! Conclua a configuração rápida do seu MEI.');
    } else {
      entrar('empreendedor@gmail.com');
      toast('Sessão iniciada com Google.');
      navigate('/');
    }
  };

  const confirmarPasso1 = async (e) => {
    e.preventDefault();
    if (!isValidCNPJ(cnpj)) {
      setErros({ cnpj: 'CNPJ inválido. Confira os 14 números ou preencha um CNPJ de exemplo abaixo.' });
      return;
    }
    setErros({});
    setBuscandoCnpj(true);
    await new Promise((r) => setTimeout(r, 420));
    setBuscandoCnpj(false);
    const digits = onlyDigits(cnpj);
    if (digits.endsWith('99')) {
      setAvisoManualCnpj(true);
      setRazaoSocial('');
      setNomeFantasia('');
    } else {
      setAvisoManualCnpj(false);
      setRazaoSocial(`LUCAS SILVA ${digits.slice(0, 8)}`);
      setNomeFantasia('Lucas Silva Design');
      setNome('Lucas');
    }
    setPasso(2);
  };

  const confirmarPasso2 = (e) => {
    e.preventDefault();
    const next = {};
    if (!razaoSocial.trim()) next.razaoSocial = 'Informe a razão social.';
    if (!nomeFantasia.trim()) next.nomeFantasia = 'Informe o nome fantasia.';
    if (!nome.trim()) next.nome = 'Informe como prefere ser chamado.';
    if (!dataAbertura) next.dataAbertura = 'Informe a data de abertura.';
    if (Object.keys(next).length) {
      setErros(next);
      return;
    }
    setErros({});
    setPasso(3);
  };

  const finalizarOnboarding = async () => {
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
    toast('Tudo pronto! Bem-vindo ao Norteia MEI.');
    navigate('/');
  };

  const abrirDemoDireto = () => {
    verDemonstracao();
    toast('Você está explorando com dados de exemplo.');
    navigate('/');
  };

  const abrirDemoPrecoCerto = () => {
    verDemonstracao();
    toast('Você está explorando o Preço Certo com dados de exemplo.');
    navigate('/preco-certo');
  };

  return (
    <div className="min-h-screen bg-page text-ink flex flex-col justify-between p-4 sm:p-6 relative overflow-hidden">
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

      {/* Topo com marca, selo de confiança e botão de alternar modo */}
      <header className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between gap-4 py-1">
        <div className="flex items-center gap-3">
          <BrandText size="lg" />
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-surface/80 px-3 py-1 text-aux text-ink2 border border-line">
            <span className="w-2 h-2 rounded-full bg-pos" />
            Gestão diária para MEI
          </span>
        </div>

        <div
          className="w-10 h-10 rounded-full bg-surface flex items-center justify-center overflow-hidden"
          style={{ border: '1px solid var(--card-border)', boxShadow: 'var(--card-highlight)' }}
        >
          <ThemeToggle className="!min-w-0 !min-h-0 w-10 h-10 !rounded-full" />
        </div>
      </header>

      <main className="relative z-10 w-full max-w-6xl mx-auto my-6 flex-1 flex items-center">
        {!emOnboarding ? (
          <motion.div
            key="login-grid"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
            className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
              {/* ===============================================================
                  COLUNA ESQUERDA (6 COLUNAS): VITRINE DINÂMICA DO PRODUTO (NO MOBILE FICA ACIMA)
                 =============================================================== */}
              <div
                className="lg:col-span-6 flex flex-col gap-6 order-1"
                onMouseEnter={() => setPausado(true)}
                onMouseLeave={() => setPausado(false)}
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="label-caps text-accent">ORGANIZAÇÃO FISCAL E FINANCEIRA</p>
                    <h2 className="text-[26px] sm:text-[30px] leading-[34px] sm:leading-[38px] font-semibold text-ink tracking-tight">
                      Seu MEI com rumo, sem complicação.
                    </h2>
                    <p className="text-body text-ink2 leading-relaxed max-w-lg">
                      Acompanhe seu limite anual, prepare o DAS mensal e controle suas entradas e saídas em uma única visão clara.
                    </p>
                  </div>

                  {/* Painel interativo que demonstra ao vivo os 4 pilares (Seção 11) */}
                  <div className="card p-5 space-y-4 relative">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-pos" />
                        <span className="text-aux font-medium text-ink2">
                          Prévia interativa · {PILARES[pilarAtivo]?.tag}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5" role="tablist" aria-label="Recursos em destaque">
                        {PILARES.map((p, idx) => (
                          <button
                            key={p.id}
                            type="button"
                            role="tab"
                            aria-selected={pilarAtivo === idx}
                            aria-label={p.titulo}
                            onClick={() => setPilarAtivo(idx)}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              pilarAtivo === idx ? 'w-6 bg-accent' : 'w-2 bg-sunken hover:bg-ink3/50'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="min-h-[132px] flex flex-col justify-center">
                      {pilarAtivo === 0 && (
                        <motion.div
                          key="prev-limite"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="icon-tile w-8 h-8">
                                <TrendingUp className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-body font-semibold text-ink">Termômetro do Teto Anual</p>
                                <p className="text-aux text-ink3 num">Limite legal: R$ 81.000,00 / ano</p>
                              </div>
                            </div>
                            <StatusChip tone="pos">Zona segura</StatusChip>
                          </div>

                          <div className="flex items-baseline justify-between gap-2 num">
                            <span className="text-[22px] font-semibold text-ink">R$ 48.650,00</span>
                            <span className="text-aux text-pos font-medium">40% livre (R$ 32.350,00)</span>
                          </div>

                          <div className="h-3 w-full rounded-full bg-sunken overflow-hidden relative">
                            <span className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-surface z-10" />
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: '60%' }}
                              transition={{ duration: 0.65, ease: [0.2, 0, 0, 1] }}
                              className="h-full rounded-full bg-pos"
                            />
                          </div>
                        </motion.div>
                      )}

                      {pilarAtivo === 1 && (
                        <motion.div
                          key="prev-das"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="icon-tile w-8 h-8">
                                <CalendarCheck2 className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-body font-semibold text-ink">Guia DAS do mês</p>
                                <p className="text-aux text-ink3">INSS (5% do salário mínimo) + ISS/ICMS</p>
                              </div>
                            </div>
                            <StatusChip tone="warn">Vence dia 20</StatusChip>
                          </div>

                          <div className="rounded-ctl bg-sunken/70 p-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-aux text-ink2">Valor esperado da guia</p>
                              <p className="text-[22px] font-semibold text-ink num">R$ 86,05</p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-ctl bg-surface px-3 py-1.5 text-aux font-medium text-ink border border-line">
                              <CheckCircle2 className="w-3.5 h-3.5 text-pos" />
                              Passo a passo oficial
                            </span>
                          </div>
                        </motion.div>
                      )}

                      {pilarAtivo === 2 && (
                        <motion.div
                          key="prev-preco-certo"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="icon-tile w-8 h-8 shrink-0">
                                <Calculator className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-body font-semibold text-ink truncate">
                                  {EXEMPLOS_PRECO_CERTO.A.nome}
                                </p>
                                <p className="text-aux text-ink3 truncate">
                                  Material + mão de obra + lucro
                                </p>
                              </div>
                            </div>
                            <StatusChip tone="pos">Lucro de {EXEMPLOS_PRECO_CERTO.A.lucro}%</StatusChip>
                          </div>

                          <div className="rounded-ctl bg-sunken/70 p-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-aux text-ink2">Preço sugerido</p>
                              <p className="text-[22px] font-semibold text-ink num">
                                {money(EXEMPLO_SLIDE_PRECO.precoSugerido)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={abrirDemoPrecoCerto}
                              className="inline-flex items-center gap-1.5 rounded-ctl bg-surface hover:bg-accent-soft/60 px-3 py-1.5 text-aux font-medium text-ink hover:text-accent border border-line transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-accent" />
                              <span>Testar o Preço Certo</span>
                            </button>
                          </div>

                          <p className="text-aux text-ink3 num">
                            Preço mínimo {money(EXEMPLO_SLIDE_PRECO.precoMinimo)}: abaixo disso há prejuízo.
                          </p>
                        </motion.div>
                      )}

                      {pilarAtivo === 3 && (
                        <motion.div
                          key="prev-caixa"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="icon-tile w-8 h-8">
                                <Wallet className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-body font-semibold text-ink">Resultado do mês</p>
                                <p className="text-aux text-ink3">Entradas, saídas e importação de XML/extrato</p>
                              </div>
                            </div>
                            <StatusChip tone="pos">+R$ 3.620,00</StatusChip>
                          </div>

                          <div className="flex items-end justify-between gap-2 h-14 pt-1 px-1">
                            {[42, 65, 52, 78, 64, 92].map((h, i) => (
                              <div key={i} className="flex-1 flex items-end justify-center gap-1 h-12">
                                <motion.div
                                  initial={{ height: 0 }}
                                  animate={{ height: `${h}%` }}
                                  transition={{ duration: 0.4, delay: i * 0.04 }}
                                  className="w-2.5 rounded-t-[3px] bg-pos"
                                />
                                <motion.div
                                  initial={{ height: 0 }}
                                  animate={{ height: `${Math.max(20, Math.round(h * 0.35))}%` }}
                                  transition={{ duration: 0.4, delay: i * 0.04 + 0.05 }}
                                  className="w-2.5 rounded-t-[3px] bg-warn/85"
                                />
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>

                  {/* Lista interativa dos 4 pilares */}
                  <div className="grid grid-cols-1 gap-2.5">
                    {PILARES.map(({ id, Icon, titulo, isNovo, texto }, idx) => {
                      const ativo = pilarAtivo === idx;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPilarAtivo(idx)}
                          className={`relative text-left rounded-card p-3.5 transition-all flex items-start gap-3 border ${
                            ativo
                              ? 'bg-surface border-accent/45 shadow-sm'
                              : 'bg-surface/60 border-line hover:bg-surface'
                          }`}
                        >
                          <div
                            className={`icon-tile shrink-0 mt-0.5 transition-colors ${
                              ativo ? 'bg-accent text-white' : ''
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-body font-semibold text-ink">{titulo}</p>
                              {isNovo && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent leading-none">
                                  Novo
                                </span>
                              )}
                            </div>
                            <p className="text-aux text-ink2 mt-0.5 leading-relaxed">{texto}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* ===============================================================
                  COLUNA DIREITA (6 COLUNAS): CARTÃO DE LOGIN/CADASTRO + EXPLORAR EXEMPLO (NO MOBILE FICA ABAIXO)
                 =============================================================== */}
              <div className="lg:col-span-6 flex flex-col gap-4 order-2">
                <motion.div
                  key={shakeKey}
                  animate={shakeKey > 0 ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                  transition={{ duration: 0.32 }}
                  className="card p-6 sm:p-8 flex flex-col justify-between gap-6"
                >
                <div className="space-y-5">
                  {/* Seletor deslizante de modo: Entrar | Criar conta */}
                  <div
                    role="tablist"
                    aria-label="Acesso à conta"
                    className="grid grid-cols-2 p-1 rounded-ctl bg-sunken relative"
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-ctl bg-surface shadow-sm border border-line/80 transition-transform duration-200 ease-out ${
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
                          type="button"
                          role="tab"
                          aria-selected={ativo}
                          onClick={() => alternarAba(item.id)}
                          className={`relative z-10 py-2 rounded-ctl text-body font-medium transition-colors select-none ${
                            ativo ? 'text-ink font-semibold' : 'text-ink2 hover:text-ink'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Título contextual animado */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={aba}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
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

                  {/* Botão Google com ícone oficial 4 cores (desativado temporariamente com aviso) */}
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setGoogleBreveAberto(true)}
                      title="Integração em desenvolvimento"
                      className="btn btn-secondary w-full opacity-75 hover:opacity-100 hover:border-accent/40 cursor-pointer"
                    >
                      <GoogleIcon className="w-4 h-4 shrink-0" />
                      <span>
                        {aba === 'entrar' ? 'Continuar com Google' : 'Cadastrar com Google'}
                      </span>
                      <span className="text-micro font-medium px-1.5 py-0.5 rounded bg-sunken text-ink3 ml-auto">
                        Em breve
                      </span>
                    </button>

                    <div className="flex items-center gap-3 text-aux text-ink3">
                      <span className="h-px flex-1 bg-line" />
                      <span>ou com seu e-mail</span>
                      <span className="h-px flex-1 bg-line" />
                    </div>
                  </div>

                  {/* Formulário de Login / Cadastro */}
                  <form onSubmit={validarLogin} className="space-y-4" noValidate>
                    <Field label="E-mail" htmlFor="auth-email" error={erros.email}>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setErros((p) => ({ ...p, email: null, credenciais: null }));
                          }}
                          placeholder="voce@exemplo.com.br"
                          className="input pl-10"
                          aria-invalid={!!erros.email}
                        />
                      </div>
                    </Field>

                    <Field
                      label="Senha"
                      htmlFor="auth-senha"
                      help={aba === 'entrar' ? 'Digite sua senha de acesso.' : undefined}
                      error={erros.senha}
                    >
                      <div className="relative">
                        <Lock className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-senha"
                          type={mostrarSenha ? 'text' : 'password'}
                          autoComplete={aba === 'entrar' ? 'current-password' : 'new-password'}
                          value={senha}
                          onChange={(e) => {
                            setSenha(e.target.value);
                            setErros((p) => ({ ...p, senha: null, credenciais: null }));
                          }}
                          placeholder="••••••••"
                          className="input pl-10 pr-11"
                          aria-invalid={!!erros.senha}
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarSenha((v) => !v)}
                          aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-ink3 hover:text-ink rounded-ctl"
                        >
                          {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </Field>

                    {/* Bloco exclusivo de "Criar conta": medidor de requisitos da senha + Confirmar senha */}
                    <AnimatePresence initial={false}>
                      {aba === 'criar' && (
                        <motion.div
                          key="cadastro-extra"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                          className="space-y-4 overflow-hidden"
                        >
                          {/* Indicadores dinâmicos dos 3 requisitos obrigatórios da senha */}
                          <div className="rounded-ctl bg-sunken/60 p-3 space-y-2 border border-line/70">
                            <div className="flex items-center justify-between text-aux">
                              <span className="text-ink2 font-medium">Requisitos da senha</span>
                              <span className="num text-ink3">{reqSenha.pontos}/3 atendidos</span>
                            </div>

                            {/* Barra de progresso de força da senha */}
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
                                { ok: reqSenha.temNumero, label: 'Pelo menos 1 número' },
                                { ok: reqSenha.temEspecial, label: '1 caractere especial' },
                              ].map((r) => (
                                <div
                                  key={r.label}
                                  className={`inline-flex items-center gap-1.5 text-aux transition-colors ${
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

                          {/* Campo Confirmar Senha */}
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
                                value={confirmarSenha}
                                onChange={(e) => {
                                  setConfirmarSenha(e.target.value);
                                  setErros((p) => ({ ...p, confirmarSenha: null }));
                                }}
                                placeholder="Repita a senha criada"
                                className="input pl-10 pr-11"
                                aria-invalid={!!erros.confirmarSenha}
                              />
                              <button
                                type="button"
                                onClick={() => setMostrarConfirmarSenha((v) => !v)}
                                aria-label={
                                  mostrarConfirmarSenha ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'
                                }
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-ink3 hover:text-ink rounded-ctl"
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
                                className={`text-aux inline-flex items-center gap-1.5 mt-0.5 ${
                                  senhasCoincidem ? 'text-pos' : 'text-warn'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {senhasCoincidem
                                    ? 'As senhas coincidem.'
                                    : 'Digite exatamente a mesma senha acima.'}
                                </span>
                              </p>
                            )}
                          </Field>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {erros.credenciais && (
                      <p role="alert" className="text-aux text-risk bg-risk-soft p-3 rounded-ctl">
                        {erros.credenciais}
                      </p>
                    )}

                    {aba === 'entrar' && (
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => setEsqueciAberto(true)}
                          className="btn btn-link text-aux"
                        >
                          Esqueci minha senha
                        </button>
                      </div>
                    )}

                    <motion.button
                      whileTap={{ scale: 0.99 }}
                      type="submit"
                      disabled={carregando}
                      className="btn btn-primary w-full group"
                    >
                      <span>
                        {carregando
                          ? 'Verificando...'
                          : aba === 'entrar'
                          ? 'Entrar no painel'
                          : 'Criar conta e continuar'}
                      </span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </motion.button>
                  </form>
                </div>

                {/* Rodapé de segurança do cartão */}
                <div className="pt-4 border-t border-line flex items-start gap-2.5 text-aux text-ink3">
                  <ShieldCheck className="w-4 h-4 text-pos shrink-0 mt-0.5" />
                  <span>
                    Pedimos só o necessário. Nunca solicitamos senha do gov.br, certificado digital ou senhas bancárias.
                  </span>
                </div>
              </motion.div>

              {/* Atalho rápido para explorar a demonstração — agrupado logo abaixo do login/criar conta */}
              <motion.div
                whileHover={{ y: -2 }}
                transition={{ duration: 0.16 }}
                className="card p-4 sm:p-5 bg-accent-soft/65 border border-accent/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
              >
                <div className="space-y-0.5">
                  <p className="text-body font-semibold text-ink flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-accent" />
                    <span>Quer testar o painel preenchido agora?</span>
                  </p>
                  <p className="text-aux text-ink2">
                    Acesse imediatamente com dados de exemplo sem precisar digitar nada.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={abrirDemoDireto}
                  className="btn btn-primary btn-sm shrink-0 group self-start sm:self-auto"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Explorar exemplo</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </motion.div>
            </div>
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
              transition={{ duration: 0.22 }}
              className="w-full max-w-xl mx-auto card p-6 sm:p-8 space-y-6"
            >
              {/* Indicador de progresso no topo + botão para voltar ao login */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-aux text-ink3">
                  <span className="font-medium text-accent">Passo {passo} de 3 · Configuração inicial</span>
                  <button
                    type="button"
                    onClick={() => {
                      sair();
                      setPasso(1);
                    }}
                    className="btn btn-link text-aux inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar para o login</span>
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-sunken overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(passo / 3) * 100}%` }}
                    transition={{ duration: 0.3 }}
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
                    help="Formato 00.000.000/0001-00 com validação dos dígitos verificadores."
                    error={erros.cnpj}
                  >
                    <input
                      id="onb-cnpj"
                      inputMode="numeric"
                      value={cnpj}
                      onChange={(e) => {
                        setCnpj(maskCNPJ(e.target.value));
                        setErros({});
                      }}
                      placeholder="00.000.000/0001-00"
                      className="input num text-card font-semibold"
                      aria-invalid={!!erros.cnpj}
                    />
                  </Field>

                  <div className="flex items-center justify-between gap-2 text-aux text-ink3">
                    <span>Não está com o CNPJ em mãos?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCnpj(maskCNPJ(DEMO_COMPANY.cnpj));
                        setErros({});
                      }}
                      className="btn btn-link text-aux"
                    >
                      Preencher CNPJ de exemplo válido
                    </button>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button type="submit" disabled={buscandoCnpj} className="btn btn-primary">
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
                        ? 'Não encontramos os dados na consulta pública. Preencha manualmente abaixo.'
                        : 'Encontramos estes dados para o seu CNPJ. Você pode editar qualquer campo.'}
                    </p>
                  </div>

                  <Field label="Razão social" htmlFor="onb-razao" error={erros.razaoSocial}>
                    <input
                      id="onb-razao"
                      value={razaoSocial}
                      onChange={(e) => setRazaoSocial(e.target.value)}
                      className="input"
                    />
                  </Field>

                  <Field label="Nome fantasia" htmlFor="onb-fantasia" error={erros.nomeFantasia}>
                    <input
                      id="onb-fantasia"
                      value={nomeFantasia}
                      onChange={(e) => setNomeFantasia(e.target.value)}
                      className="input"
                    />
                  </Field>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field
                      label="Atividade principal (CNAE)"
                      htmlFor="onb-ativ"
                      help="Até 16 atividades secundárias podem ser marcadas no seu perfil."
                    >
                      <select
                        id="onb-ativ"
                        value={atividade}
                        onChange={(e) => setAtividade(e.target.value)}
                        className="input"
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
                      help="No ano de abertura, o limite é proporcional."
                      error={erros.dataAbertura}
                    >
                      <input
                        id="onb-abertura"
                        type="date"
                        value={dataAbertura}
                        onChange={(e) => setDataAbertura(e.target.value)}
                        className="input num"
                      />
                    </Field>
                  </div>

                  <Field label="Como você quer ser chamado?" htmlFor="onb-nome" error={erros.nome}>
                    <input
                      id="onb-nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Ex.: Lucas"
                      className="input"
                    />
                  </Field>

                  <div className="flex items-center justify-between pt-2">
                    <button type="button" onClick={() => setPasso(1)} className="btn btn-secondary">
                      Voltar
                    </button>
                    <button type="submit" className="btn btn-primary">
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
                    <div>
                      <h1 className="text-page font-semibold text-ink">Tudo pronto, {nome || 'empreendedor'}!</h1>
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
                        onClick={() => setModoEscolhido('demo')}
                        className={`text-left rounded-card p-3.5 border transition-all ${
                          modoEscolhido === 'demo'
                            ? 'border-accent bg-accent-soft/50'
                            : 'border-line bg-surface hover:bg-sunken/50'
                        }`}
                      >
                        <p className="text-body font-semibold text-ink">Explorar com dados de exemplo</p>
                        <p className="text-aux text-ink2 mt-0.5">
                          Painel já preenchido para testar todas as funções.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoEscolhido('real')}
                        className={`text-left rounded-card p-3.5 border transition-all ${
                          modoEscolhido === 'real'
                            ? 'border-accent bg-accent-soft/50'
                            : 'border-line bg-surface hover:bg-sunken/50'
                        }`}
                      >
                        <p className="text-body font-semibold text-ink">Começar com meus dados</p>
                        <p className="text-aux text-ink2 mt-0.5">
                          Começa do zero e guarda tudo só no seu navegador.
                        </p>
                      </button>
                    </div>
                    <p className="text-aux text-ink3">Você pode alternar entre os dois modos a qualquer momento em Configurações.</p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button type="button" onClick={() => setPasso(2)} className="btn btn-secondary">
                      Voltar
                    </button>
                    <button type="button" onClick={finalizarOnboarding} className="btn btn-primary">
                      <span>Ir para o início</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )}
      </main>

      <footer className="relative z-10 text-center text-aux text-ink3 py-1">
        Norteia MEI · Ferramenta independente. Não é um serviço oficial do governo.
      </footer>

      {/* Modal "Esqueci minha senha" */}
      <Modal
        open={esqueciAberto}
        onClose={() => setEsqueciAberto(false)}
        title="Recuperar acesso"
        subtitle="Enviaremos instruções para redefinir sua senha."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            toast('Se o e-mail estiver cadastrado, você receberá as instruções (simulado).');
            setEsqueciAberto(false);
          }}
          className="space-y-4"
        >
          <Field label="Seu e-mail de cadastro" htmlFor="rec-email">
            <input
              id="rec-email"
              type="email"
              required
              value={emailRecuperacao}
              onChange={(e) => setEmailRecuperacao(e.target.value)}
              placeholder="voce@exemplo.com.br"
              className="input"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEsqueciAberto(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" onClick={() => {}} className="btn btn-primary">
              Enviar instruções
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal de aviso: Conectar com Google em breve */}
      <Modal
        open={googleBreveAberto}
        onClose={() => setGoogleBreveAberto(false)}
        title="Conexão com Google em breve"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3.5 rounded-lg bg-sunken/60 border border-line">
            <div className="w-10 h-10 rounded-full bg-card border border-line flex items-center justify-center shrink-0">
              <GoogleIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-body font-medium text-ink">Login com 1 clique</p>
              <p className="text-aux text-ink3">Integração oficial OAuth 2.0</p>
            </div>
          </div>

          <p className="text-body text-ink2 leading-relaxed">
            Estamos finalizando a integração segura com a API de autenticação do Google. Em breve você poderá entrar ou criar sua conta diretamente com sua conta Google.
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
    </div>
  );
}
