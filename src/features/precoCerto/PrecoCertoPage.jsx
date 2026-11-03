import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calculator, Plus, Trash2, HelpCircle, CheckCircle2, AlertTriangle,
  Copy, Check, BookmarkCheck, FilePlus2, Edit3, ArrowRight, ArrowLeft,
  Search, Sparkles, Tag, Clock, DollarSign, Percent, Layers, Info,
  CopyPlus, RotateCcw, Store, TrendingUp,
} from 'lucide-react';
import { StatusChip, Modal, EmptyState, Banner } from '@/components/ui';
import { useStore } from '@/data/store';
import { repository } from '@/data/repository';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import {
  PROFISSOES_PRECO_CERTO,
  OPCOES_ESFORCO,
  EXEMPLOS_PRECO_CERTO,
  calcularPrecoCerto,
  avaliarPrecoCobradoHoje,
  avaliarComparacaoMercado,
} from './calcPrecoCerto';
import { money, uid } from '@/lib/format';
import { fmtDate } from '@/lib/dates';
import { rise, stagger } from '@/lib/motion';
import { copyText } from '@/lib/download';

/** Textos exatos do botão de ajuda (?) da Seção 6 do adendo. */
const TEXTOS_AJUDA = {
  nome: 'Exemplos: Bolo de pote de brigadeiro, Corte masculino, Limpeza residencial, Criação de logotipo.',
  tipo: 'Escolha Produto quando você entrega um item físico. Escolha Serviço quando você vende seu tempo e habilidade.',
  profissao: 'Serve apenas para mostrar lembretes de gastos que costumam ser esquecidos na sua área.',
  materiais: 'Some tudo que entra na produção: matéria-prima, embalagem, etiqueta, sacola, gás, produtos usados no atendimento.',
  rendimento: 'Se a receita ou compra de material rende 20 unidades, digite 20. O sistema divide o material e o tempo por 20 automaticamente.',
  tempo: 'Conte o tempo todo: preparo, execução, acabamento, limpeza, embalagem e atendimento ao cliente.',
  valorHora: 'É quanto você quer receber por cada hora de trabalho. Esse valor paga o seu salário.',
  esforco: 'Use quando o trabalho exige mais físico, atenção, risco ou responsabilidade do que o normal.',
  taxas: 'Descontos cobrados na hora de receber: maquininha de cartão, aplicativo de entrega, plataforma ou comissão.',
  lucro: 'É o que sobra para a empresa crescer e ter reserva, além do pagamento da sua hora de trabalho.',
  precoHoje: 'Opcional. Serve para comparar seu preço atual com o preço calculado e ver se há prejuízo.',
  mercado: 'Opcional. Coloque de 1 a 3 preços cobrados por concorrentes para ver se o seu preço está dentro da realidade.',
};

const PASSOS_WIZARD = [
  { num: 1, titulo: 'O que você vende' },
  { num: 2, titulo: 'Material' },
  { num: 3, titulo: 'Mão de obra' },
  { num: 4, titulo: 'Taxas e lucro' },
];

function criarEstadoInicial() {
  return {
    id: null,
    nome: '',
    tipo: 'produto',
    profissao: '',
    semMaterial: false,
    itensMaterial: [
      { id: uid('mat'), nome: '', valor: '' },
    ],
    rendimento: 1,
    horas: 1,
    minutos: 0,
    valorHora: 25,
    esforcoOpcao: 'normal',
    ajusteEsforco: 0,
    taxas: 0,
    lucro: 20,
    precoCobradoHoje: '',
    precosMercado: ['', '', ''],
  };
}

/** Botão de ajuda (?) acessível com explicação de uma frase (Seção 6). */
function HelpPopover({ id, texto, abertoId, setAbertoId }) {
  const aberto = abertoId === id;
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setAbertoId(aberto ? null : id)}
        aria-label="O que significa este campo?"
        aria-expanded={aberto}
        className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-xs transition-colors ${
          aberto
            ? 'bg-accent text-white'
            : 'bg-sunken text-ink3 hover:text-ink hover:bg-line'
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      <AnimatePresence>
        {aberto && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            role="tooltip"
            className="absolute left-0 bottom-full mb-2 w-64 sm:w-72 p-3 rounded-ctl glass shadow-xl z-30 text-aux text-ink font-normal leading-relaxed"
            style={{ border: '1px solid var(--glass-border)' }}
          >
            {texto}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Formata minutos em texto amigável (ex: "12 min" ou "1h 30min"). */
function formatarMinutos(min) {
  if (!Number.isFinite(min) || min <= 0) return '0 min';
  if (min < 1) return `${min.toFixed(1).replace('.', ',')} min`;
  const totalMin = Math.round(min);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export function PrecoCertoPage() {
  const { data, sessao, salvarPrecoCerto, duplicarPrecoCerto, removerPrecoCerto, trocarModo } = useStore();
  const { setServicoModal } = useUI();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const abaUrl = searchParams.get('aba');
  const [abaAtiva, setAbaAtiva] = useState(abaUrl === 'salvos' ? 'salvos' : 'calcular');
  const [passo, setPasso] = useState(1); // 1..4 ou 5 (visão de resultado completo)
  const [ajudaAberta, setAjudaAberta] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [avisoDemoSalvo, setAvisoDemoSalvo] = useState(false);
  const [destacarMinimo, setDestacarMinimo] = useState(false);

  // Auxiliar "Não sei meu valor da hora" (Seção 4.4)
  const [calcHoraAberto, setCalcHoraAberto] = useState(false);
  const [metaMensalHora, setMetaMensalHora] = useState('3200');
  const [horasMesCobradas, setHorasMesCobradas] = useState('120');

  // Aba "Meus preços": busca e modal de confirmação de exclusão
  const [buscaSalvos, setBuscaSalvos] = useState('');
  const [itemParaExcluir, setItemParaExcluir] = useState(null);

  // Estado do formulário com recuperação de rascunho no localStorage
  const [form, setForm] = useState(() => {
    const rascunho = repository.getPrecoCertoRascunho();
    if (rascunho && typeof rascunho === 'object' && rascunho.tipo) {
      return { ...criarEstadoInicial(), ...rascunho };
    }
    return criarEstadoInicial();
  });

  // Marca o selo "Novo" como visto ao visitar a página pela primeira vez (Seção 2)
  useEffect(() => {
    repository.setPrecoCertoNovoVisto(true);
  }, []);

  // Sincroniza parâmetros da URL (?aba=salvos ou ?aba=calcular&novo=1)
  useEffect(() => {
    const abaParam = searchParams.get('aba');
    const novoParam = searchParams.get('novo');
    if (abaParam === 'salvos') {
      setAbaAtiva('salvos');
    } else if (abaParam === 'calcular') {
      setAbaAtiva('calcular');
      if (novoParam === '1') {
        const limpo = criarEstadoInicial();
        setForm(limpo);
        setPasso(1);
        repository.setPrecoCertoRascunho(limpo);
        setSearchParams({ aba: 'calcular' }, { replace: true });
      }
    }
  }, [searchParams, setSearchParams]);

  // Salva rascunho automaticamente no navegador (Seção 7)
  useEffect(() => {
    repository.setPrecoCertoRascunho(form);
  }, [form]);

  const atualizarCampo = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  // Cálculo em tempo real (Seção 5)
  const resultado = useMemo(() => calcularPrecoCerto(form), [form]);

  // Teste do prejuízo (Seção 4.6 e 5 item 10)
  const avaliacaoHoje = useMemo(() => {
    const val = Number(String(form.precoCobradoHoje || '').replace(',', '.'));
    if (!val || val <= 0) return null;
    return avaliarPrecoCobradoHoje(val, resultado, form);
  }, [form, resultado]);

  // Comparação com o mercado (Seção 4.6.1 e 5.1 item 3)
  const avaliacaoMercado = useMemo(() => {
    const nums = (form.precosMercado || []).map((p) =>
      Number(String(p || '').replace(',', '.')),
    );
    return avaliarComparacaoMercado(nums, resultado, form);
  }, [form, resultado]);

  const profissaoInfo = useMemo(
    () => PROFISSOES_PRECO_CERTO.find((p) => p.id === form.profissao) || null,
    [form.profissao],
  );

  const labelUnidade = form.tipo === 'servico' ? 'por serviço' : 'por unidade';
  const labelUnidadeCurto = form.tipo === 'servico' ? 'serviço' : 'unidade';

  // Navegação entre os 4 passos respeitando o pulo do Passo 2 quando semMaterial = true
  const avancarPasso = (e) => {
    if (e) e.preventDefault();
    if (passo === 1) {
      setPasso(form.semMaterial ? 3 : 2);
    } else if (passo === 2) {
      setPasso(3);
    } else if (passo === 3) {
      setPasso(4);
    } else if (passo === 4) {
      setPasso(5);
    }
  };

  const voltarPasso = () => {
    if (passo === 5) {
      setPasso(4);
    } else if (passo === 4) {
      setPasso(3);
    } else if (passo === 3) {
      setPasso(form.semMaterial ? 1 : 2);
    } else if (passo === 2) {
      setPasso(1);
    }
  };

  const irParaPasso = (num) => {
    if (num === 2 && form.semMaterial) {
      // Se clicar diretamente no Passo 2 estando desmarcado, desmarca "semMaterial" e abre o Passo 2
      atualizarCampo('semMaterial', false);
      setPasso(2);
      return;
    }
    setPasso(num);
  };

  // Gerenciamento de itens de material (Passo 2)
  const adicionarItemMaterial = () => {
    setForm((prev) => ({
      ...prev,
      itensMaterial: [
        ...(prev.itensMaterial || []),
        { id: uid('mat'), nome: '', valor: '' },
      ],
    }));
  };

  const atualizarItemMaterial = (id, campo, valor) => {
    setForm((prev) => ({
      ...prev,
      itensMaterial: (prev.itensMaterial || []).map((item) =>
        item.id === id ? { ...item, [campo]: valor } : item,
      ),
    }));
  };

  const removerItemMaterial = (id) => {
    setForm((prev) => {
      const filtrados = (prev.itensMaterial || []).filter((i) => i.id !== id);
      return {
        ...prev,
        itensMaterial: filtrados.length > 0 ? filtrados : [{ id: uid('mat'), nome: '', valor: '' }],
      };
    });
  };

  // Ações do resultado (Seção 4.6)
  const handleSalvarPreco = () => {
    if (!resultado.valido || resultado.precoSugerido <= 0) {
      toast('Confira os campos em destaque antes de salvar.');
      return;
    }
    const nomeFinal = (form.nome || '').trim() || (form.tipo === 'servico' ? 'Serviço sem nome' : 'Produto sem nome');
    const primeiraVezNoDemo = sessao?.modo === 'demo' && !data?.preferencias?.jaSalvouPrecoCerto;

    const salvo = salvarPrecoCerto({
      ...form,
      nome: nomeFinal,
    });

    setForm((prev) => ({ ...prev, id: salvo.id, nome: nomeFinal }));
    if (primeiraVezNoDemo) {
      setAvisoDemoSalvo(true);
    }
    toast(`"${nomeFinal}" salvo em Meus preços.`);
  };

  const handleCopiarPreco = async () => {
    if (resultado.precoVitrine <= 0) return;
    const texto = money(resultado.precoVitrine);
    await copyText(texto);
    setCopiado(true);
    toast(`Preço ${texto} copiado!`);
    setTimeout(() => setCopiado(false), 1800);
  };

  const handleUsarNoOrcamento = (dadosItem = null) => {
    const nomeItem = dadosItem
      ? dadosItem.nome
      : (form.nome || '').trim() || (form.tipo === 'servico' ? 'Novo serviço' : 'Novo produto');
    const valorItem = dadosItem
      ? dadosItem.resultados?.precoVitrine || dadosItem.resultados?.precoSugerido || 0
      : resultado.precoVitrine || resultado.precoSugerido;

    setServicoModal({
      titulo: nomeItem,
      valor: valorItem,
      situacao: 'orcamento',
    });
  };

  const carregarExemplo = (chave = 'A') => {
    const ex = EXEMPLOS_PRECO_CERTO[chave] || EXEMPLOS_PRECO_CERTO.A;
    const novoEstado = {
      ...criarEstadoInicial(),
      ...ex,
      id: null,
      itensMaterial: (ex.itensMaterial || []).map((m) => ({ ...m, id: uid('mat') })),
      precosMercado: [...(ex.precosMercado || ['', '', ''])],
    };
    setForm(novoEstado);
    setAbaAtiva('calcular');
    setPasso(5);
    toast(`Exemplo "${ex.nome}" carregado.`);
  };

  const editarPrecoSalvo = (item) => {
    setForm({
      ...criarEstadoInicial(),
      ...item,
      itensMaterial:
        item.itensMaterial && item.itensMaterial.length > 0
          ? item.itensMaterial.map((m) => ({ ...m, id: m.id || uid('mat') }))
          : [{ id: uid('mat'), nome: '', valor: '' }],
      precosMercado: item.precosMercado || ['', '', ''],
    });
    setAbaAtiva('calcular');
    setPasso(5);
  };

  const limparFormulario = () => {
    const novo = criarEstadoInicial();
    setForm(novo);
    setPasso(1);
    setAvisoDemoSalvo(false);
    repository.setPrecoCertoRascunho(novo);
  };

  // Cálculo do auxiliar "Não sei meu valor da hora"
  const valorHoraCalculadoAux = useMemo(() => {
    const meta = Number(String(metaMensalHora || '').replace(',', '.')) || 0;
    const h = Number(String(horasMesCobradas || '').replace(',', '.')) || 0;
    if (meta <= 0 || h <= 0) return 0;
    return Math.ceil((meta / h) * 100) / 100;
  }, [metaMensalHora, horasMesCobradas]);

  // Lista filtrada de "Meus preços"
  const precosSalvos = data?.precosSalvos || [];
  const precosFiltrados = useMemo(() => {
    const q = buscaSalvos.trim().toLowerCase();
    if (!q) return precosSalvos;
    return precosSalvos.filter((p) => (p.nome || '').toLowerCase().includes(q));
  }, [precosSalvos, buscaSalvos]);

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6 pb-36 lg:pb-6">
      {/* =====================================================================
          CABEÇALHO DA PÁGINA + SELETOR DE DUAS OPÇÕES (Calcular | Meus preços)
         ===================================================================== */}
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-page font-semibold text-ink">Preço Certo</h1>
          <p className="text-body text-ink2 mt-0.5">Descubra quanto cobrar sem ter prejuízo.</p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div className="inline-flex p-1 rounded-ctl bg-sunken" role="tablist" aria-label="Modo do Preço Certo">
            <button
              type="button"
              role="tab"
              aria-selected={abaAtiva === 'calcular'}
              onClick={() => {
                setAbaAtiva('calcular');
                setSearchParams({ aba: 'calcular' }, { replace: true });
              }}
              className={`px-3.5 py-1.5 rounded-ctl text-body font-medium transition-colors ${
                abaAtiva === 'calcular' ? 'bg-surface text-ink shadow-sm font-semibold' : 'text-ink2 hover:text-ink'
              }`}
            >
              Calcular
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={abaAtiva === 'salvos'}
              onClick={() => {
                setAbaAtiva('salvos');
                setSearchParams({ aba: 'salvos' }, { replace: true });
              }}
              className={`px-3.5 py-1.5 rounded-ctl text-body font-medium transition-colors inline-flex items-center gap-1.5 ${
                abaAtiva === 'salvos' ? 'bg-surface text-ink shadow-sm font-semibold' : 'text-ink2 hover:text-ink'
              }`}
            >
              <span>Meus preços</span>
              {precosSalvos.length > 0 && (
                <span className="num text-[11px] font-semibold px-1.5 py-0.2 rounded-full bg-accent-soft text-accent">
                  {precosSalvos.length}
                </span>
              )}
            </button>
          </div>

          {abaAtiva === 'calcular' && (
            <button
              type="button"
              onClick={limparFormulario}
              title="Começar um novo cálculo em branco"
              className="btn btn-secondary btn-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Novo cálculo</span>
            </button>
          )}
        </div>
      </motion.div>

      {/* Aviso de salvamento no modo de exemplo (Seção 4.6) */}
      {avisoDemoSalvo && sessao?.modo === 'demo' && (
        <motion.div variants={rise}>
          <Banner
            tone="info"
            title="Salvo neste navegador"
            onDismiss={() => setAvisoDemoSalvo(false)}
            action={
              <button
                type="button"
                onClick={() => trocarModo('real')}
                className="btn btn-primary btn-sm"
              >
                Começar com meus dados
              </button>
            }
          >
            Seus preços ficam salvos neste navegador. Para usar com os seus próprios dados, escolha &ldquo;Começar com meus dados&rdquo;.
          </Banner>
        </motion.div>
      )}

      {/* =====================================================================
          VISÃO 1: CALCULAR (8 COLUNAS À ESQUERDA + 4 COLUNAS FIXAS À DIREITA)
         ===================================================================== */}
      {abaAtiva === 'calcular' ? (
        <motion.div variants={rise} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* COLUNA ESQUERDA (8 colunas): Passos 1 a 4 + Visão completa do resultado */}
          <div className="lg:col-span-8 space-y-6">
            {/* Indicador de progresso "Passo X de 4" (Seção 4.1) */}
            <div className="card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="label-caps text-accent">
                  {passo <= 4 ? `Passo ${passo} de 4` : 'Resultado do cálculo'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => carregarExemplo('A')}
                    className="text-aux text-accent hover:underline inline-flex items-center gap-1 font-medium"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Preencher com exemplo</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PASSOS_WIZARD.map((p) => {
                  const pulado = p.num === 2 && form.semMaterial;
                  const ativo = passo === p.num;
                  const concluido = (passo > p.num && !pulado) || passo === 5;
                  return (
                    <button
                      key={p.num}
                      type="button"
                      onClick={() => irParaPasso(p.num)}
                      className={`text-left rounded-ctl p-2.5 border transition-all flex items-center justify-between gap-2 ${
                        ativo
                          ? 'bg-accent-soft/60 border-accent text-ink font-semibold'
                          : concluido
                          ? 'bg-surface border-line text-ink2 hover:text-ink'
                          : 'bg-sunken/50 border-transparent text-ink3 hover:text-ink2'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-semibold inline-flex items-center justify-center shrink-0 num ${
                            ativo
                              ? 'bg-accent text-white'
                              : concluido
                              ? 'bg-pos/20 text-pos'
                              : 'bg-sunken text-ink3'
                          }`}
                        >
                          {concluido && !ativo ? <Check className="w-3 h-3" /> : p.num}
                        </span>
                        <span className="text-aux truncate">{p.titulo}</span>
                      </div>
                      {pulado && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-sunken text-ink3 shrink-0">
                          pulado
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lembrete quando "Meu trabalho não usa material" está marcado (Seção 4.2) */}
            {form.semMaterial && passo >= 3 && (
              <div className="rounded-card border border-line bg-sunken/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-aux text-ink2">
                  <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <span>
                    Você marcou que não usa material. Se usar algum item no serviço, inclua no Passo 2.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    atualizarCampo('semMaterial', false);
                    setPasso(2);
                  }}
                  className="btn btn-secondary btn-sm shrink-0 self-end sm:self-auto"
                >
                  Ir para o Passo 2
                </button>
              </div>
            )}

            {/* ===============================================================
                PASSO 1 — O QUE VOCÊ VENDE (Seção 4.2)
               =============================================================== */}
            {passo === 1 && (
              <form onSubmit={avancarPasso} className="card p-6 space-y-5">
                <div>
                  <h2 className="text-card font-semibold text-ink">1. O que você vende</h2>
                  <p className="text-aux text-ink2 mt-0.5">
                    Dê um nome ao item e escolha se você entrega um produto ou presta um serviço.
                  </p>
                </div>

                {/* Nome do produto ou serviço */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label htmlFor="pc-nome" className="text-body font-medium text-ink">
                      Nome do produto ou serviço
                    </label>
                    <HelpPopover
                      id="nome"
                      texto={TEXTOS_AJUDA.nome}
                      abertoId={ajudaAberta}
                      setAbertoId={setAjudaAberta}
                    />
                  </div>
                  <input
                    id="pc-nome"
                    type="text"
                    value={form.nome}
                    onChange={(e) => atualizarCampo('nome', e.target.value)}
                    placeholder="Ex.: Bolo de pote, Corte de cabelo, Logotipo"
                    className="input"
                  />
                </div>

                {/* Tipo: Produto ou Serviço */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-body font-medium text-ink">Tipo</span>
                    <HelpPopover
                      id="tipo"
                      texto={TEXTOS_AJUDA.tipo}
                      abertoId={ajudaAberta}
                      setAbertoId={setAjudaAberta}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: 'produto', label: 'Produto', desc: 'Cálculo por unidade produzida' },
                      { id: 'servico', label: 'Serviço', desc: 'Cálculo por serviço prestado' },
                    ].map((op) => {
                      const selecionado = form.tipo === op.id;
                      return (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => atualizarCampo('tipo', op.id)}
                          className={`text-left rounded-ctl p-3.5 border transition-all ${
                            selecionado
                              ? 'bg-accent-soft/50 border-accent text-ink shadow-sm'
                              : 'bg-sunken/40 border-line text-ink2 hover:text-ink'
                          }`}
                        >
                          <p className="text-body font-semibold text-ink">{op.label}</p>
                          <p className="text-aux text-ink3 mt-0.5">{op.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Profissão (opcional — 13 opções com lembretes de custos esquecidos) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label htmlFor="pc-profissao" className="text-body font-medium text-ink">
                        Profissão
                      </label>
                      <HelpPopover
                        id="profissao"
                        texto={TEXTOS_AJUDA.profissao}
                        abertoId={ajudaAberta}
                        setAbertoId={setAjudaAberta}
                      />
                    </div>
                    <span className="text-aux text-ink3">Opcional</span>
                  </div>
                  <select
                    id="pc-profissao"
                    value={form.profissao}
                    onChange={(e) => atualizarCampo('profissao', e.target.value)}
                    className="input"
                  >
                    <option value="">Selecione para ver lembretes da sua área (opcional)</option>
                    {PROFISSOES_PRECO_CERTO.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>

                  {profissaoInfo && (
                    <div className="rounded-ctl bg-accent-soft/55 border border-accent/25 p-3.5 flex items-start gap-2.5 text-aux text-ink">
                      <Sparkles className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-ink">Lembrete para {profissaoInfo.label}:</p>
                        <p className="text-ink2 mt-0.5">{profissaoInfo.dica}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Caixa de seleção: Meu trabalho não usa material */}
                <label className="rounded-ctl bg-sunken/55 border border-line p-3.5 flex items-start gap-3 cursor-pointer hover:bg-sunken/80 transition-colors">
                  <input
                    type="checkbox"
                    checked={Boolean(form.semMaterial)}
                    onChange={(e) => atualizarCampo('semMaterial', e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-line text-accent focus:ring-accent"
                  />
                  <div>
                    <span className="text-body font-medium text-ink block">
                      Meu trabalho não usa material (só mão de obra)
                    </span>
                    <span className="text-aux text-ink3 block mt-0.5">
                      Ao marcar esta opção, o Passo 2 (Material) é pulado e o custo de material fica R$ 0,00.
                    </span>
                  </div>
                </label>

                <div className="pt-3 border-t border-line flex items-center justify-end gap-3">
                  <button type="submit" className="btn btn-primary">
                    <span>Continuar</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* ===============================================================
                PASSO 2 — QUANTO CUSTA PRODUZIR (MATERIAL) (Seção 4.3)
               =============================================================== */}
            {passo === 2 && (
              <form onSubmit={avancarPasso} className="card p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <h2 className="text-card font-semibold text-ink">2. Quanto custa produzir (material)</h2>
                    <p className="text-aux text-ink2 mt-0.5">
                      Inclua embalagem, etiqueta e o que se perde no caminho.
                    </p>
                  </div>
                  <HelpPopover
                    id="materiais"
                    texto={TEXTOS_AJUDA.materiais}
                    abertoId={ajudaAberta}
                    setAbertoId={setAjudaAberta}
                  />
                </div>

                {profissaoInfo && (
                  <div className="rounded-ctl bg-sunken/70 border border-line px-3.5 py-2.5 text-aux text-ink2">
                    <strong className="text-ink font-medium">{profissaoInfo.label}:</strong> {profissaoInfo.dica}
                  </div>
                )}

                {/* Lista de itens de material */}
                <div className="space-y-2.5">
                  <div className="grid grid-cols-12 gap-2 text-aux text-ink3 font-medium px-1">
                    <span className="col-span-7 sm:col-span-8">Item de material</span>
                    <span className="col-span-4 sm:col-span-3">Valor (R$)</span>
                    <span className="col-span-1" />
                  </div>

                  {(form.itensMaterial || []).map((item, idx) => (
                    <div key={item.id || idx} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-7 sm:col-span-8">
                        <input
                          type="text"
                          value={item.nome}
                          onChange={(e) => atualizarItemMaterial(item.id, 'nome', e.target.value)}
                          placeholder={idx === 0 ? 'Ex.: Ingredientes, tecidos, peças' : 'Ex.: Embalagem, etiqueta'}
                          className="input"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-3">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.valor}
                          onChange={(e) => atualizarItemMaterial(item.id, 'valor', e.target.value)}
                          placeholder="0,00"
                          className="input num"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removerItemMaterial(item.id)}
                          aria-label="Remover item"
                          title="Remover item"
                          className="p-2 text-ink3 hover:text-risk rounded-ctl transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={adicionarItemMaterial}
                    className="btn btn-secondary btn-sm mt-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar item</span>
                  </button>
                </div>

                {/* Quantas unidades saem dessa produção? */}
                <div className="pt-3 border-t border-line space-y-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="pc-rendimento" className="text-body font-medium text-ink">
                      {form.tipo === 'servico'
                        ? 'Quantos serviços esse material atende?'
                        : 'Quantas unidades saem dessa produção?'}
                    </label>
                    <HelpPopover
                      id="rendimento"
                      texto={TEXTOS_AJUDA.rendimento}
                      abertoId={ajudaAberta}
                      setAbertoId={setAjudaAberta}
                    />
                  </div>
                  <div className="max-w-xs">
                    <input
                      id="pc-rendimento"
                      type="number"
                      min="1"
                      step="1"
                      value={form.rendimento}
                      onChange={(e) => atualizarCampo('rendimento', e.target.value)}
                      className="input num font-semibold"
                    />
                  </div>
                  {resultado.erros.rendimento && (
                    <p role="alert" className="text-aux text-risk">
                      {resultado.erros.rendimento}
                    </p>
                  )}
                </div>

                {/* Resumo do material em tempo real */}
                <div className="rounded-ctl bg-sunken/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border border-line/70">
                  <div>
                    <p className="text-aux text-ink3">Total de material da produção</p>
                    <p className="text-card font-semibold text-ink num mt-0.5">
                      {money(resultado.totalMaterial)}
                    </p>
                  </div>
                  <div>
                    <p className="text-aux text-ink3">Material {labelUnidade}</p>
                    <p className="text-card font-semibold text-accent num mt-0.5">
                      {money(resultado.materialPorUnidade)}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                  <button type="button" onClick={voltarPasso} className="btn btn-secondary">
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>
                  <button type="submit" className="btn btn-primary">
                    <span>Continuar</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* ===============================================================
                PASSO 3 — SUA MÃO DE OBRA (Seção 4.4)
               =============================================================== */}
            {passo === 3 && (
              <form onSubmit={avancarPasso} className="card p-6 space-y-5">
                <div>
                  <h2 className="text-card font-semibold text-ink">3. Sua mão de obra</h2>
                  <p className="text-aux text-ink2 mt-0.5">
                    Informe o tempo gasto e quanto vale a sua hora de trabalho.
                  </p>
                </div>

                {/* Tempo gasto na produção inteira / no serviço */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="pc-horas" className="text-body font-medium text-ink">
                      {form.tipo === 'servico' && Number(form.rendimento) === 1
                        ? 'Tempo gasto no serviço'
                        : 'Tempo gasto na produção inteira'}
                    </label>
                    <HelpPopover
                      id="tempo"
                      texto={TEXTOS_AJUDA.tempo}
                      abertoId={ajudaAberta}
                      setAbertoId={setAjudaAberta}
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-center">
                    <div>
                      <label htmlFor="pc-horas" className="text-aux text-ink3 block mb-1">
                        Horas
                      </label>
                      <input
                        id="pc-horas"
                        type="number"
                        min="0"
                        step="1"
                        value={form.horas}
                        onChange={(e) => atualizarCampo('horas', e.target.value)}
                        className="input num"
                      />
                    </div>
                    <div>
                      <label htmlFor="pc-minutos" className="text-aux text-ink3 block mb-1">
                        Minutos
                      </label>
                      <input
                        id="pc-minutos"
                        type="number"
                        min="0"
                        max="59"
                        step="1"
                        value={form.minutos}
                        onChange={(e) => atualizarCampo('minutos', e.target.value)}
                        className="input num"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 rounded-ctl bg-sunken/70 p-3 border border-line/60">
                      <p className="text-aux text-ink3">Tempo {labelUnidade}</p>
                      <p className="text-body font-semibold text-ink num mt-0.5">
                        {formatarMinutos(resultado.tempoPorUnidadeMinutos)}
                      </p>
                    </div>
                  </div>
                  {resultado.erros.tempo && (
                    <p role="alert" className="text-aux text-risk">
                      {resultado.erros.tempo}
                    </p>
                  )}
                </div>

                {/* Quanto vale sua hora de trabalho (R$) + Auxiliar "Não sei meu valor da hora" */}
                <div className="space-y-2 pt-2 border-t border-line">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label htmlFor="pc-valor-hora" className="text-body font-medium text-ink">
                        Quanto vale sua hora de trabalho (R$)
                      </label>
                      <HelpPopover
                        id="valorHora"
                        texto={TEXTOS_AJUDA.valorHora}
                        abertoId={ajudaAberta}
                        setAbertoId={setAjudaAberta}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setCalcHoraAberto((v) => !v)}
                      className="text-aux text-accent font-medium hover:underline"
                    >
                      {calcHoraAberto ? 'Fechar ajuda da hora' : 'Não sei meu valor da hora'}
                    </button>
                  </div>

                  <div className="max-w-xs">
                    <input
                      id="pc-valor-hora"
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.valorHora}
                      onChange={(e) => atualizarCampo('valorHora', e.target.value)}
                      placeholder="Ex.: 25,00"
                      className="input num font-semibold"
                    />
                  </div>
                  {resultado.erros.valorHora && (
                    <p role="alert" className="text-aux text-warn inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{resultado.erros.valorHora}</span>
                    </p>
                  )}

                  {/* Bloco expansível "Não sei meu valor da hora" (Seção 4.4) */}
                  <AnimatePresence initial={false}>
                    {calcHoraAberto && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 rounded-card bg-sunken/75 border border-line p-4 space-y-3">
                          <p className="text-body font-semibold text-ink">
                            Descubra seu valor da hora em 2 perguntas:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="aux-meta-mes" className="text-aux text-ink2 block mb-1">
                                Quanto quer tirar por mês (R$)?
                              </label>
                              <input
                                id="aux-meta-mes"
                                type="number"
                                min="0"
                                step="50"
                                value={metaMensalHora}
                                onChange={(e) => setMetaMensalHora(e.target.value)}
                                className="input num"
                              />
                            </div>
                            <div>
                              <label htmlFor="aux-horas-mes" className="text-aux text-ink2 block mb-1">
                                Quantas horas por mês consegue trabalhar cobrando?
                              </label>
                              <input
                                id="aux-horas-mes"
                                type="number"
                                min="1"
                                step="1"
                                value={horasMesCobradas}
                                onChange={(e) => setHorasMesCobradas(e.target.value)}
                                className="input num"
                              />
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
                            <p className="text-aux text-ink2">
                              Valor calculado da sua hora:{' '}
                              <strong className="text-ink font-semibold num">
                                {money(valorHoraCalculadoAux)}/h
                              </strong>
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                if (valorHoraCalculadoAux > 0) {
                                  atualizarCampo('valorHora', valorHoraCalculadoAux);
                                  setCalcHoraAberto(false);
                                  toast(`Valor da hora atualizado para ${money(valorHoraCalculadoAux)}.`);
                                }
                              }}
                              className="btn btn-primary btn-sm"
                            >
                              Usar este valor
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Ajuste pelo esforço do trabalho */}
                <div className="space-y-2 pt-2 border-t border-line">
                  <div className="flex items-center gap-2">
                    <span className="text-body font-medium text-ink">Ajuste pelo esforço do trabalho</span>
                    <HelpPopover
                      id="esforco"
                      texto={TEXTOS_AJUDA.esforco}
                      abertoId={ajudaAberta}
                      setAbertoId={setAjudaAberta}
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {OPCOES_ESFORCO.map((op) => {
                      const ativo = form.esforcoOpcao === op.id;
                      return (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              esforcoOpcao: op.id,
                              ajusteEsforco: op.valor !== null ? op.valor : prev.ajusteEsforco,
                            }));
                          }}
                          className={`px-3 py-2.5 rounded-ctl border text-aux font-medium transition-all ${
                            ativo
                              ? 'bg-accent-soft/60 border-accent text-ink font-semibold'
                              : 'bg-sunken/40 border-line text-ink2 hover:text-ink'
                          }`}
                        >
                          {op.label}
                        </button>
                      );
                    })}
                  </div>

                  {form.esforcoOpcao === 'outro' && (
                    <div className="max-w-xs pt-1">
                      <label htmlFor="pc-esforco-outro" className="text-aux text-ink2 block mb-1">
                        Percentual de ajuste (0% a 100%)
                      </label>
                      <input
                        id="pc-esforco-outro"
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={form.ajusteEsforco}
                        onChange={(e) => atualizarCampo('ajusteEsforco', e.target.value)}
                        className="input num"
                      />
                    </div>
                  )}
                </div>

                {/* Resumo da mão de obra em tempo real */}
                <div className="rounded-ctl bg-sunken/70 p-4 flex items-center justify-between gap-3 border border-line/70">
                  <div>
                    <p className="text-aux text-ink3">Mão de obra {labelUnidade}</p>
                    <p className="text-card font-semibold text-accent num mt-0.5">
                      {money(resultado.maoDeObraPorUnidade)}
                    </p>
                  </div>
                  {Number(form.rendimento) > 1 && (
                    <div className="text-right">
                      <p className="text-aux text-ink3">Mão de obra da produção inteira</p>
                      <p className="text-body font-semibold text-ink num mt-0.5">
                        {money(resultado.maoDeObraTotal)}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                  <button type="button" onClick={voltarPasso} className="btn btn-secondary">
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>
                  <button type="submit" className="btn btn-primary">
                    <span>Continuar</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* ===============================================================
                PASSO 4 — TAXAS E LUCRO (Seção 4.5)
               =============================================================== */}
            {passo === 4 && (
              <form onSubmit={avancarPasso} className="card p-6 space-y-5">
                <div>
                  <h2 className="text-card font-semibold text-ink">4. Taxas e lucro</h2>
                  <p className="text-aux text-ink2 mt-0.5">
                    Informe as taxas cobradas na venda e quanto quer deixar de reserva para o negócio.
                  </p>
                </div>

                {/* Taxas da venda (%) */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label htmlFor="pc-taxas" className="text-body font-medium text-ink">
                      Taxas da venda (%)
                    </label>
                    <HelpPopover
                      id="taxas"
                      texto={TEXTOS_AJUDA.taxas}
                      abertoId={ajudaAberta}
                      setAbertoId={setAjudaAberta}
                    />
                  </div>
                  <div className="max-w-xs">
                    <input
                      id="pc-taxas"
                      type="number"
                      min="0"
                      max="99"
                      step="0.5"
                      value={form.taxas}
                      onChange={(e) => atualizarCampo('taxas', e.target.value)}
                      className="input num font-semibold"
                    />
                  </div>
                  <p className="text-aux text-ink3">
                    Maquininha, aplicativo, comissão. Se receber no Pix ou dinheiro sem taxa, deixe 0%.
                  </p>
                </div>

                {/* Lucro desejado (%) com controle deslizante */}
                <div className="space-y-2 pt-3 border-t border-line">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label htmlFor="pc-lucro" className="text-body font-medium text-ink">
                        Lucro desejado (%)
                      </label>
                      <HelpPopover
                        id="lucro"
                        texto={TEXTOS_AJUDA.lucro}
                        abertoId={ajudaAberta}
                        setAbertoId={setAjudaAberta}
                      />
                    </div>
                    <span className="text-card font-semibold text-pos num">{form.lucro}%</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-9">
                      <input
                        type="range"
                        min="0"
                        max="70"
                        step="1"
                        value={Math.min(70, Number(form.lucro) || 0)}
                        onChange={(e) => atualizarCampo('lucro', Number(e.target.value))}
                        className="w-full accent-accent cursor-pointer"
                      />
                      <div className="flex justify-between text-[11px] text-ink3 num mt-0.5">
                        <span>0%</span>
                        <span>10%</span>
                        <span>20% (recomendado)</span>
                        <span>35%</span>
                        <span>50%+</span>
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        id="pc-lucro"
                        type="number"
                        min="0"
                        max="99"
                        step="1"
                        value={form.lucro}
                        onChange={(e) => atualizarCampo('lucro', e.target.value)}
                        className="input num font-semibold"
                      />
                    </div>
                  </div>
                  <p className="text-aux text-ink3">
                    A mão de obra paga o seu trabalho. O lucro é a reserva do negócio.
                  </p>
                </div>

                {resultado.erros.taxasLucro && (
                  <p role="alert" className="text-aux text-risk bg-risk-soft p-3 rounded-ctl">
                    {resultado.erros.taxasLucro}
                  </p>
                )}

                <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                  <button type="button" onClick={voltarPasso} className="btn btn-secondary">
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>
                  <button type="submit" className="btn btn-primary">
                    <span>Ver resultado completo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* ===============================================================
                VISÃO DE RESULTADO COMPLETO (Seção 4.6 e 4.6.1)
               =============================================================== */}
            {passo === 5 && (
              <div className="space-y-6">
                {/* Cartão principal de resultado */}
                <div className="card p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <span className="label-caps text-pos">Cálculo concluído</span>
                      <h2 className="text-page font-semibold text-ink mt-0.5">
                        {(form.nome || '').trim() || (form.tipo === 'servico' ? 'Seu serviço' : 'Seu produto')}
                      </h2>
                      <p className="text-aux text-ink3">
                        Valores calculados {labelUnidade}
                        {Number(form.rendimento) > 1 ? ` (lote de ${form.rendimento} unidades)` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPasso(1)}
                      className="btn btn-secondary btn-sm self-start"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Editar números</span>
                    </button>
                  </div>

                  {/* Preço sugerido + Preço de vitrine + Preço mínimo */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Preço sugerido */}
                    <div className="rounded-card bg-pos-soft/75 border border-pos/30 p-4 flex flex-col justify-between gap-2">
                      <span className="label-caps text-pos">Preço sugerido</span>
                      <p className="text-[28px] leading-[34px] font-semibold text-ink num">
                        {money(resultado.precoSugerido)}
                      </p>
                      <span className="text-aux text-ink2">
                        Cobre custos, sua hora e {form.lucro}% de lucro
                      </span>
                    </div>

                    {/* Preço de vitrine (redondo para cobrar do cliente — Seção 5.1 item 2) */}
                    <div className="rounded-card bg-accent-soft/65 border border-accent/30 p-4 flex flex-col justify-between gap-2">
                      <span className="label-caps text-accent">Preço redondo para cobrar do cliente</span>
                      <p className="text-[28px] leading-[34px] font-semibold text-ink num">
                        {money(resultado.precoVitrine)}
                      </p>
                      <span className="text-aux text-ink2">
                        Arredondado para facilitar o troco e a cobrança. O valor exato do cálculo é {money(resultado.precoSugerido)}.
                      </span>
                    </div>

                    {/* Preço mínimo */}
                    <div
                      className={`rounded-card p-4 flex flex-col justify-between gap-2 border transition-all ${
                        destacarMinimo
                          ? 'bg-warn-soft/80 border-warn ring-2 ring-warn/40'
                          : 'bg-sunken/70 border-line'
                      }`}
                    >
                      <span className="label-caps text-ink2">Preço mínimo</span>
                      <p className="text-[24px] leading-[30px] font-semibold text-ink num">
                        {money(resultado.precoMinimo)}
                      </p>
                      <span className="text-aux text-warn font-medium">
                        Abaixo disso você tem prejuízo
                      </span>
                    </div>
                  </div>

                  {/* Lucro por unidade e Ganho por hora */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="rounded-ctl bg-sunken/55 p-3.5 border border-line/60">
                      <p className="text-aux text-ink3">Custo total {labelUnidade}</p>
                      <p className="text-card font-semibold text-ink num mt-0.5">
                        {money(resultado.custoPorUnidade)}
                      </p>
                      <p className="text-aux text-ink3 mt-0.5 num">
                        Material {money(resultado.materialPorUnidade)} + Mão de obra {money(resultado.maoDeObraPorUnidade)}
                      </p>
                    </div>
                    <div className="rounded-ctl bg-sunken/55 p-3.5 border border-line/60">
                      <p className="text-aux text-ink3">Lucro {labelUnidade}</p>
                      <p className="text-card font-semibold text-pos num mt-0.5">
                        {money(resultado.lucroPorUnidade)}{' '}
                        <span className="text-aux font-normal text-ink2">({form.lucro}%)</span>
                      </p>
                      <p className="text-aux text-ink3 mt-0.5">Reserva livre do negócio</p>
                    </div>
                    <div className="rounded-ctl bg-sunken/55 p-3.5 border border-line/60">
                      <p className="text-aux text-ink3">Ganho por hora de trabalho</p>
                      <p className="text-card font-semibold text-ink num mt-0.5">
                        {money(resultado.ganhoPorHoraSugerido)}/h
                      </p>
                      <p className="text-aux text-ink3 mt-0.5">Sua hora + lucro por hora</p>
                    </div>
                  </div>

                  {/* Barra horizontal "De onde vem o preço" (Seção 4.6) */}
                  <div className="space-y-2.5 pt-2 border-t border-line">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-body font-semibold text-ink">De onde vem o preço</p>
                      <span className="text-aux text-ink3 num">Base: {money(resultado.precoSugerido)}</span>
                    </div>

                    <div className="h-4 w-full rounded-full bg-sunken overflow-hidden flex">
                      {resultado.composicao.materialPct > 0 && (
                        <div
                          style={{ width: `${resultado.composicao.materialPct}%` }}
                          className="h-full bg-accent transition-all"
                          title={`Material: ${resultado.composicao.materialPct.toFixed(0)}%`}
                        />
                      )}
                      {resultado.composicao.maoDeObraPct > 0 && (
                        <div
                          style={{ width: `${resultado.composicao.maoDeObraPct}%` }}
                          className="h-full bg-[#6366F1] transition-all"
                          title={`Mão de obra: ${resultado.composicao.maoDeObraPct.toFixed(0)}%`}
                        />
                      )}
                      {resultado.composicao.taxasPct > 0 && (
                        <div
                          style={{ width: `${resultado.composicao.taxasPct}%` }}
                          className="h-full bg-warn transition-all"
                          title={`Taxas: ${resultado.composicao.taxasPct.toFixed(0)}%`}
                        />
                      )}
                      {resultado.composicao.lucroPct > 0 && (
                        <div
                          style={{ width: `${resultado.composicao.lucroPct}%` }}
                          className="h-full bg-pos transition-all"
                          title={`Lucro: ${resultado.composicao.lucroPct.toFixed(0)}%`}
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-aux text-ink2 pt-1 num">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-accent shrink-0" />
                        <span>
                          Material: <strong className="text-ink">{money(resultado.materialPorUnidade)}</strong> ({Math.round(resultado.composicao.materialPct)}%)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#6366F1] shrink-0" />
                        <span>
                          Mão de obra: <strong className="text-ink">{money(resultado.maoDeObraPorUnidade)}</strong> ({Math.round(resultado.composicao.maoDeObraPct)}%)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-warn shrink-0" />
                        <span>
                          Taxas: <strong className="text-ink">{money(resultado.taxasReaisSugerido)}</strong> ({Math.round(resultado.composicao.taxasPct)}%)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-pos shrink-0" />
                        <span>
                          Lucro: <strong className="text-ink">{money(resultado.lucroPorUnidade)}</strong> ({Math.round(resultado.composicao.lucroPct)}%)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Alertas suaves de coerência (Seção 5.1 item 4) */}
                  {resultado.alertasCoerencia.length > 0 && (
                    <div className="space-y-2 pt-2">
                      {resultado.alertasCoerencia.map((al) => (
                        <div
                          key={al.id}
                          className="rounded-ctl bg-warn-soft/80 border border-warn/30 p-3 flex items-start gap-2.5 text-aux text-ink"
                        >
                          <AlertTriangle className="w-4 h-4 text-warn shrink-0 mt-0.5" />
                          <span>{al.texto}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Ações do resultado (Seção 4.6) */}
                  <div className="pt-4 border-t border-line flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleSalvarPreco}
                      className="btn btn-primary"
                    >
                      <BookmarkCheck className="w-4 h-4" />
                      <span>Salvar em &ldquo;Meus preços&rdquo;</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopiarPreco}
                      className="btn btn-secondary"
                    >
                      {copiado ? <Check className="w-4 h-4 text-pos" /> : <Copy className="w-4 h-4" />}
                      <span>Copiar preço ({money(resultado.precoVitrine)})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUsarNoOrcamento()}
                      className="btn btn-secondary"
                    >
                      <FilePlus2 className="w-4 h-4" />
                      <span>Usar no meu orçamento</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPasso(1)}
                      className="btn btn-ghost"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>Editar números</span>
                    </button>
                  </div>
                </div>

                {/* =============================================================
                    BLOCO OPCIONAL 1: TESTE DO PREJUÍZO ("Quanto você cobra hoje?")
                   ============================================================= */}
                <div className="card p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-card font-semibold text-ink">Teste do prejuízo: quanto você cobra hoje?</h3>
                        <HelpPopover
                          id="precoHoje"
                          texto={TEXTOS_AJUDA.precoHoje}
                          abertoId={ajudaAberta}
                          setAbertoId={setAjudaAberta}
                        />
                      </div>
                      <p className="text-aux text-ink2 mt-0.5">
                        Opcional. Digite o valor que você pratica atualmente para ver quanto sobra por {labelUnidadeCurto}.
                      </p>
                    </div>
                    <span className="text-aux text-ink3">Opcional</span>
                  </div>

                  <div className="max-w-xs">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.precoCobradoHoje}
                      onChange={(e) => atualizarCampo('precoCobradoHoje', e.target.value)}
                      placeholder="Ex.: 8,00"
                      className="input num font-semibold"
                    />
                  </div>

                  {avaliacaoHoje && (
                    <div
                      className={`rounded-card border p-4 space-y-3 ${
                        avaliacaoHoje.tone === 'risk'
                          ? 'bg-risk-soft/80 border-risk/30'
                          : avaliacaoHoje.tone === 'warn'
                          ? 'bg-warn-soft/80 border-warn/30'
                          : 'bg-pos-soft/80 border-pos/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusChip tone={avaliacaoHoje.tone}>{avaliacaoHoje.chip}</StatusChip>
                        <span className="text-aux text-ink2 num">
                          Cobrando <strong>{money(Number(String(form.precoCobradoHoje).replace(',', '.')))}</strong>
                        </span>
                      </div>
                      <p className="text-body text-ink">{avaliacaoHoje.frase}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line/60 text-aux num">
                        <div>
                          <span className="text-ink3">
                            {avaliacaoHoje.lucroOuPrejuizo >= 0 ? 'Lucro' : 'Prejuízo'} {labelUnidade}:{' '}
                          </span>
                          <strong
                            className={`font-semibold ${
                              avaliacaoHoje.lucroOuPrejuizo >= 0 ? 'text-pos' : 'text-risk'
                            }`}
                          >
                            {money(avaliacaoHoje.lucroOuPrejuizo)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-ink3">Ganho por hora nesse preço: </span>
                          <strong className="font-semibold text-ink">
                            {money(avaliacaoHoje.ganhoPorHora)}/h
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* =============================================================
                    BLOCO OPCIONAL 2: CONFERIR COM O MERCADO (Seção 4.6.1)
                   ============================================================= */}
                <div className="card p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-card font-semibold text-ink">Confira com o mercado</h3>
                        <HelpPopover
                          id="mercado"
                          texto={TEXTOS_AJUDA.mercado}
                          abertoId={ajudaAberta}
                          setAbertoId={setAjudaAberta}
                        />
                      </div>
                      <p className="text-aux text-ink2 mt-0.5">
                        Coloque de 1 a 3 preços que seus concorrentes cobram pelo mesmo produto ou serviço.
                      </p>
                    </div>
                    <span className="text-aux text-ink3">Opcional</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx}>
                        <label htmlFor={`pc-merc-${idx}`} className="text-aux text-ink3 block mb-1">
                          Concorrente {idx + 1} (R$)
                        </label>
                        <input
                          id={`pc-merc-${idx}`}
                          type="number"
                          min="0"
                          step="0.5"
                          value={(form.precosMercado || [])[idx] || ''}
                          onChange={(e) => {
                            const copia = [...(form.precosMercado || ['', '', ''])];
                            copia[idx] = e.target.value;
                            atualizarCampo('precosMercado', copia);
                          }}
                          placeholder="0,00"
                          className="input num"
                        />
                      </div>
                    ))}
                  </div>

                  {avaliacaoMercado && (
                    <div
                      className={`rounded-card border p-4 space-y-3 ${
                        avaliacaoMercado.tone === 'risk'
                          ? 'bg-risk-soft/85 border-risk/30'
                          : avaliacaoMercado.tone === 'warn'
                          ? 'bg-warn-soft/85 border-warn/30'
                          : avaliacaoMercado.tone === 'pos'
                          ? 'bg-pos-soft/85 border-pos/30'
                          : 'bg-accent-soft/80 border-accent/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-aux num">
                        <span className="text-ink2">
                          Faixa do mercado:{' '}
                          <strong className="text-ink font-semibold">
                            {avaliacaoMercado.menor === avaliacaoMercado.maior
                              ? money(avaliacaoMercado.menor)
                              : `${money(avaliacaoMercado.menor)} a ${money(avaliacaoMercado.maior)}`}
                          </strong>
                        </span>
                        <span className="text-ink2">
                          Seu preço sugerido:{' '}
                          <strong className="text-ink font-semibold">{money(resultado.precoSugerido)}</strong>
                        </span>
                      </div>

                      <p className="text-body font-medium text-ink">{avaliacaoMercado.mensagem}</p>

                      {avaliacaoMercado.avisoCustoAcimaMercado && (
                        <p className="text-aux text-risk font-medium">
                          {avaliacaoMercado.avisoCustoAcimaMercado}
                        </p>
                      )}

                      {avaliacaoMercado.perguntasRevisao?.length > 0 && (
                        <div className="rounded-ctl bg-surface/80 p-3 space-y-1.5 border border-line/70">
                          <p className="text-aux font-semibold text-ink">Vale revisar:</p>
                          <ul className="list-disc list-inside text-aux text-ink2 space-y-1">
                            {avaliacaoMercado.perguntasRevisao.map((q, i) => (
                              <li
                                key={q}
                                className={
                                  i === 0 && avaliacaoMercado.dicaUnidadesPrimeiro
                                    ? 'font-semibold text-ink'
                                    : ''
                                }
                              >
                                {q}
                                {i === 0 && avaliacaoMercado.dicaUnidadesPrimeiro && (
                                  <span className="text-warn ml-1">
                                    (você deixou 1 unidade — se a receita rende mais, ajuste no Passo 2)
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Botões de ação quando o preço fica acima do mercado (Seção 4.6.1) */}
                      {avaliacaoMercado.mostrarAcoesAcima && (
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              atualizarCampo('lucro', 10);
                              toast('Lucro ajustado para 10%.');
                            }}
                            className="btn btn-secondary btn-sm"
                          >
                            Ver com lucro de 10% ({money(avaliacaoMercado.precoComLucro10)})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDestacarMinimo(true);
                              setTimeout(() => setDestacarMinimo(false), 2600);
                            }}
                            className="btn btn-secondary btn-sm"
                          >
                            Ver o preço mínimo ({money(resultado.precoMinimo)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setPasso(form.semMaterial ? 3 : 2)}
                            className="btn btn-secondary btn-sm"
                          >
                            Conferir meus números
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Nota de responsabilidade no fim do resultado (Seção 4.6) */}
                <p className="text-aux text-ink3 text-center px-2">
                  Os valores são uma estimativa baseada nos dados informados por você. O preço final de venda é uma decisão do seu negócio.
                </p>
              </div>
            )}
          </div>

          {/* =================================================================
              COLUNA DIREITA (4 COLUNAS): CARTÃO FIXO "SEU PREÇO ATÉ AGORA"
             ================================================================= */}
          <aside className="hidden lg:block lg:col-span-4 sticky top-24 space-y-4">
            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                <div className="flex items-center gap-2">
                  <div className="icon-tile w-8 h-8">
                    <Calculator className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-body font-semibold text-ink">Seu preço até agora</p>
                    <p className="text-aux text-ink3">Atualiza a cada campo preenchido</p>
                  </div>
                </div>
                <StatusChip tone={resultado.valido ? 'pos' : 'warn'}>
                  {form.tipo === 'servico' ? 'Serviço' : 'Produto'}
                </StatusChip>
              </div>

              <div className="rounded-card bg-sunken/70 p-4 space-y-2 border border-line/70">
                <span className="label-caps text-ink2">Preço sugerido ({labelUnidade})</span>
                <p className="text-[28px] leading-[34px] font-semibold text-ink num">
                  {money(resultado.precoSugerido)}
                </p>
                {resultado.precoVitrine > 0 && resultado.precoVitrine !== resultado.precoSugerido && (
                  <p className="text-aux text-accent font-medium num">
                    Preço redondo para cobrar: <strong>{money(resultado.precoVitrine)}</strong>
                  </p>
                )}
              </div>

              <div className="space-y-2 text-aux num">
                <div className="flex items-center justify-between py-1 border-b border-line/60">
                  <span className="text-ink2">Material {labelUnidade}</span>
                  <span className="font-medium text-ink">
                    {form.semMaterial ? 'R$ 0,00 (pulado)' : money(resultado.materialPorUnidade)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-line/60">
                  <span className="text-ink2">Mão de obra {labelUnidade}</span>
                  <span className="font-medium text-ink">{money(resultado.maoDeObraPorUnidade)}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-line/60">
                  <span className="text-ink2">Preço mínimo (sem prejuízo)</span>
                  <span className="font-semibold text-warn">{money(resultado.precoMinimo)}</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-ink2">Lucro {labelUnidade} ({form.lucro}%)</span>
                  <span className="font-semibold text-pos">{money(resultado.lucroPorUnidade)}</span>
                </div>
              </div>

              {passo < 5 ? (
                <button
                  type="button"
                  onClick={() => setPasso(5)}
                  className="btn btn-secondary w-full"
                >
                  <span>Ir direto ao resultado</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSalvarPreco}
                  className="btn btn-primary w-full"
                >
                  <BookmarkCheck className="w-4 h-4" />
                  <span>Salvar em &ldquo;Meus preços&rdquo;</span>
                </button>
              )}
            </div>
          </aside>

          {/* Barra fixa compacta no celular com o preço sugerido em tempo real (Seção 4.1) */}
          <div
            className="lg:hidden fixed bottom-16 inset-x-0 z-20 glass px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg"
            style={{ borderTop: '1px solid var(--glass-border)' }}
          >
            <div className="min-w-0">
              <p className="text-[11px] text-ink3 truncate">
                Seu preço até agora ({labelUnidade})
              </p>
              <div className="flex items-baseline gap-2 num">
                <span className="text-card font-semibold text-ink">
                  {money(resultado.precoSugerido)}
                </span>
                <span className="text-aux text-warn">
                  Mín. {money(resultado.precoMinimo)}
                </span>
              </div>
            </div>
            {passo < 5 ? (
              <button
                type="button"
                onClick={() => setPasso(5)}
                className="btn btn-primary btn-sm shrink-0"
              >
                Ver resultado
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSalvarPreco}
                className="btn btn-primary btn-sm shrink-0"
              >
                Salvar preço
              </button>
            )}
          </div>
        </motion.div>
      ) : (
        /* ===================================================================
           VISÃO 2: MEUS PREÇOS (Seção 4.7)
           =================================================================== */
        <motion.div variants={rise} className="space-y-5">
          {precosSalvos.length === 0 ? (
            <EmptyState
              icon={Calculator}
              title="Você ainda não salvou nenhum preço"
              description="Calcule o preço dos seus produtos ou serviços em 4 passos rápidos para consultar sempre que precisar passar um orçamento."
              action={
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      limparFormulario();
                      setAbaAtiva('calcular');
                    }}
                    className="btn btn-primary"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Calcular meu primeiro preço</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => carregarExemplo('A')}
                    className="btn btn-secondary"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Ver um exemplo</span>
                  </button>
                </div>
              }
            />
          ) : (
            <>
              {/* Busca por nome + botão calcular outro */}
              <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={buscaSalvos}
                    onChange={(e) => setBuscaSalvos(e.target.value)}
                    placeholder="Buscar produto ou serviço pelo nome..."
                    className="input pl-10"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    limparFormulario();
                    setAbaAtiva('calcular');
                  }}
                  className="btn btn-primary shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Calcular novo preço</span>
                </button>
              </div>

              {precosFiltrados.length === 0 ? (
                <div className="card p-8 text-center text-body text-ink2">
                  Nenhum preço encontrado para &ldquo;{buscaSalvos}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {precosFiltrados.map((item) => {
                    const res = item.resultados || calcularPrecoCerto(item);
                    const precoSug = res.precoSugerido || 0;
                    const precoVit = res.precoVitrine || precoSug;
                    const precoMin = res.precoMinimo || 0;

                    return (
                      <div
                        key={item.id}
                        className="card card-hover p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-card font-semibold text-ink truncate">
                                {item.nome}
                              </h3>
                              <p className="text-aux text-ink3 mt-0.5">
                                Atualizado em {fmtDate(item.atualizadoEm || item.criadoEm)}
                              </p>
                            </div>
                            <StatusChip tone={item.tipo === 'servico' ? 'info' : 'pos'}>
                              {item.tipo === 'servico' ? 'Serviço' : 'Produto'}
                            </StatusChip>
                          </div>

                          <div className="rounded-ctl bg-sunken/65 p-3.5 grid grid-cols-2 gap-3 border border-line/60 num">
                            <div>
                              <p className="text-aux text-ink3">Preço sugerido</p>
                              <p className="text-[20px] font-semibold text-ink mt-0.5">
                                {money(precoSug)}
                              </p>
                              {precoVit !== precoSug && (
                                <p className="text-[11px] text-accent">
                                  Vitrine: {money(precoVit)}
                                </p>
                              )}
                            </div>
                            <div>
                              <p className="text-aux text-ink3">Preço mínimo</p>
                              <p className="text-[18px] font-semibold text-warn mt-0.5">
                                {money(precoMin)}
                              </p>
                              <p className="text-[11px] text-ink3">Lucro {item.lucro ?? 20}%</p>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => editarPrecoSalvo(item)}
                              className="btn btn-secondary btn-sm"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUsarNoOrcamento(item)}
                              title="Criar orçamento com este preço"
                              className="btn btn-secondary btn-sm"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" />
                              <span>Orçamento</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                duplicarPrecoCerto(item.id);
                                toast(`Cópia de "${item.nome}" criada.`);
                              }}
                              aria-label={`Duplicar ${item.nome}`}
                              title="Duplicar"
                              className="p-2 rounded-ctl text-ink3 hover:text-ink hover:bg-sunken/70 transition-colors"
                            >
                              <CopyPlus className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setItemParaExcluir(item)}
                              aria-label={`Excluir ${item.nome}`}
                              title="Excluir"
                              className="p-2 rounded-ctl text-ink3 hover:text-risk hover:bg-risk-soft/60 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </motion.div>
      )}

      {/* Modal de confirmação de exclusão (Seção 4.7) */}
      <Modal
        open={Boolean(itemParaExcluir)}
        onClose={() => setItemParaExcluir(null)}
        title="Excluir preço salvo?"
        subtitle="Esta ação remove o cálculo da sua lista de Meus preços."
      >
        <div className="space-y-4">
          <p className="text-body text-ink2">
            Tem certeza que deseja excluir{' '}
            <strong className="text-ink font-semibold">{itemParaExcluir?.nome}</strong>?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setItemParaExcluir(null)}
              className="btn btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                if (itemParaExcluir) {
                  removerPrecoCerto(itemParaExcluir.id);
                  toast(`"${itemParaExcluir.nome}" foi excluído.`);
                  setItemParaExcluir(null);
                }
              }}
              className="btn btn-primary !bg-risk !text-white"
            >
              Sim, excluir
            </button>
          </div>
        </div>
      </Modal>
    </motion.div>
  );
}
