import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Calculator,
  Plus,
  Minus,
  Trash2,
  HelpCircle,
  Check,
  AlertTriangle,
  Copy,
  BookmarkCheck,
  FilePlus2,
  Edit3,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Search,
  Sparkles,
  Tag,
  Clock,
  Info,
  CopyPlus,
  RotateCcw,
  Eye,
} from "lucide-react";
import { StatusChip, Modal, EmptyState, Banner } from "@/components/ui";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { useStore } from "@/data/store";
import { composicaoDAS } from "@/data/calc";
import { repository } from "@/data/repository";
import { useUI } from "@/components/UIContext";
import { useToast } from "@/components/Toast";
import { SavedPriceDetailsModal } from "./SavedPriceDetailsModal";
import { resolverDetalhamentoPreco } from "@/lib/pdfPrecoCerto";
import {
  PROFISSOES_PRECO_CERTO,
  OPCOES_ESFORCO,
  PRESETS_TEMPO,
  PRESETS_TAXAS,
  UNIDADES_MATERIAL,
  UNIDADES_MATERIAL_LISTA,
  EXEMPLOS_PRECO_CERTO,
  parseNum,
  unidadeUsoPadrao,
  calcularValorItemMaterial,
  calcularPrecoCerto,
  avaliarPrecoCobradoHoje,
  avaliarComparacaoMercado,
} from "./calcPrecoCerto";
import { money, uid } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { dur, ease } from "@/lib/motion";
import { copyText } from "@/lib/download";

/** Textos exatos do botão de ajuda (?) da Seção 6 do adendo. */
const TEXTOS_AJUDA = {
  nome: "Exemplos: Bolo de pote de brigadeiro, Corte masculino, Limpeza residencial, Criação de logotipo.",
  tipo: "Escolha Produto quando você entrega um item físico. Escolha Serviço quando você vende seu tempo e habilidade.",
  profissao:
    "Serve apenas para mostrar lembretes de gastos que costumam ser esquecidos na sua área.",
  materiais:
    "Some tudo que entra na produção: matéria-prima, embalagem, etiqueta, sacola, gás, produtos usados no atendimento.",
  rendimento:
    "Se a receita ou compra de material rende 20 unidades, digite 20. O sistema divide o material e o tempo por 20 automaticamente.",
  tempo:
    "Conte o tempo todo: preparo, execução, acabamento, limpeza, embalagem e atendimento ao cliente.",
  valorHora:
    "É quanto você quer receber por cada hora de trabalho. Esse valor paga o seu salário.",
  esforco:
    "Use quando o trabalho exige mais físico, atenção, risco ou responsabilidade do que o normal.",
  taxas:
    "Descontos cobrados na hora de receber: maquininha de cartão, aplicativo de entrega, plataforma ou comissão.",
  lucro:
    "É o que sobra para a empresa crescer e ter reserva, além do pagamento da sua hora de trabalho.",
  precoHoje:
    "Opcional. Serve para comparar seu preço atual com o preço calculado e ver se há prejuízo.",
  mercado:
    "Opcional. Coloque de 1 a 3 preços cobrados por concorrentes para ver se o seu preço está dentro da realidade.",
};

const PASSOS_WIZARD = [
  { num: 1, titulo: "O que você vende" },
  { num: 2, titulo: "Material" },
  { num: 3, titulo: "Mão de obra" },
  { num: 4, titulo: "Taxas e lucro" },
];

const PC_MODO_TABS = ["calcular", "salvos"];

function criarEstadoInicial() {
  return {
    id: null,
    nome: "",
    tipo: "produto",
    profissao: "",
    semMaterial: false,
    itensMaterial: [{ id: uid("mat"), nome: "", valor: "" }],
    rendimento: 1,
    horas: 1,
    minutos: 0,
    valorHora: 25,
    esforcoOpcao: "normal",
    ajusteEsforco: 0,
    taxas: 0,
    taxaFixa: 0,
    lucro: 20,
    precoCobradoHoje: "",
    precosMercado: ["", "", ""],
  };
}

const LABELS_AJUDA = {
  nome: "Nome do produto ou serviço",
  tipo: "Tipo: Produto ou Serviço",
  profissao: "Profissão",
  materiais: "Custo de materiais",
  rendimento: "Quantidade produzida",
  tempo: "Tempo gasto",
  valorHora: "Valor da hora de trabalho",
  esforco: "Ajuste pelo esforço",
  taxas: "Taxas da venda",
  lucro: "Lucro desejado",
  precoHoje: "Teste do prejuízo",
  mercado: "Comparação com o mercado",
};

/** Botão de ajuda (?) acessível com área de toque 40x40px, contraste AA e nota inline. */
const HelpToggle = memo(function HelpToggle({ id, abertoId, setAbertoId }) {
  const aberto = abertoId === id;
  const nomeCampo = LABELS_AJUDA[id] || id;
  return (
    <button
      type="button"
      onClick={() => setAbertoId(aberto ? null : id)}
      aria-label={`O que significa ${nomeCampo}?`}
      aria-expanded={aberto}
      aria-controls={`help-note-${id}`}
      className="min-w-[40px] min-h-[40px] -m-1.5 inline-flex items-center justify-center rounded-full shrink-0"
    >
      <span
        className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs transition-colors ${
          aberto
            ? "bg-accent text-primary-ink"
            : "bg-sunken text-ink3 hover:text-ink hover:bg-line"
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
    </button>
  );
});

const HelpNote = memo(function HelpNote({
  id,
  texto,
  abertoId,
  prefersReducedMotion,
}) {
  return (
    <AnimatePresence initial={false}>
      {abertoId === id && (
        <motion.div
          id={`help-note-${id}`}
          initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease }}
          className="overflow-hidden"
        >
          <p className="rounded-ctl bg-accent-soft/55 border border-accent/25 px-3 py-2 text-aux text-ink2 leading-relaxed">
            {texto}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

/** Cartão memoizado de preço salvo para evitar re-render de toda a grade ao copiar ou filtrar. */
const SavedPriceCard = memo(function SavedPriceCard({
  item,
  copiado,
  destacado = false,
  prefersReducedMotion,
  onVerDetalhes,
  onEditar,
  onOrcamento,
  onCopiar,
  onDuplicar,
  onExcluir,
}) {
  const det = resolverDetalhamentoPreco(item);
  const precoSug = det.precoSugerido;
  const precoVit = det.precoVitrine;
  const precoMin = det.precoMinimo;
  const ganhoHora = det.ganhoPorHoraVitrine;

  const abrirDetalhesCard = () => onVerDetalhes?.(item);

  return (
    <motion.div
      data-saved-price-id={String(item.id)}
      layout={!prefersReducedMotion}
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={
        prefersReducedMotion ? undefined : { opacity: 0, scale: 0.95, y: -4 }
      }
      transition={{ duration: prefersReducedMotion ? 0 : dur.fast, ease }}
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 220px" }}
      className={`card auth-neu-card card-hover p-5 flex flex-col justify-between gap-4 min-w-0 transition-all duration-300 ${
        destacado ? "border-pos ring-2 ring-pos/45 shadow-lg" : ""
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={abrirDetalhesCard}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            abrirDetalhesCard();
          }
        }}
        aria-label={`Ver detalhes de ${det.nome}`}
        className="space-y-3 cursor-pointer rounded-ctl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-card font-semibold text-ink truncate">
              {det.nome}
            </h3>
            <p className="text-aux text-ink3 mt-0.5 num">
              Atualizado em {fmtDate(det.dataIso)}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {destacado && (
              <span className="inline-flex items-center rounded-full bg-pos text-white px-2 py-0.5 text-[11px] font-semibold leading-none shadow-sm">
                Novo
              </span>
            )}
            <StatusChip
              tone={det.tipo === "servico" ? "info" : "pos"}
              className="shrink-0"
            >
              {det.tipoLabel}
            </StatusChip>
          </div>
        </div>

        <div className="rounded-ctl bg-sunken/50 p-3.5 grid grid-cols-2 gap-3 border border-line/70 num">
          <div>
            <p className="text-aux text-ink3">Preço para cobrar</p>
            <p className="text-[20px] font-semibold text-ink mt-0.5">
              {money(precoVit)}
            </p>
            {precoVit !== precoSug && precoSug > 0 && (
              <p className="text-[11px] text-ink3">Exato: {money(precoSug)}</p>
            )}
          </div>
          <div>
            <p className="text-aux text-ink3">Preço mínimo</p>
            <p className="text-[18px] font-semibold text-warn mt-0.5">
              {precoMin > 0 ? money(precoMin) : "—"}
            </p>
            <p className="text-[11px] text-ink3">
              {det.temDetalhamento
                ? `Lucro ${det.lucroPctInput}%${ganhoHora > 0 ? ` · ${money(ganhoHora)}/h` : ""}`
                : "Resumo salvo"}
            </p>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-line space-y-2">
        {/* Linha 1: 2 botões principais dividindo 50/50 de ponta a ponta */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={abrirDetalhesCard}
            className="btn btn-primary auth-neu-btn btn-sm w-full justify-center min-h-[40px]"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ver detalhes</span>
          </button>
          <button
            type="button"
            onClick={() => onOrcamento(item)}
            title="Criar orçamento com este preço"
            className="btn btn-secondary auth-neu-btn btn-sm w-full justify-center min-h-[40px]"
          >
            <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Orçamento</span>
          </button>
        </div>

        {/* Linha 2: Editar discreto à esquerda e ações de ícone à direita */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => onEditar(item)}
            className="btn btn-ghost btn-sm min-h-[40px] px-2.5 inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onCopiar(precoVit, item.id)}
              aria-label={`Copiar preço de ${item.nome}`}
              title="Copiar preço"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-ctl text-ink3 hover:text-ink hover:bg-sunken/70 transition-colors active:scale-90"
            >
              {copiado ? (
                <Check className="w-4 h-4 text-pos" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onDuplicar(item)}
              aria-label={`Duplicar ${item.nome}`}
              title="Duplicar"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-ctl text-ink3 hover:text-ink hover:bg-sunken/70 transition-colors active:scale-90"
            >
              <CopyPlus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onExcluir(item)}
              aria-label={`Excluir ${item.nome}`}
              title="Excluir"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-ctl text-ink3 hover:text-risk hover:bg-risk-soft/60 transition-colors active:scale-90"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
});

/** Formata minutos em texto amigável (ex: "12 min" ou "1h 30min"). */
function formatarMinutos(min) {
  if (!Number.isFinite(min) || min <= 0) return "0 min";
  if (min < 1) return `${min.toFixed(1).replace(".", ",")} min`;
  const totalMin = Math.round(min);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export function PrecoCertoPage() {
  const {
    data,
    derived,
    salvarPrecoCerto,
    duplicarPrecoCerto,
    removerPrecoCerto,
    limparDadosExemplo,
  } = useStore();
  const { setServicoModal } = useUI();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefersReducedMotion = useReducedMotion();

  const abaUrl = searchParams.get("aba");
  const novoUrl = searchParams.get("novo");
  const rascunhoInicialRef = useRef(
    novoUrl === "1" ? null : repository.getPrecoCertoRascunho(),
  );
  const [abaAtiva, setAbaAtiva] = useState(
    abaUrl === "salvos" ? "salvos" : "calcular",
  );
  const [passo, setPasso] = useState(() => {
    const p = rascunhoInicialRef.current?.passo;
    return p >= 1 && p <= 5 ? p : 1;
  }); // 1..4 ou 5 (resultado completo)
  const [direcaoPasso, setDirecaoPasso] = useState(1);
  const [ajudaAberta, setAjudaAberta] = useState(null);
  const [exemplosAberto, setExemplosAberto] = useState(false);
  const [copiadoId, setCopiadoId] = useState(null);
  const [avisoDemoSalvo, setAvisoDemoSalvo] = useState(false);
  const [destacarMinimo, setDestacarMinimo] = useState(false);
  const [compDestaque, setCompDestaque] = useState(null);
  const [usuarioInteragiu, setUsuarioInteragiu] = useState(() =>
    Boolean(rascunhoInicialRef.current?.form),
  );
  const [esforcoAvancadoAberto, setEsforcoAvancadoAberto] = useState(false);
  const [mercadoAberto, setMercadoAberto] = useState(false);
  const [ultimoRascunhoLimpo, setUltimoRascunhoLimpo] = useState(null);

  const copiadoTimerRef = useRef(null);
  const destacarTimerRef = useRef(null);
  const recemSalvoTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copiadoTimerRef.current) clearTimeout(copiadoTimerRef.current);
      if (destacarTimerRef.current) clearTimeout(destacarTimerRef.current);
      if (recemSalvoTimerRef.current) clearTimeout(recemSalvoTimerRef.current);
    };
  }, []);

  // Auxiliar "Calcular quanto vale minha hora" (rotina semanal intuitiva + custos fixos + DAS)
  const [calcHoraAberto, setCalcHoraAberto] = useState(false);
  const [metaMensalHora, setMetaMensalHora] = useState("3200");
  const [custosFixosMes, setCustosFixosMes] = useState("0");
  const [diasSemanaHora, setDiasSemanaHora] = useState(5);
  const [horasDiaHora, setHorasDiaHora] = useState(6);
  const [horasMesCustom, setHorasMesCustom] = useState("");

  // Aba "Meus preços": busca, filtro por tipo, destaque pós-salvamento e modais
  const [buscaSalvos, setBuscaSalvos] = useState("");
  const [filtroTipoSalvos, setFiltroTipoSalvos] = useState("todos"); // todos | produto | servico
  const [itemParaExcluir, setItemParaExcluir] = useState(null);
  const [itemDetalhes, setItemDetalhes] = useState(null);
  const [recemSalvoId, setRecemSalvoId] = useState(null);

  const matInputRefs = useRef({});

  // Restaura rascunho salvo no dispositivo (se houver) para evitar perda no reload mobile
  const [form, setForm] = useState(() => {
    const salvo = rascunhoInicialRef.current?.form;
    if (salvo && typeof salvo === "object") {
      return {
        ...criarEstadoInicial(),
        ...salvo,
        itensMaterial:
          Array.isArray(salvo.itensMaterial) && salvo.itensMaterial.length > 0
            ? salvo.itensMaterial
            : [{ id: uid("mat"), nome: "", valor: "" }],
        precosMercado:
          Array.isArray(salvo.precosMercado) && salvo.precosMercado.length === 3
            ? salvo.precosMercado
            : ["", "", ""],
      };
    }
    return criarEstadoInicial();
  });

  // Marca o selo "Novo" como visto
  useEffect(() => {
    repository.setPrecoCertoNovoVisto(true);
  }, []);

  // Sincroniza parâmetros da URL (?aba=salvos ou ?aba=calcular&novo=1)
  useEffect(() => {
    const abaParam = searchParams.get("aba");
    const novoParam = searchParams.get("novo");
    if (abaParam === "salvos") {
      setAbaAtiva("salvos");
    } else if (abaParam === "calcular") {
      setAbaAtiva("calcular");
      if (novoParam === "1") {
        const limpo = criarEstadoInicial();
        setForm(limpo);
        repository.setPrecoCertoRascunho(null);
        setUsuarioInteragiu(false);
        setEsforcoAvancadoAberto(false);
        setMercadoAberto(false);
        setDirecaoPasso(-1);
        setPasso(1);
        setSearchParams({ aba: "calcular" }, { replace: true });
      }
    }
  }, [searchParams, setSearchParams]);

  const atualizarCampo = useCallback((campo, valor) => {
    setUsuarioInteragiu(true);
    setForm((prev) => ({ ...prev, [campo]: valor }));
  }, []);

  const irParaPassoComDirecao = useCallback(
    (destino) => {
      setAjudaAberta(null);
      setDirecaoPasso(destino >= passo ? 1 : -1);
      setPasso(destino);
    },
    [passo],
  );

  // Cálculo em tempo real
  const resultado = useMemo(() => calcularPrecoCerto(form), [form]);

  // Teste do prejuízo (calculado apenas na visão de resultado)
  const avaliacaoHoje = useMemo(() => {
    if (abaAtiva !== "calcular" || passo !== 5) return null;
    const val = parseNum(form.precoCobradoHoje, 0);
    if (!val || val <= 0) return null;
    return avaliarPrecoCobradoHoje(val, resultado, {
      taxas: form.taxas,
      taxaFixa: form.taxaFixa,
      lucro: form.lucro,
    });
  }, [
    abaAtiva,
    passo,
    form.precoCobradoHoje,
    form.taxas,
    form.taxaFixa,
    form.lucro,
    resultado,
  ]);

  // Comparação com o mercado (calculada apenas na visão de resultado)
  const avaliacaoMercado = useMemo(() => {
    if (abaAtiva !== "calcular" || passo !== 5) return null;
    const nums = (form.precosMercado || []).map((p) => parseNum(p, 0));
    return avaliarComparacaoMercado(nums, resultado, {
      tipo: form.tipo,
      semMaterial: form.semMaterial,
      itensMaterial: form.itensMaterial,
      rendimento: form.rendimento,
      horas: form.horas,
      minutos: form.minutos,
      valorHora: form.valorHora,
      ajusteEsforco: form.ajusteEsforco,
      taxas: form.taxas,
      taxaFixa: form.taxaFixa,
      lucro: form.lucro,
    });
  }, [
    abaAtiva,
    passo,
    form.precosMercado,
    form.tipo,
    form.semMaterial,
    form.itensMaterial,
    form.rendimento,
    form.horas,
    form.minutos,
    form.valorHora,
    form.ajusteEsforco,
    form.taxas,
    form.taxaFixa,
    form.lucro,
    resultado,
  ]);

  const profissaoInfo = useMemo(
    () => PROFISSOES_PRECO_CERTO.find((p) => p.id === form.profissao) || null,
    [form.profissao],
  );

  const materiaisSugeridos = useMemo(
    () =>
      profissaoInfo?.materiaisSugeridos || [
        "Embalagem",
        "Deslocamento",
        "Gás / energia",
        "Perdas na produção",
      ],
    [profissaoInfo],
  );

  const dasValor = useMemo(
    () =>
      composicaoDAS(
        data?.company?.atividade,
        data?.company?.atividadesSecundarias,
      ).total,
    [data?.company?.atividade, data?.company?.atividadesSecundarias],
  );

  // Auxiliar "Calcular quanto vale minha hora"
  const horasMesEstimadas = useMemo(() => {
    const custom = parseNum(horasMesCustom, 0);
    if (horasMesCustom !== "" && custom > 0) return custom;
    return Math.max(1, Math.round(diasSemanaHora * 4.3 * horasDiaHora));
  }, [diasSemanaHora, horasDiaHora, horasMesCustom]);

  const auxHoraResumo = useMemo(() => {
    const meta = Math.max(0, parseNum(metaMensalHora, 0));
    const fixos = Math.max(0, parseNum(custosFixosMes, 0));
    const h = horasMesEstimadas;
    if (h <= 0 || (meta <= 0 && fixos <= 0)) {
      return { salarioHora: 0, fixosHora: 0, totalHora: 0, horasMes: h };
    }
    const salarioHora = meta / h;
    const fixosHora = fixos / h;
    const totalHora = Math.ceil(((meta + fixos) / h) * 100) / 100;
    return { salarioHora, fixosHora, totalHora, horasMes: h };
  }, [metaMensalHora, custosFixosMes, horasMesEstimadas]);

  const labelUnidade = form.tipo === "servico" ? "por serviço" : "por unidade";
  const labelUnidadeCurto = form.tipo === "servico" ? "serviço" : "unidade";

  const handleTabKeyDown = useCallback(
    (e, items, currentId, onSelect, idPrefix) => {
      const idx = items.indexOf(currentId);
      if (idx === -1) return;
      let nextIdx = null;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % items.length;
      else if (e.key === "ArrowLeft")
        nextIdx = (idx - 1 + items.length) % items.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = items.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        const targetId = items[nextIdx];
        onSelect(targetId);
        document.getElementById(`${idPrefix}-${targetId}`)?.focus();
      }
    },
    [],
  );

  const trocarAbaModo = useCallback(
    (novaAba) => {
      setAbaAtiva(novaAba);
      setSearchParams({ aba: novaAba }, { replace: true });
    },
    [setSearchParams],
  );

  // Rola suavemente até o card recém-salvo ao entrar na aba "Meus preços"
  useEffect(() => {
    if (abaAtiva !== "salvos" || !recemSalvoId) return undefined;
    const timer = window.setTimeout(() => {
      const safeSelectorId =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(recemSalvoId)
          : recemSalvoId;
      const el = document.querySelector(`[data-saved-price-id="${safeSelectorId}"]`);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "center",
        });
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [abaAtiva, recemSalvoId, prefersReducedMotion]);

  // Navegação entre os 4 passos + resultado (Passo 5) com foco no campo inválido
  const avancarPasso = useCallback(
    (e) => {
      if (e) e.preventDefault();
      if (passo === 1) {
        irParaPassoComDirecao(form.semMaterial ? 3 : 2);
      } else if (passo === 2) {
        if (resultado.erros.rendimento) {
          toast(resultado.erros.rendimento);
          document.getElementById("pc-rendimento")?.focus();
          return;
        }
        irParaPassoComDirecao(3);
      } else if (passo === 3) {
        if (resultado.erros.tempo) {
          toast(resultado.erros.tempo);
          document.getElementById("pc-horas")?.focus();
          return;
        }
        if (resultado.erros.valorHora) {
          toast(resultado.erros.valorHora);
          document.getElementById("pc-valor-hora")?.focus();
          return;
        }
        irParaPassoComDirecao(4);
      } else if (passo === 4) {
        if (resultado.erros.taxasLucro) {
          toast(resultado.erros.taxasLucro);
          document.getElementById("pc-taxas")?.focus();
          return;
        }
        irParaPassoComDirecao(5);
      }
    },
    [passo, form.semMaterial, resultado.erros, irParaPassoComDirecao, toast],
  );

  const voltarPasso = useCallback(() => {
    if (passo === 5) irParaPassoComDirecao(4);
    else if (passo === 4) irParaPassoComDirecao(3);
    else if (passo === 3) irParaPassoComDirecao(form.semMaterial ? 1 : 2);
    else if (passo === 2) irParaPassoComDirecao(1);
  }, [passo, form.semMaterial, irParaPassoComDirecao]);

  const irParaPasso = useCallback(
    (num) => {
      if (num === 2 && form.semMaterial) {
        atualizarCampo("semMaterial", false);
        irParaPassoComDirecao(2);
        return;
      }
      if (num === 5) {
        if (resultado.erros.rendimento) {
          toast(resultado.erros.rendimento);
          irParaPassoComDirecao(2);
          return;
        }
        if (resultado.erros.tempo || resultado.erros.valorHora) {
          toast(resultado.erros.tempo || resultado.erros.valorHora);
          irParaPassoComDirecao(3);
          return;
        }
        if (resultado.erros.taxasLucro) {
          toast(resultado.erros.taxasLucro);
          return;
        }
      }
      irParaPassoComDirecao(num);
    },
    [
      form.semMaterial,
      atualizarCampo,
      irParaPassoComDirecao,
      resultado.erros.rendimento,
      resultado.erros.tempo,
      resultado.erros.valorHora,
      resultado.erros.taxasLucro,
      toast,
    ],
  );

  // Gerenciamento de itens de material (Passo 2)
  const adicionarItemMaterial = useCallback(
    (nomeInicial = "", focarValor = false) => {
      setUsuarioInteragiu(true);
      const novoId = uid("mat");
      let targetId = novoId;
      setForm((prev) => {
        const lista = prev.itensMaterial || [];
        if (nomeInicial) {
          const vazioIdx = lista.findIndex(
            (i) =>
              !(i.nome || "").trim() &&
              (i.valor === "" || i.valor === undefined || i.valor === null),
          );
          if (vazioIdx !== -1) {
            targetId = lista[vazioIdx].id;
            return {
              ...prev,
              itensMaterial: lista.map((item, idx) =>
                idx === vazioIdx ? { ...item, nome: nomeInicial } : item,
              ),
            };
          }
        }
        return {
          ...prev,
          itensMaterial: [
            ...lista,
            { id: novoId, nome: nomeInicial, valor: "" },
          ],
        };
      });
      if (focarValor) {
        setTimeout(() => matInputRefs.current[targetId]?.focus(), 60);
      }
    },
    [],
  );

  const atualizarItemMaterial = useCallback((id, campo, valor) => {
    setUsuarioInteragiu(true);
    setForm((prev) => ({
      ...prev,
      itensMaterial: (prev.itensMaterial || []).map((item) =>
        item.id === id ? { ...item, [campo]: valor } : item,
      ),
    }));
  }, []);

  const removerItemMaterial = useCallback((id) => {
    setForm((prev) => {
      const filtrados = (prev.itensMaterial || []).filter((i) => i.id !== id);
      return {
        ...prev,
        itensMaterial:
          filtrados.length > 0
            ? filtrados
            : [{ id: uid("mat"), nome: "", valor: "" }],
      };
    });
  }, []);

  // Ações do resultado
  const handleSalvarPreco = useCallback(async () => {
    if (!resultado.valido || resultado.precoSugerido <= 0) {
      toast("Confira os campos em destaque antes de salvar.");
      return;
    }
    const nomeFinal =
      (form.nome || "").trim() ||
      (form.tipo === "servico" ? "Serviço sem nome" : "Produto sem nome");
    const primeiraVezComExemplo =
      Boolean(derived?.temDadosExemplo) && !data?.preferencias?.jaSalvouPrecoCerto;

    try {
      const salvo = await salvarPrecoCerto({
        ...form,
        nome: nomeFinal,
      });

      setForm((prev) => ({ ...prev, id: salvo?.id || prev.id, nome: nomeFinal }));
      if (primeiraVezComExemplo) setAvisoDemoSalvo(true);
      setBuscaSalvos("");
      setFiltroTipoSalvos((prev) =>
        prev !== "todos" && prev !== form.tipo ? "todos" : prev,
      );
      if (salvo?.id) {
        const idSalvoStr = String(salvo.id);
        setRecemSalvoId(idSalvoStr);
        if (recemSalvoTimerRef.current) clearTimeout(recemSalvoTimerRef.current);
        recemSalvoTimerRef.current = setTimeout(() => {
          setRecemSalvoId((atual) => (atual === idSalvoStr ? null : atual));
        }, 5500);
      }
      trocarAbaModo("salvos");
      toast(`"${nomeFinal}" salvo em Meus preços.`);
    } catch (err) {
      toast(err?.message || "Não foi possível salvar o preço agora.", "warn");
    }
  }, [
    resultado.valido,
    resultado.precoSugerido,
    form,
    derived?.temDadosExemplo,
    data?.preferencias?.jaSalvouPrecoCerto,
    salvarPrecoCerto,
    trocarAbaModo,
    toast,
  ]);

  const handleCopiarValor = useCallback(
    async (valorNum, keyId = "resultado") => {
      if (!valorNum || valorNum <= 0) return;
      const texto = money(valorNum);
      await copyText(texto);
      setCopiadoId(keyId);
      toast(`Preço ${texto} copiado!`);
      if (copiadoTimerRef.current) clearTimeout(copiadoTimerRef.current);
      copiadoTimerRef.current = setTimeout(
        () => setCopiadoId((prev) => (prev === keyId ? null : prev)),
        1800,
      );
    },
    [toast],
  );

  const handleUsarNoOrcamento = useCallback(
    (dadosItem = null) => {
      const nomeItem = dadosItem
        ? dadosItem.nome
        : (form.nome || "").trim() ||
          (form.tipo === "servico" ? "Novo serviço" : "Novo produto");
      const valorItem = dadosItem
        ? dadosItem.resultados?.precoVitrine ||
          dadosItem.resultados?.precoSugerido ||
          0
        : resultado.precoVitrine || resultado.precoSugerido;

      setServicoModal({
        titulo: nomeItem,
        valor: valorItem,
        situacao: "orcamento",
      });
    },
    [
      form.nome,
      form.tipo,
      resultado.precoVitrine,
      resultado.precoSugerido,
      setServicoModal,
    ],
  );

  const exemplosLista = useMemo(() => Object.entries(EXEMPLOS_PRECO_CERTO), []);

  const carregarExemplo = useCallback(
    (chave = "A") => {
      const ex = EXEMPLOS_PRECO_CERTO[chave] || Object.values(EXEMPLOS_PRECO_CERTO)[0];
      if (!ex) return;
      const novoEstado = {
        ...criarEstadoInicial(),
        ...ex,
        id: null,
        itensMaterial: (ex.itensMaterial || []).map((m) => ({
          ...m,
          id: uid("mat"),
        })),
        precosMercado: [...(ex.precosMercado || ["", "", ""])],
      };
      setForm(novoEstado);
      setUsuarioInteragiu(true);
      setExemplosAberto(false);
      setAbaAtiva("calcular");
      setDirecaoPasso(1);
      setPasso(5);
      toast(`Exemplo "${ex.nome}" carregado.`);
    },
    [toast],
  );

  const editarPrecoSalvo = useCallback((item) => {
    setForm({
      ...criarEstadoInicial(),
      ...item,
      itensMaterial:
        item.itensMaterial && item.itensMaterial.length > 0
          ? item.itensMaterial.map((m) => ({ ...m, id: m.id || uid("mat") }))
          : [{ id: uid("mat"), nome: "", valor: "" }],
      precosMercado: item.precosMercado || ["", "", ""],
    });
    setUsuarioInteragiu(true);
    setAbaAtiva("calcular");
    setDirecaoPasso(1);
    setPasso(5);
  }, []);

  const limparFormulario = useCallback(() => {
    const tinhaDados =
      Boolean((form.nome || "").trim()) ||
      (form.itensMaterial || []).some(
        (m) => (m.nome || "").trim() || m.valor || m.precoPacote,
      ) ||
      passo > 1;
    if (tinhaDados) {
      setUltimoRascunhoLimpo({ form, passo });
    }
    const novo = criarEstadoInicial();
    setForm(novo);
    repository.setPrecoCertoRascunho(null);
    setDirecaoPasso(-1);
    setPasso(1);
    setAjudaAberta(null);
    setAvisoDemoSalvo(false);
    setUsuarioInteragiu(false);
    setEsforcoAvancadoAberto(false);
    setMercadoAberto(false);
  }, [form, passo]);

  const desfazerLimpeza = useCallback(() => {
    if (!ultimoRascunhoLimpo) return;
    setForm(ultimoRascunhoLimpo.form);
    setPasso(ultimoRascunhoLimpo.passo || 1);
    setUsuarioInteragiu(true);
    setUltimoRascunhoLimpo(null);
    toast("Cálculo anterior restaurado.");
  }, [ultimoRascunhoLimpo, toast]);

  const handleDuplicarSalvo = useCallback(
    async (item) => {
      try {
        await duplicarPrecoCerto(item.id);
        toast(`Cópia de "${item.nome}" criada.`);
      } catch (err) {
        toast(err?.message || "Não foi possível duplicar o preço.", "warn");
      }
    },
    [duplicarPrecoCerto, toast],
  );

  // Lista filtrada de "Meus preços"
  const precosSalvos = data?.precosSalvos || [];
  const precosFiltrados = useMemo(() => {
    const q = buscaSalvos.trim().toLowerCase();
    return precosSalvos.filter((p) => {
      if (
        filtroTipoSalvos !== "todos" &&
        (p.tipo || "produto") !== filtroTipoSalvos
      ) {
        return false;
      }
      if (!q) return true;
      return (p.nome || "").toLowerCase().includes(q);
    });
  }, [precosSalvos, buscaSalvos, filtroTipoSalvos]);

  // Barra de progresso do wizard (fração real dos passos ativos: 25%, 50%, 75%, 100%)
  const progressoPct = useMemo(() => {
    if (passo === 5) return 100;
    const ativos = PASSOS_WIZARD.filter(
      (p) => !(p.num === 2 && form.semMaterial),
    );
    const idx = ativos.findIndex((p) => p.num === passo);
    if (idx === -1) return 25;
    return Math.round(((idx + 1) / ativos.length) * 100);
  }, [passo, form.semMaterial]);

  // Barra visual de posicionamento no mercado
  const mercadoBar = useMemo(() => {
    if (!avaliacaoMercado || resultado.precoSugerido <= 0) return null;
    const min = Math.min(avaliacaoMercado.menor, resultado.precoSugerido) * 0.9;
    const max = Math.max(avaliacaoMercado.maior, resultado.precoSugerido) * 1.1;
    const span = Math.max(1, max - min);
    const toPct = (v) => Math.max(0, Math.min(100, ((v - min) / span) * 100));
    const ini = toPct(avaliacaoMercado.menor);
    const fim = toPct(avaliacaoMercado.maior);
    return {
      ini,
      largura: Math.max(4, fim - ini),
      mediaPct: toPct(avaliacaoMercado.media),
      seuPct: toPct(resultado.precoSugerido),
    };
  }, [avaliacaoMercado, resultado.precoSugerido]);

  const lucroNum =
    form.lucro === undefined || form.lucro === null
      ? 20
      : Math.max(0, parseNum(form.lucro, 0));

  const horasNum = Math.max(0, parseNum(form.horas, 0));
  const minutosNum = Math.max(0, parseNum(form.minutos, 0));
  const taxasNum = Math.max(0, parseNum(form.taxas, 0));

  const temDadosReais = useMemo(() => {
    if (
      usuarioInteragiu ||
      passo > 1 ||
      Boolean(form.id) ||
      Boolean((form.nome || "").trim()) ||
      Boolean(form.profissao) ||
      Boolean(form.semMaterial) ||
      form.tipo !== "produto"
    ) {
      return true;
    }
    const temMaterialPreenchido = (form.itensMaterial || []).some(
      (m) =>
        Boolean((m.nome || "").trim()) ||
        parseNum(m.valor, 0) > 0 ||
        parseNum(m.precoPacote, 0) > 0 ||
        parseNum(m.qtdUsada, 0) > 0,
    );
    if (temMaterialPreenchido) return true;
    return (
      parseNum(form.rendimento, 1) !== 1 ||
      parseNum(form.horas, 1) !== 1 ||
      parseNum(form.minutos, 0) !== 0 ||
      parseNum(form.valorHora, 25) !== 25 ||
      parseNum(form.ajusteEsforco, 0) !== 0 ||
      parseNum(form.taxas, 0) !== 0 ||
      parseNum(form.taxaFixa, 0) !== 0 ||
      parseNum(form.lucro, 20) !== 20
    );
  }, [usuarioInteragiu, passo, form]);

  // Custos/tempo confirmados (evita exibir preço fantasma R$ 31,50 ao digitar apenas o nome no Passo 1)
  const temCalculoConfirmado = useMemo(() => {
    if (passo >= 3 || Boolean(form.id)) return true;
    const temMaterialPreenchido = (form.itensMaterial || []).some(
      (m) =>
        Boolean((m.nome || "").trim()) ||
        parseNum(m.valor, 0) > 0 ||
        parseNum(m.precoPacote, 0) > 0 ||
        parseNum(m.qtdUsada, 0) > 0,
    );
    if (temMaterialPreenchido) return true;
    return (
      parseNum(form.rendimento, 1) !== 1 ||
      parseNum(form.horas, 1) !== 1 ||
      parseNum(form.minutos, 0) !== 0 ||
      parseNum(form.valorHora, 25) !== 25 ||
      parseNum(form.ajusteEsforco, 0) !== 0 ||
      parseNum(form.taxas, 0) !== 0 ||
      parseNum(form.taxaFixa, 0) !== 0 ||
      parseNum(form.lucro, 20) !== 20
    );
  }, [passo, form]);

  // Persiste o rascunho localmente com debounce para não perder dados em reload mobile
  const tourPreviewActiveRef = useRef(false);
  const tourSnapshotRef = useRef(null);
  const latestTourStateRef = useRef(null);
  latestTourStateRef.current = {
    form,
    passo,
    abaAtiva,
    usuarioInteragiu,
    temDadosReais,
  };

  useEffect(() => {
    const onTourControl = (event) => {
      const detail = event?.detail;
      if (!detail || detail.target !== "preco-certo") return;

      if (detail.action === "set-step") {
        const current = latestTourStateRef.current;
        if (!tourSnapshotRef.current && current) {
          tourSnapshotRef.current = {
            form: current.form,
            passo: current.passo,
            abaAtiva: current.abaAtiva,
            usuarioInteragiu: current.usuarioInteragiu,
          };
        }

        if (detail.aba === "calcular" || detail.aba === "salvos") {
          setAbaAtiva(detail.aba);
        }

        if (typeof detail.passo === "number" && detail.passo >= 1 && detail.passo <= 5) {
          setDirecaoPasso(detail.passo >= (current?.passo || 1) ? 1 : -1);
          setPasso(detail.passo);
        }

        if (detail.previewExample && current && !current.temDadosReais) {
          const ex = EXEMPLOS_PRECO_CERTO.A || Object.values(EXEMPLOS_PRECO_CERTO)[0];
          if (!ex) return;
          tourPreviewActiveRef.current = true;
          setForm({
            ...criarEstadoInicial(),
            ...ex,
            id: null,
            itensMaterial: (ex.itensMaterial || []).map((m) => ({
              ...m,
              id: uid("mat"),
            })),
            precosMercado: [...(ex.precosMercado || ["", "", ""])],
          });
        } else if (!detail.previewExample && tourPreviewActiveRef.current && tourSnapshotRef.current) {
          tourPreviewActiveRef.current = false;
          setForm(tourSnapshotRef.current.form);
          setUsuarioInteragiu(tourSnapshotRef.current.usuarioInteragiu);
        }
      } else if (detail.action === "restore") {
        tourPreviewActiveRef.current = false;
        const snap = tourSnapshotRef.current;
        if (snap) {
          setForm(snap.form);
          setPasso(snap.passo);
          setAbaAtiva(snap.abaAtiva);
          setUsuarioInteragiu(snap.usuarioInteragiu);
          tourSnapshotRef.current = null;
        }
      }
    };

    window.addEventListener("norteia:tour-control", onTourControl);
    return () => {
      tourPreviewActiveRef.current = false;
      window.removeEventListener("norteia:tour-control", onTourControl);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (tourPreviewActiveRef.current) return undefined;
    if (!temDadosReais && passo === 1) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      repository.setPrecoCertoRascunho({ form, passo });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [form, passo, temDadosReais]);

  // Remove "Taxa atual" duplicada quando for 0% (igual a Pix) ou 4,5% (igual a Cartão) sem taxa fixa
  const cenariosPagamentoExibidos = useMemo(() => {
    const lista = resultado.cenariosPagamento || [];
    return lista.filter((cen) => {
      if (cen.id !== "atual") return true;
      const fixa = cen.taxaFixa ?? 0;
      const taxa = cen.taxa ?? 0;
      if (fixa > 0) return true;
      return Math.abs(taxa - 0) >= 0.01 && Math.abs(taxa - 4.5) >= 0.01;
    });
  }, [resultado.cenariosPagamento]);

  return (
    <div className="space-y-6 pb-4 lg:pb-6">
      {/* =====================================================================
          CABEÇALHO + SELETOR SEGMENTADO (Calcular | Meus preços)
         ===================================================================== */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 min-w-0">
        <div className="min-w-0">
          <h1 className="text-page font-semibold text-ink">Preço Certo</h1>
          <p className="text-body text-ink2 mt-0.5">
            Descubra quanto cobrar sem ter prejuízo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end">
          <div
            className="grid grid-cols-2 p-1 rounded-ctl page-neu-inset flex-1 sm:flex-none"
            role="tablist"
            aria-label="Modo do Preço Certo"
          >
            <button
              id="tab-pc-calcular"
              type="button"
              role="tab"
              aria-selected={abaAtiva === "calcular"}
              aria-controls="painel-pc"
              tabIndex={abaAtiva === "calcular" ? 0 : -1}
              onClick={() => trocarAbaModo("calcular")}
              onKeyDown={(e) =>
                handleTabKeyDown(
                  e,
                  PC_MODO_TABS,
                  abaAtiva,
                  trocarAbaModo,
                  "tab-pc",
                )
              }
              className={`relative min-h-[36px] px-3 sm:px-4 py-1.5 rounded-ctl text-body font-medium whitespace-nowrap transition-colors duration-150 ${
                abaAtiva === "calcular"
                  ? "text-ink font-semibold"
                  : "text-ink2 hover:text-ink"
              }`}
            >
              {abaAtiva === "calcular" && (
                <motion.span
                  layoutId="preco-certo-tab-pill"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 32 }
                  }
                  className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">Calcular</span>
            </button>

            <button
              id="tab-pc-salvos"
              type="button"
              role="tab"
              data-tour="preco-aba-salvos"
              aria-selected={abaAtiva === "salvos"}
              aria-controls="painel-pc"
              tabIndex={abaAtiva === "salvos" ? 0 : -1}
              onClick={() => trocarAbaModo("salvos")}
              onKeyDown={(e) =>
                handleTabKeyDown(
                  e,
                  PC_MODO_TABS,
                  abaAtiva,
                  trocarAbaModo,
                  "tab-pc",
                )
              }
              className={`relative min-h-[36px] px-3 sm:px-4 py-1.5 rounded-ctl text-body font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors duration-150 ${
                abaAtiva === "salvos"
                  ? "text-ink font-semibold"
                  : "text-ink2 hover:text-ink"
              }`}
            >
              {abaAtiva === "salvos" && (
                <motion.span
                  layoutId="preco-certo-tab-pill"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 32 }
                  }
                  className="absolute inset-0 rounded-ctl bg-surface border border-line/80 shadow-sm"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">Meus preços</span>
              {precosSalvos.length > 0 && (
                <span className="relative z-10 num text-[11px] font-semibold px-1.5 py-0.2 rounded-full bg-accent-soft text-accent">
                  {precosSalvos.length}
                </span>
              )}
            </button>
          </div>

          {abaAtiva === "calcular" && (
            <button
              type="button"
              onClick={limparFormulario}
              title="Começar um novo cálculo em branco"
              className="btn btn-secondary auth-neu-btn btn-sm group shrink-0"
            >
              <RotateCcw
                className="w-3.5 h-3.5 transition-transform duration-200 ease-out group-hover:-rotate-90"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Novo cálculo</span>
            </button>
          )}
        </div>
      </header>

      {/* Aviso orientativo: ferramenta dá um norte, decisão final é do MEI */}
      <div className="rounded-ctl bg-sunken/55 border border-line/80 px-3.5 py-2.5 flex items-start gap-2.5 text-aux text-ink2">
        <Info
          className="w-4 h-4 text-accent shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <p className="leading-snug">
          <strong className="text-ink font-medium">Orientação de preço:</strong>{" "}
          esta ferramenta serve para dar um norte do seu preço com base nos
          custos informados. O valor final cobrado é sempre uma decisão sua
          (MEI).
        </p>
      </div>

      {/* Opção de desfazer limpeza após clicar em "Novo cálculo" */}
      {ultimoRascunhoLimpo && (
        <div className="rounded-ctl bg-accent-soft/55 border border-accent/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-aux text-ink">
          <span>Formulário limpo para um novo cálculo.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={desfazerLimpeza}
              className="btn btn-secondary auth-neu-btn btn-sm"
            >
              Desfazer
            </button>
            <button
              type="button"
              onClick={() => setUltimoRascunhoLimpo(null)}
              className="text-ink3 hover:text-ink px-2 min-h-[32px]"
            >
              Dispensar
            </button>
          </div>
        </div>
      )}

      {/* Aviso quando ainda há dados de exemplo na conta */}
      {avisoDemoSalvo && derived?.temDadosExemplo && (
        <Banner
          tone="info"
          title="Preço real salvo!"
          onDismiss={() => setAvisoDemoSalvo(false)}
          action={
            <button
              type="button"
              onClick={async () => {
                try {
                  await limparDadosExemplo();
                  setAvisoDemoSalvo(false);
                  toast("Dados de exemplo removidos! Seu novo preço real foi mantido.");
                } catch (err) {
                  toast(err?.message || "Não foi possível remover os dados de exemplo.", "warn");
                }
              }}
              className="btn btn-primary auth-neu-btn btn-sm"
            >
              Limpar dados de exemplo
            </button>
          }
        >
          Seu novo preço foi salvo com segurança. Se quiser remover apenas os
          registros fictícios de exemplo e ficar só com os seus dados, toque no
          botão ao lado.
        </Banner>
      )}

      {/* =====================================================================
          PAINEL PRINCIPAL (Calcular | Meus preços)
         ===================================================================== */}
      <div
        id="painel-pc"
        role="tabpanel"
        aria-labelledby={`tab-pc-${abaAtiva}`}
      >
        {abaAtiva === "calcular" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* COLUNA ESQUERDA (8 colunas): Passos 1..4 + Resultado */}
            <div data-tour="preco-custos-form" className="lg:col-span-8 space-y-5 min-w-0">
              {/* Stepper de progresso */}
              <div className="card auth-neu-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="label-caps text-accent">
                      {passo <= 4
                        ? `Passo ${passo} de 4`
                        : "Resultado do cálculo"}
                    </span>
                    <span className="text-[11px] text-ink3 num">
                      {progressoPct}%
                    </span>
                  </div>

                  <button
                    type="button"
                    data-tour="preco-exemplos"
                    onClick={() => setExemplosAberto((v) => !v)}
                    aria-expanded={exemplosAberto}
                    aria-controls="pc-exemplos-rapidos"
                    className="text-aux text-accent hover:underline inline-flex items-center gap-1 font-medium min-h-[36px] px-1.5 rounded-ctl"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {exemplosAberto ? "Fechar exemplos" : "Testar um exemplo"}
                    </span>
                  </button>
                </div>

                {/* Barra de progresso contínua GPU */}
                <div
                  className="h-1.5 w-full rounded-full bg-sunken overflow-hidden"
                  aria-hidden="true"
                >
                  <motion.div
                    initial={false}
                    animate={{ scaleX: progressoPct / 100 }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.25,
                      ease,
                    }}
                    style={{ transformOrigin: "left" }}
                    className="h-full w-full rounded-full bg-accent"
                  />
                </div>

                {/* Seletor rápido dos 4 exemplos oficiais */}
                <AnimatePresence initial={false}>
                  {exemplosAberto && (
                    <motion.div
                      id="pc-exemplos-rapidos"
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, height: 0 }
                      }
                      animate={{ opacity: 1, height: "auto" }}
                      exit={
                        prefersReducedMotion
                          ? undefined
                          : { opacity: 0, height: 0 }
                      }
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.18,
                        ease,
                      }}
                      className="overflow-hidden"
                    >
                      <div className="pt-1 pb-0.5 flex flex-wrap gap-2">
                        {exemplosLista.map(([chave, ex]) => (
                          <button
                            key={chave}
                            type="button"
                            onClick={() => carregarExemplo(chave)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-ctl bg-sunken/70 hover:bg-accent-soft/60 border border-line hover:border-accent/40 text-aux text-ink transition-colors active:scale-[0.98]"
                          >
                            <span className="font-medium">{ex.nome}</span>
                            <span className="text-[11px] text-ink3">
                              ({ex.tipo === "servico" ? "Serviço" : "Produto"})
                            </span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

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
                        aria-current={ativo ? "step" : undefined}
                        className={`text-left rounded-ctl p-2.5 border min-h-[42px] transition-colors flex items-center justify-between gap-2 active:scale-[0.99] ${
                          ativo
                            ? "bg-accent-soft/60 border-accent text-ink font-semibold"
                            : concluido
                              ? "bg-surface border-line text-ink2 hover:text-ink"
                              : "bg-sunken/50 border-transparent text-ink3 hover:text-ink2"
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className={`w-5 h-5 rounded-full text-[11px] font-semibold inline-flex items-center justify-center shrink-0 num ${
                              ativo
                                ? "bg-accent text-primary-ink"
                                : concluido
                                  ? "bg-pos/20 text-pos"
                                  : "bg-sunken text-ink3"
                            }`}
                          >
                            {concluido && !ativo ? (
                              <Check className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              p.num
                            )}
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

              {/* Lembrete quando "Meu trabalho não usa material" está marcado */}
              {form.semMaterial && passo >= 3 && (
                <div className="rounded-card border border-line bg-sunken/55 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-aux text-ink2">
                    <Info
                      className="w-4 h-4 text-accent shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Você marcou que não usa material. Se usar algum item no
                      serviço, inclua no Passo 2.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      atualizarCampo("semMaterial", false);
                      irParaPassoComDirecao(2);
                    }}
                    className="btn btn-secondary auth-neu-btn btn-sm shrink-0 self-end sm:self-auto"
                  >
                    Ir para o Passo 2
                  </button>
                </div>
              )}

              {/* Conteúdo animado por passo */}
              <AnimatePresence mode="wait" initial={false}>
                {/* ===========================================================
                    PASSO 1 — O QUE VOCÊ VENDE
                   =========================================================== */}
                {passo === 1 && (
                  <motion.form
                    key="passo-1"
                    data-tour="preco-passo-1"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, x: direcaoPasso * 14 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 0, x: -direcaoPasso * 10 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : dur.fast,
                      ease,
                    }}
                    onSubmit={avancarPasso}
                    noValidate
                    className="card auth-neu-card p-5 sm:p-6 space-y-5"
                  >
                    <div>
                      <h2 className="text-card font-semibold text-ink">
                        1. O que você vende
                      </h2>
                      <p className="text-aux text-ink2 mt-0.5">
                        Dê um nome ao item e escolha se você entrega um produto
                        ou presta um serviço.
                      </p>
                    </div>

                    {/* Nome do produto ou serviço */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="pc-nome"
                          className="text-body font-medium text-ink"
                        >
                          Nome do produto ou serviço
                        </label>
                        <HelpToggle
                          id="nome"
                          abertoId={ajudaAberta}
                          setAbertoId={setAjudaAberta}
                        />
                      </div>
                      <HelpNote
                        id="nome"
                        texto={TEXTOS_AJUDA.nome}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                      <input
                        id="pc-nome"
                        type="text"
                        value={form.nome}
                        onChange={(e) => atualizarCampo("nome", e.target.value)}
                        placeholder="Ex.: Bolo de pote, Corte de cabelo, Logotipo"
                        className="input"
                      />
                    </div>

                    {/* Tipo: Produto ou Serviço */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-body font-medium text-ink">
                          Tipo
                        </span>
                        <HelpToggle
                          id="tipo"
                          abertoId={ajudaAberta}
                          setAbertoId={setAjudaAberta}
                        />
                      </div>
                      <HelpNote
                        id="tipo"
                        texto={TEXTOS_AJUDA.tipo}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          {
                            id: "produto",
                            label: "Produto",
                            desc: "Cálculo por unidade produzida",
                            Icon: Tag,
                          },
                          {
                            id: "servico",
                            label: "Serviço",
                            desc: "Cálculo por serviço prestado",
                            Icon: Clock,
                          },
                        ].map((op) => {
                          const selecionado = form.tipo === op.id;
                          return (
                            <button
                              key={op.id}
                              type="button"
                              aria-pressed={selecionado}
                              onClick={() => atualizarCampo("tipo", op.id)}
                              className={`text-left rounded-ctl p-3.5 border transition-colors active:scale-[0.99] flex items-start gap-3 ${
                                selecionado
                                  ? "bg-accent-soft/55 border-accent text-ink shadow-sm"
                                  : "bg-sunken/40 border-line text-ink2 hover:text-ink"
                              }`}
                            >
                              <div
                                className={`icon-tile w-8 h-8 shrink-0 ${
                                  selecionado ? "" : "bg-sunken text-ink3"
                                }`}
                              >
                                <op.Icon
                                  className="w-4 h-4"
                                  aria-hidden="true"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-body font-semibold text-ink">
                                  {op.label}
                                </p>
                                <p className="text-aux text-ink3 mt-0.5">
                                  {op.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Profissão (opcional) */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="pc-profissao"
                            className="text-body font-medium text-ink"
                          >
                            Profissão
                          </label>
                          <HelpToggle
                            id="profissao"
                            abertoId={ajudaAberta}
                            setAbertoId={setAjudaAberta}
                          />
                        </div>
                        <span className="text-aux text-ink3">Opcional</span>
                      </div>
                      <HelpNote
                        id="profissao"
                        texto={TEXTOS_AJUDA.profissao}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                      <select
                        id="pc-profissao"
                        value={form.profissao}
                        onChange={(e) =>
                          atualizarCampo("profissao", e.target.value)
                        }
                        className="input"
                      >
                        <option value="">
                          Selecione para ver lembretes da sua área (opcional)
                        </option>
                        {PROFISSOES_PRECO_CERTO.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>

                      <AnimatePresence initial={false}>
                        {profissaoInfo && (
                          <motion.div
                            initial={
                              prefersReducedMotion
                                ? false
                                : { opacity: 0, y: -4 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              prefersReducedMotion
                                ? undefined
                                : { opacity: 0, y: -4 }
                            }
                            transition={{
                              duration: prefersReducedMotion ? 0 : 0.16,
                              ease,
                            }}
                            className="rounded-ctl bg-accent-soft/55 border border-accent/25 p-3.5 flex items-start gap-2.5 text-aux text-ink"
                          >
                            <Sparkles
                              className="w-4 h-4 text-accent shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div>
                              <p className="font-semibold text-ink">
                                Lembrete para {profissaoInfo.label}:
                              </p>
                              <p className="text-ink2 mt-0.5">
                                {profissaoInfo.dica}
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Checkbox: sem material */}
                    <label className="rounded-ctl bg-sunken/50 border border-line p-3.5 flex items-start gap-3 cursor-pointer hover:bg-sunken/80 transition-colors">
                      <input
                        type="checkbox"
                        checked={Boolean(form.semMaterial)}
                        onChange={(e) => {
                          const marcado = e.target.checked;
                          setUsuarioInteragiu(true);
                          setForm((prev) => ({
                            ...prev,
                            semMaterial: marcado,
                            rendimento:
                              marcado &&
                              prev.tipo === "servico" &&
                              parseNum(prev.rendimento, 1) > 1
                                ? 1
                                : prev.rendimento,
                          }));
                        }}
                        className="mt-1 h-4 w-4 rounded border-line text-accent focus:ring-accent"
                      />
                      <div>
                        <span className="text-body font-medium text-ink block">
                          Meu trabalho não usa material (só mão de obra)
                        </span>
                        <span className="text-aux text-ink3 block mt-0.5">
                          Ao marcar esta opção, o Passo 2 (Material) é pulado e
                          o custo de material fica R$ 0,00.
                        </span>
                      </div>
                    </label>

                    <div className="pt-3 border-t border-line flex items-center justify-end gap-3">
                      <button
                        type="submit"
                        className="btn btn-primary auth-neu-btn group"
                      >
                        <span>Continuar</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* ===========================================================
                    PASSO 2 — QUANTO CUSTA PRODUZIR (MATERIAL)
                   =========================================================== */}
                {passo === 2 && (
                  <motion.form
                    key="passo-2"
                    data-tour="preco-passo-2"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, x: direcaoPasso * 14 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 0, x: -direcaoPasso * 10 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : dur.fast,
                      ease,
                    }}
                    onSubmit={avancarPasso}
                    noValidate
                    className="card auth-neu-card p-5 sm:p-6 space-y-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-card font-semibold text-ink">
                          2. Quanto custa produzir (material)
                        </h2>
                        <p className="text-aux text-ink2 mt-0.5">
                          Inclua embalagem, etiqueta e o que se perde no
                          caminho.
                        </p>
                      </div>
                      <HelpToggle
                        id="materiais"
                        abertoId={ajudaAberta}
                        setAbertoId={setAjudaAberta}
                      />
                    </div>
                    <HelpNote
                      id="materiais"
                      texto={TEXTOS_AJUDA.materiais}
                      abertoId={ajudaAberta}
                      prefersReducedMotion={prefersReducedMotion}
                    />

                    {profissaoInfo && (
                      <div className="rounded-ctl bg-sunken/55 border border-line/70 px-3.5 py-2.5 text-aux text-ink2">
                        <strong className="text-ink font-medium">
                          {profissaoInfo.label}:
                        </strong>{" "}
                        {profissaoInfo.dica}
                      </div>
                    )}

                    {/* Rendimento no topo do Passo 2: evita dúvida em receitas/lotes */}
                    <div className="pb-4 border-b border-line space-y-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="pc-rendimento"
                            className="text-body font-medium text-ink"
                          >
                            {form.tipo === "servico"
                              ? "Quantos serviços esse material atende?"
                              : "Quantas unidades saem dessa produção?"}
                          </label>
                          <HelpToggle
                            id="rendimento"
                            abertoId={ajudaAberta}
                            setAbertoId={setAjudaAberta}
                          />
                        </div>
                        <p className="text-aux text-ink3 leading-snug">
                          {form.tipo === "servico"
                            ? "Se esse material rende vários atendimentos, informe quantos rendem para dividirmos o custo automaticamente."
                            : "Se você faz uma receita ou lote inteiro, informe quantas unidades rendem para dividirmos o custo automaticamente."}
                        </p>
                      </div>
                      <HelpNote
                        id="rendimento"
                        texto={TEXTOS_AJUDA.rendimento}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />

                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Diminuir rendimento"
                            onClick={() =>
                              atualizarCampo(
                                "rendimento",
                                Math.max(
                                  1,
                                  Math.round(parseNum(form.rendimento, 1)) - 1,
                                ),
                              )
                            }
                            className="btn btn-secondary auth-neu-btn !px-0 w-10 min-h-[44px]"
                          >
                            <Minus className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <input
                            id="pc-rendimento"
                            type="number"
                            inputMode="numeric"
                            min="1"
                            step="1"
                            aria-invalid={Boolean(resultado.erros.rendimento)}
                            aria-describedby={
                              resultado.erros.rendimento
                                ? "err-pc-rendimento"
                                : undefined
                            }
                            value={form.rendimento}
                            onChange={(e) =>
                              atualizarCampo("rendimento", e.target.value)
                            }
                            className="input num font-semibold text-center w-24"
                          />
                          <button
                            type="button"
                            aria-label="Aumentar rendimento"
                            onClick={() =>
                              atualizarCampo(
                                "rendimento",
                                Math.max(
                                  1,
                                  Math.round(parseNum(form.rendimento, 1)) + 1,
                                ),
                              )
                            }
                            className="btn btn-secondary auth-neu-btn !px-0 w-10 min-h-[44px]"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[1, 10, 20, 50].map((qtd) => {
                            const ativo = Number(form.rendimento) === qtd;
                            return (
                              <button
                                key={qtd}
                                type="button"
                                aria-pressed={ativo}
                                onClick={() =>
                                  atualizarCampo("rendimento", qtd)
                                }
                                className={`px-2.5 min-h-[34px] rounded-ctl text-aux num border transition-colors ${
                                  ativo
                                    ? "bg-accent-soft/65 border-accent text-ink font-semibold"
                                    : "bg-sunken/50 border-line/70 text-ink2 hover:text-ink"
                                }`}
                              >
                                {qtd} un.
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {resultado.erros.rendimento && (
                        <p
                          id="err-pc-rendimento"
                          role="alert"
                          className="text-aux text-risk"
                        >
                          {resultado.erros.rendimento}
                        </p>
                      )}
                    </div>

                    {/* Chips de adição rápida */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-ink3 uppercase tracking-wider">
                        Adicionar rápido
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {materiaisSugeridos.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => adicionarItemMaterial(sug, true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-ctl bg-sunken/60 hover:bg-accent-soft/60 border border-line/80 hover:border-accent/40 text-aux text-ink2 hover:text-ink transition-colors active:scale-[0.98]"
                          >
                            <Plus
                              className="w-3 h-3 text-accent"
                              aria-hidden="true"
                            />
                            <span>{sug}</span>
                          </button>
                        ))}
                      </div>
                      <p className="text-aux text-ink3 pt-1">
                        Dica: use <strong className="text-ink2 font-semibold">Fracionar pacote</strong> na linha do item para calcular só a parte usada de uma embalagem ou kg.
                      </p>
                    </div>

                    {/* Lista de itens de material (Valor direto ou Pacote / kg) */}
                    <div className="space-y-3">
                      <AnimatePresence initial={false}>
                        {(form.itensMaterial || []).map((item, idx) => {
                          const emModoPacote = item.modo === "pacote";
                          const uPac =
                            UNIDADES_MATERIAL[item.unidadePacote] ||
                            UNIDADES_MATERIAL.un;
                          const unidadesUsoCompativeis =
                            UNIDADES_MATERIAL_LISTA.filter(
                              (u) => u.grupo === uPac.grupo,
                            );
                          const valorCalculadoItem =
                            calcularValorItemMaterial(item);

                          return (
                            <motion.div
                              key={item.id || idx}
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { opacity: 0, y: -4 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                prefersReducedMotion
                                  ? undefined
                                  : { opacity: 0, height: 0 }
                              }
                              transition={{
                                duration: prefersReducedMotion ? 0 : 0.15,
                                ease,
                              }}
                              className="rounded-ctl bg-sunken/40 border border-line/70 p-3 space-y-2.5"
                            >
                              {/* Linha principal: Nome + Valor direto (ou badge) + Alternador de modo + Remover */}
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <div className="flex-1 min-w-0">
                                  <input
                                    type="text"
                                    value={item.nome}
                                    onChange={(e) =>
                                      atualizarItemMaterial(
                                        item.id,
                                        "nome",
                                        e.target.value,
                                      )
                                    }
                                    placeholder={
                                      idx === 0
                                        ? "Ex.: Chocolate em pó, Potes, Tecido"
                                        : "Ex.: Embalagem, etiqueta, gás"
                                    }
                                    aria-label={`Nome do material ${idx + 1}`}
                                    className="input"
                                  />
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  {!emModoPacote && (
                                    <div className="w-28 sm:w-32">
                                      <input
                                        ref={(el) => {
                                          if (item.id)
                                            matInputRefs.current[item.id] = el;
                                        }}
                                        type="number"
                                        inputMode="decimal"
                                        step="0.01"
                                        min="0"
                                        value={item.valor}
                                        onChange={(e) =>
                                          atualizarItemMaterial(
                                            item.id,
                                            "valor",
                                            e.target.value,
                                          )
                                        }
                                        placeholder="R$ 0,00"
                                        aria-label={`Valor usado de ${item.nome || `material ${idx + 1}`}`}
                                        className="input num"
                                      />
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUsuarioInteragiu(true);
                                      setForm((prev) => ({
                                        ...prev,
                                        itensMaterial: (
                                          prev.itensMaterial || []
                                        ).map((it) => {
                                          if (it.id !== item.id) return it;
                                          if (it.modo === "pacote") {
                                            const calc =
                                              calcularValorItemMaterial(it);
                                            return {
                                              ...it,
                                              modo: "direto",
                                              valor:
                                                calc > 0
                                                  ? String(
                                                      Math.round(calc * 100) /
                                                        100,
                                                    )
                                                  : it.valor,
                                            };
                                          }
                                          const uP = it.unidadePacote || "kg";
                                          return {
                                            ...it,
                                            modo: "pacote",
                                            precoPacote:
                                              it.precoPacote !== undefined &&
                                              it.precoPacote !== ""
                                                ? it.precoPacote
                                                : it.valor || "",
                                            qtdPacote: it.qtdPacote || "1",
                                            unidadePacote: uP,
                                            qtdUsada: it.qtdUsada || "",
                                            unidadeUso:
                                              it.unidadeUso ||
                                              unidadeUsoPadrao(uP),
                                          };
                                        }),
                                      }));
                                    }}
                                    className={`px-2.5 min-h-[40px] rounded-ctl text-aux font-medium border whitespace-nowrap transition-colors ${
                                      emModoPacote
                                        ? "bg-accent-soft/65 border-accent text-ink"
                                        : "bg-surface border-line text-ink2 hover:text-ink"
                                    }`}
                                    title="Serve para calcular só a parte usada de um pacote grande, caixa ou kg comprado"
                                  >
                                    {emModoPacote
                                      ? "Usar valor direto"
                                      : "Fracionar pacote"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => removerItemMaterial(item.id)}
                                    aria-label="Remover item"
                                    title="Remover item"
                                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-ink3 hover:text-risk hover:bg-risk-soft/60 rounded-ctl transition-colors active:scale-90"
                                  >
                                    <Trash2
                                      className="w-4 h-4"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                              </div>

                              {/* Modo Pacote / kg / embalagem */}
                              {emModoPacote && (
                                <div className="pt-2 border-t border-line/60 space-y-2.5">
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div>
                                      <label
                                        htmlFor={`mat-preco-${item.id}`}
                                        className="text-[11px] text-ink3 block mb-1"
                                      >
                                        Paguei na compra (R$)
                                      </label>
                                      <input
                                        id={`mat-preco-${item.id}`}
                                        ref={(el) => {
                                          if (item.id)
                                            matInputRefs.current[item.id] = el;
                                        }}
                                        type="number"
                                        inputMode="decimal"
                                        step="0.01"
                                        min="0"
                                        value={item.precoPacote ?? ""}
                                        onChange={(e) =>
                                          atualizarItemMaterial(
                                            item.id,
                                            "precoPacote",
                                            e.target.value,
                                          )
                                        }
                                        placeholder="Ex.: 40,00"
                                        className="input num"
                                      />
                                    </div>

                                    <div>
                                      <label
                                        htmlFor={`mat-qtd-pac-${item.id}`}
                                        className="text-[11px] text-ink3 block mb-1"
                                      >
                                        Veio na embalagem
                                      </label>
                                      <div className="flex gap-1.5">
                                        <input
                                          id={`mat-qtd-pac-${item.id}`}
                                          type="number"
                                          inputMode="decimal"
                                          step="any"
                                          min="0"
                                          value={item.qtdPacote ?? ""}
                                          onChange={(e) =>
                                            atualizarItemMaterial(
                                              item.id,
                                              "qtdPacote",
                                              e.target.value,
                                            )
                                          }
                                          placeholder="1"
                                          className="input num flex-1 min-w-0"
                                        />
                                        <select
                                          aria-label="Unidade da embalagem"
                                          value={item.unidadePacote || "kg"}
                                          onChange={(e) => {
                                            const novaU = e.target.value;
                                            setForm((prev) => ({
                                              ...prev,
                                              itensMaterial: (
                                                prev.itensMaterial || []
                                              ).map((it) =>
                                                it.id === item.id
                                                  ? {
                                                      ...it,
                                                      unidadePacote: novaU,
                                                      unidadeUso:
                                                        unidadeUsoPadrao(novaU),
                                                    }
                                                  : it,
                                              ),
                                            }));
                                          }}
                                          className="input w-20 shrink-0 px-2"
                                        >
                                          {UNIDADES_MATERIAL_LISTA.map((u) => (
                                            <option key={u.id} value={u.id}>
                                              {u.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>

                                    <div>
                                      <label
                                        htmlFor={`mat-qtd-uso-${item.id}`}
                                        className="text-[11px] text-ink3 block mb-1"
                                      >
                                        Usei nesta produção
                                      </label>
                                      <div className="flex gap-1.5">
                                        <input
                                          id={`mat-qtd-uso-${item.id}`}
                                          type="number"
                                          inputMode="decimal"
                                          step="any"
                                          min="0"
                                          value={item.qtdUsada ?? ""}
                                          onChange={(e) =>
                                            atualizarItemMaterial(
                                              item.id,
                                              "qtdUsada",
                                              e.target.value,
                                            )
                                          }
                                          placeholder="Ex.: 250"
                                          className="input num flex-1 min-w-0"
                                        />
                                        <select
                                          aria-label="Unidade usada na produção"
                                          value={item.unidadeUso || uPac.id}
                                          onChange={(e) =>
                                            atualizarItemMaterial(
                                              item.id,
                                              "unidadeUso",
                                              e.target.value,
                                            )
                                          }
                                          className="input w-20 shrink-0 px-2"
                                        >
                                          {unidadesUsoCompativeis.map((u) => (
                                            <option key={u.id} value={u.id}>
                                              {u.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 text-aux num">
                                    <span className="text-ink3">
                                      Custo proporcional nesta produção:
                                    </span>
                                    <strong className="text-accent font-semibold">
                                      {money(valorCalculadoItem)}
                                    </strong>
                                  </div>
                                </div>
                              )}
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>

                      <button
                        type="button"
                        onClick={() => adicionarItemMaterial("", false)}
                        className="btn btn-secondary auth-neu-btn btn-sm mt-1 group"
                      >
                        <Plus
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:rotate-90"
                          aria-hidden="true"
                        />
                        <span>Adicionar item</span>
                      </button>
                    </div>

                    {/* Resumo do material em tempo real */}
                    <div className="pt-3 border-t border-line">
                      <div className="rounded-ctl bg-sunken/50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border border-line/70">
                        <div>
                          <p className="text-aux text-ink3">
                            Total de material da produção
                          </p>
                          <p className="text-card font-semibold text-ink num mt-0.5">
                            <AnimatedNumber
                              value={resultado.totalMaterial}
                              format={money}
                            />
                          </p>
                        </div>
                        <div>
                          <p className="text-aux text-ink3">
                            Material {labelUnidade}
                          </p>
                          <p className="text-card font-semibold text-accent num mt-0.5">
                            <AnimatedNumber
                              value={resultado.materialPorUnidade}
                              format={money}
                            />
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={voltarPasso}
                        className="btn btn-secondary auth-neu-btn group"
                      >
                        <ArrowLeft
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:-translate-x-1"
                          aria-hidden="true"
                        />
                        <span>Voltar</span>
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary auth-neu-btn group"
                      >
                        <span>Continuar</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* ===========================================================
                    PASSO 3 — SUA MÃO DE OBRA
                   =========================================================== */}
                {passo === 3 && (
                  <motion.form
                    key="passo-3"
                    data-tour="preco-passo-3"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, x: direcaoPasso * 14 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 0, x: -direcaoPasso * 10 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : dur.fast,
                      ease,
                    }}
                    onSubmit={avancarPasso}
                    noValidate
                    className="card auth-neu-card p-5 sm:p-6 space-y-5"
                  >
                    <div>
                      <h2 className="text-card font-semibold text-ink">
                        3. Sua mão de obra
                      </h2>
                      <p className="text-aux text-ink2 mt-0.5">
                        Informe o tempo gasto e quanto vale a sua hora de
                        trabalho.
                      </p>
                    </div>

                    {form.semMaterial && parseNum(form.rendimento, 1) > 1 && (
                      <div className="rounded-ctl bg-warn-soft/75 border border-warn/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-aux text-ink">
                        <span>
                          Você pulou materiais, mas a quantidade está em{" "}
                          <strong className="num">{form.rendimento}</strong>.
                          Dividindo o tempo?
                        </span>
                        <button
                          type="button"
                          onClick={() => atualizarCampo("rendimento", 1)}
                          className="btn btn-secondary auth-neu-btn btn-sm"
                        >
                          Ajustar para 1 {labelUnidadeCurto}
                        </button>
                      </div>
                    )}

                    {/* Tempo gasto */}
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-body font-medium text-ink">
                          {form.tipo === "servico" &&
                          parseNum(form.rendimento, 1) === 1
                            ? "Tempo gasto no serviço"
                            : "Tempo gasto na produção inteira"}
                        </span>
                        <HelpToggle
                          id="tempo"
                          abertoId={ajudaAberta}
                          setAbertoId={setAjudaAberta}
                        />
                      </div>
                      <HelpNote
                        id="tempo"
                        texto={TEXTOS_AJUDA.tempo}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />

                      {/* Presets rápidos de tempo */}
                      <div className="flex flex-wrap gap-1.5">
                        {PRESETS_TEMPO.map((pt) => {
                          const ativo =
                            horasNum === pt.horas && minutosNum === pt.minutos;
                          return (
                            <button
                              key={pt.id}
                              type="button"
                              aria-pressed={ativo}
                              onClick={() => {
                                setUsuarioInteragiu(true);
                                setForm((prev) => ({
                                  ...prev,
                                  horas: pt.horas,
                                  minutos: pt.minutos,
                                }));
                              }}
                              className={`px-2.5 min-h-[34px] rounded-ctl text-aux num border transition-colors active:scale-[0.98] ${
                                ativo
                                  ? "bg-accent-soft/65 border-accent text-ink font-semibold"
                                  : "bg-sunken/50 border-line/70 text-ink2 hover:text-ink"
                              }`}
                            >
                              {pt.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-center">
                        <div>
                          <label
                            htmlFor="pc-horas"
                            className="text-aux text-ink3 block mb-1"
                          >
                            Horas
                          </label>
                          <input
                            id="pc-horas"
                            type="number"
                            inputMode="numeric"
                            min="0"
                            step="1"
                            aria-invalid={Boolean(resultado.erros.tempo)}
                            aria-describedby={
                              resultado.erros.tempo ? "err-pc-tempo" : undefined
                            }
                            value={form.horas}
                            onChange={(e) =>
                              atualizarCampo("horas", e.target.value)
                            }
                            className="input num"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="pc-minutos"
                            className="text-aux text-ink3 block mb-1"
                          >
                            Minutos
                          </label>
                          <input
                            id="pc-minutos"
                            type="number"
                            inputMode="numeric"
                            min="0"
                            step="any"
                            aria-invalid={Boolean(resultado.erros.tempo)}
                            aria-describedby={
                              resultado.erros.tempo ? "err-pc-tempo" : undefined
                            }
                            value={form.minutos}
                            onChange={(e) =>
                              atualizarCampo("minutos", e.target.value)
                            }
                            className="input num"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1 rounded-ctl bg-sunken/50 p-3 border border-line/70">
                          <p className="text-aux text-ink3">
                            Tempo {labelUnidade}
                          </p>
                          <p className="text-body font-semibold text-ink num mt-0.5">
                            {formatarMinutos(resultado.tempoPorUnidadeMinutos)}
                          </p>
                        </div>
                      </div>
                      {resultado.erros.tempo && (
                        <p
                          id="err-pc-tempo"
                          role="alert"
                          className="text-aux text-risk"
                        >
                          {resultado.erros.tempo}
                        </p>
                      )}
                    </div>

                    {/* Valor da hora + Auxiliar intuitivo "Calcular quanto vale minha hora" */}
                    <div className="space-y-2.5 pt-2 border-t border-line">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="pc-valor-hora"
                            className="text-body font-medium text-ink"
                          >
                            Quanto vale sua hora de trabalho (R$)
                          </label>
                          <HelpToggle
                            id="valorHora"
                            abertoId={ajudaAberta}
                            setAbertoId={setAjudaAberta}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setCalcHoraAberto((v) => !v)}
                          aria-expanded={calcHoraAberto}
                          aria-controls="pc-calc-hora"
                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[36px]"
                        >
                          <Calculator
                            className="w-3.5 h-3.5 text-accent"
                            aria-hidden="true"
                          />
                          <span>
                            {calcHoraAberto
                              ? "Fechar calculadora"
                              : "Calcular quanto vale minha hora"}
                          </span>
                        </button>
                      </div>
                      <HelpNote
                        id="valorHora"
                        texto={TEXTOS_AJUDA.valorHora}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="w-full sm:w-44 shrink-0">
                          <input
                            id="pc-valor-hora"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="any"
                            aria-invalid={Boolean(resultado.erros.valorHora)}
                            aria-describedby={
                              resultado.erros.valorHora
                                ? "err-pc-valor-hora"
                                : undefined
                            }
                            value={form.valorHora}
                            onChange={(e) =>
                              atualizarCampo("valorHora", e.target.value)
                            }
                            placeholder="Ex.: 25,00"
                            className="input num font-semibold"
                          />
                        </div>
                        {parseNum(form.valorHora, 0) > 0 && (
                          <p className="text-aux text-ink2 num leading-snug">
                            Equivale a cerca de{" "}
                            <strong className="text-ink font-semibold">
                              {money(
                                parseNum(form.valorHora, 0) * horasMesEstimadas,
                              )}
                              /mês
                            </strong>{" "}
                            de mão de obra ({diasSemanaHora} dias/sem ·{" "}
                            {horasDiaHora}h/dia).
                          </p>
                        )}
                      </div>
                      {resultado.erros.valorHora && (
                        <p
                          id="err-pc-valor-hora"
                          role="alert"
                          className="text-aux text-amber-800 dark:text-warn inline-flex items-center gap-1.5"
                        >
                          <AlertTriangle
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{resultado.erros.valorHora}</span>
                        </p>
                      )}

                      {/* Bloco expansível intuitivo "Calcular quanto vale minha hora" */}
                      <AnimatePresence initial={false}>
                        {calcHoraAberto && (
                          <motion.div
                            id="pc-calc-hora"
                            initial={
                              prefersReducedMotion
                                ? false
                                : { opacity: 0, height: 0 }
                            }
                            animate={{ opacity: 1, height: "auto" }}
                            exit={
                              prefersReducedMotion
                                ? undefined
                                : { opacity: 0, height: 0 }
                            }
                            transition={{
                              duration: prefersReducedMotion ? 0 : 0.2,
                              ease,
                            }}
                            className="overflow-hidden"
                          >
                            <div className="mt-2 rounded-card bg-sunken/55 border border-line p-4 space-y-4">
                              <div>
                                <p className="text-body font-semibold text-ink">
                                  Descubra sua hora em 2 passos simples
                                </p>
                                <p className="text-aux text-ink3 mt-0.5">
                                  Informe quanto precisa entrar no mês e quantos
                                  dias costuma trabalhar.
                                </p>
                              </div>

                              {/* Passo A: quanto quer tirar + contas fixas */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label
                                    htmlFor="aux-meta-mes"
                                    className="text-aux text-ink2 block mb-1"
                                  >
                                    1. Salário que você quer tirar por mês (R$)
                                  </label>
                                  <input
                                    id="aux-meta-mes"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="any"
                                    value={metaMensalHora}
                                    onChange={(e) =>
                                      setMetaMensalHora(e.target.value)
                                    }
                                    className="input num"
                                  />
                                </div>
                                <div>
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                    <label
                                      htmlFor="aux-fixos-mes"
                                      className="text-aux text-ink2"
                                    >
                                      Contas fixas do mês (opcional)
                                    </label>
                                    {dasValor > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const atual = Math.max(
                                            0,
                                            parseNum(custosFixosMes, 0),
                                          );
                                          setCustosFixosMes(
                                            String(
                                              Math.round(
                                                (atual + dasValor) * 100,
                                              ) / 100,
                                            ),
                                          );
                                        }}
                                        className="text-[11px] text-accent hover:underline font-medium num"
                                      >
                                        + Somar DAS ({money(dasValor)})
                                      </button>
                                    )}
                                  </div>
                                  <input
                                    id="aux-fixos-mes"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="any"
                                    value={custosFixosMes}
                                    onChange={(e) =>
                                      setCustosFixosMes(e.target.value)
                                    }
                                    placeholder="Energia, internet, aluguel..."
                                    className="input num"
                                  />
                                </div>
                              </div>

                              {/* Passo B: rotina semanal em dias x horas por dia */}
                              <div className="space-y-2.5 pt-2 border-t border-line/60">
                                <p className="text-aux text-ink2 font-medium">
                                  2. Sua rotina de trabalho cobrando clientes
                                </p>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1.5">
                                    <span className="text-[11px] text-ink3 block">
                                      Dias por semana
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {[4, 5, 6, 7].map((d) => {
                                        const ativo =
                                          horasMesCustom === "" &&
                                          diasSemanaHora === d;
                                        return (
                                          <button
                                            key={d}
                                            type="button"
                                            aria-pressed={ativo}
                                            onClick={() => {
                                              setDiasSemanaHora(d);
                                              setHorasMesCustom("");
                                            }}
                                            className={`px-2.5 min-h-[34px] rounded-ctl text-aux num border transition-colors ${
                                              ativo
                                                ? "bg-accent-soft/65 border-accent text-ink font-semibold"
                                                : "bg-surface border-line/70 text-ink2 hover:text-ink"
                                            }`}
                                          >
                                            {d}d
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  <div className="space-y-1.5">
                                    <span className="text-[11px] text-ink3 block">
                                      Horas produtivas por dia
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {[4, 6, 8, 10].map((hd) => {
                                        const ativo =
                                          horasMesCustom === "" &&
                                          horasDiaHora === hd;
                                        return (
                                          <button
                                            key={hd}
                                            type="button"
                                            aria-pressed={ativo}
                                            onClick={() => {
                                              setHorasDiaHora(hd);
                                              setHorasMesCustom("");
                                            }}
                                            className={`px-2.5 min-h-[34px] rounded-ctl text-aux num border transition-colors ${
                                              ativo
                                                ? "bg-accent-soft/65 border-accent text-ink font-semibold"
                                                : "bg-surface border-line/70 text-ink2 hover:text-ink"
                                            }`}
                                          >
                                            {hd}h
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink3 num">
                                  <span>
                                    Total estimado:{" "}
                                    <strong className="text-ink font-semibold">
                                      ~{auxHoraResumo.horasMes} horas/mês
                                    </strong>
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <label htmlFor="aux-horas-custom">
                                      Ou digite horas/mês:
                                    </label>
                                    <input
                                      id="aux-horas-custom"
                                      type="number"
                                      inputMode="numeric"
                                      min="1"
                                      placeholder={String(
                                        Math.round(
                                          diasSemanaHora * 4.3 * horasDiaHora,
                                        ),
                                      )}
                                      value={horasMesCustom}
                                      onChange={(e) =>
                                        setHorasMesCustom(e.target.value)
                                      }
                                      className="input num min-h-[40px] w-20 text-center text-aux"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Resultado da calculadora de hora */}
                              <div className="rounded-ctl bg-surface border border-line p-3 flex flex-wrap items-center justify-between gap-3">
                                <div className="text-aux text-ink2 space-y-0.5 num">
                                  <p>
                                    Sua hora deve valer:{" "}
                                    <strong className="text-card text-pos font-semibold">
                                      {money(auxHoraResumo.totalHora)}/h
                                    </strong>
                                  </p>
                                  {auxHoraResumo.fixosHora > 0 && (
                                    <p className="text-[11px] text-ink3">
                                      {money(auxHoraResumo.salarioHora)}/h (seu
                                      salário) +{" "}
                                      {money(auxHoraResumo.fixosHora)}/h (contas
                                      fixas)
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (auxHoraResumo.totalHora > 0) {
                                      atualizarCampo(
                                        "valorHora",
                                        auxHoraResumo.totalHora,
                                      );
                                      setCalcHoraAberto(false);
                                      toast(
                                        `Valor da hora atualizado para ${money(auxHoraResumo.totalHora)}.`,
                                      );
                                    }
                                  }}
                                  className="btn btn-primary auth-neu-btn btn-sm"
                                >
                                  Aplicar {money(auxHoraResumo.totalHora)}/h
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Opções avançadas recolhidas por padrão (ajuste por esforço) */}
                    <div className="pt-2 border-t border-line space-y-2.5">
                      <button
                        type="button"
                        aria-expanded={esforcoAvancadoAberto}
                        aria-controls="pc-esforco-avancado"
                        onClick={() => setEsforcoAvancadoAberto((v) => !v)}
                        className="w-full min-h-[36px] flex items-center justify-between gap-3 text-left group"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <span className="inline-flex items-center gap-2 text-aux font-medium text-ink2 group-hover:text-ink transition-colors">
                            <span>Opções avançadas (ajuste por esforço)</span>
                            {!esforcoAvancadoAberto &&
                              parseNum(form.ajusteEsforco, 0) > 0 && (
                                <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded bg-accent-soft text-accent">
                                  +{parseNum(form.ajusteEsforco, 0)}%
                                </span>
                              )}
                          </span>
                          <p className="text-[12px] text-ink3 leading-snug">
                            {TEXTOS_AJUDA.esforco}
                          </p>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-ink3 shrink-0 transition-transform duration-200 ${
                            esforcoAvancadoAberto ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {esforcoAvancadoAberto && (
                          <motion.div
                            id="pc-esforco-avancado"
                            initial={
                              prefersReducedMotion
                                ? false
                                : { opacity: 0, height: 0 }
                            }
                            animate={{ opacity: 1, height: "auto" }}
                            exit={
                              prefersReducedMotion
                                ? undefined
                                : { opacity: 0, height: 0 }
                            }
                            transition={{
                              duration: prefersReducedMotion ? 0 : 0.18,
                              ease,
                            }}
                            className="overflow-hidden"
                          >
                            <div className="space-y-2.5 pt-1 pb-1">
                              <span className="text-body font-medium text-ink block">
                                Ajuste pelo esforço do trabalho
                              </span>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {OPCOES_ESFORCO.map((op) => {
                                  const ativo = form.esforcoOpcao === op.id;
                                  return (
                                    <button
                                      key={op.id}
                                      type="button"
                                      aria-pressed={ativo}
                                      onClick={() => {
                                        setUsuarioInteragiu(true);
                                        setForm((prev) => ({
                                          ...prev,
                                          esforcoOpcao: op.id,
                                          ajusteEsforco:
                                            op.valor !== null
                                              ? op.valor
                                              : prev.ajusteEsforco,
                                        }));
                                      }}
                                      className={`px-3 min-h-[40px] py-2 rounded-ctl border text-aux font-medium transition-colors active:scale-[0.98] ${
                                        ativo
                                          ? "bg-accent-soft/60 border-accent text-ink font-semibold"
                                          : "bg-sunken/40 border-line text-ink2 hover:text-ink"
                                      }`}
                                    >
                                      {op.label}
                                    </button>
                                  );
                                })}
                              </div>

                              {form.esforcoOpcao === "outro" && (
                                <div className="max-w-xs pt-1">
                                  <label
                                    htmlFor="pc-esforco-outro"
                                    className="text-aux text-ink2 block mb-1"
                                  >
                                    Percentual de ajuste (0% a 100%)
                                  </label>
                                  <input
                                    id="pc-esforco-outro"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    max="100"
                                    step="1"
                                    value={form.ajusteEsforco}
                                    onChange={(e) =>
                                      atualizarCampo(
                                        "ajusteEsforco",
                                        e.target.value,
                                      )
                                    }
                                    className="input num"
                                  />
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Resumo da mão de obra em tempo real */}
                    <div className="rounded-ctl bg-sunken/50 p-4 flex items-center justify-between gap-3 border border-line/70">
                      <div>
                        <p className="text-aux text-ink3">
                          Mão de obra {labelUnidade}
                        </p>
                        <p className="text-card font-semibold text-accent num mt-0.5">
                          <AnimatedNumber
                            value={resultado.maoDeObraPorUnidade}
                            format={money}
                          />
                        </p>
                      </div>
                      {parseNum(form.rendimento, 1) > 1 && (
                        <div className="text-right">
                          <p className="text-aux text-ink3">
                            Mão de obra da produção inteira
                          </p>
                          <p className="text-body font-semibold text-ink num mt-0.5">
                            <AnimatedNumber
                              value={resultado.maoDeObraTotal}
                              format={money}
                            />
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={voltarPasso}
                        className="btn btn-secondary auth-neu-btn group"
                      >
                        <ArrowLeft
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:-translate-x-1"
                          aria-hidden="true"
                        />
                        <span>Voltar</span>
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary auth-neu-btn group"
                      >
                        <span>Continuar</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* ===========================================================
                    PASSO 4 — TAXAS E LUCRO
                   =========================================================== */}
                {passo === 4 && (
                  <motion.form
                    key="passo-4"
                    data-tour="preco-passo-4"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, x: direcaoPasso * 14 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 0, x: -direcaoPasso * 10 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : dur.fast,
                      ease,
                    }}
                    onSubmit={avancarPasso}
                    noValidate
                    className="card auth-neu-card p-5 sm:p-6 space-y-5"
                  >
                    <div>
                      <h2 className="text-card font-semibold text-ink">
                        4. Taxas e lucro
                      </h2>
                      <p className="text-aux text-ink2 mt-0.5">
                        Informe as taxas cobradas na venda e quanto quer deixar
                        de reserva para o negócio.
                      </p>
                    </div>

                    {/* Taxas da venda (%) + Presets + Taxa fixa */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="text-body font-medium text-ink">
                          Taxas da venda (%)
                        </span>
                        <HelpToggle
                          id="taxas"
                          abertoId={ajudaAberta}
                          setAbertoId={setAjudaAberta}
                        />
                      </div>
                      <HelpNote
                        id="taxas"
                        texto={TEXTOS_AJUDA.taxas}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />

                      {/* Presets de taxas com 1 toque */}
                      <div className="flex flex-wrap gap-1.5">
                        {PRESETS_TAXAS.map((pt) => {
                          const ativo = Math.abs(taxasNum - pt.taxa) < 0.01;
                          return (
                            <button
                              key={pt.id}
                              type="button"
                              aria-pressed={ativo}
                              onClick={() => atualizarCampo("taxas", pt.taxa)}
                              className={`px-2.5 min-h-[34px] rounded-ctl text-aux border transition-colors active:scale-[0.98] ${
                                ativo
                                  ? "bg-accent-soft/65 border-accent text-ink font-semibold"
                                  : "bg-sunken/50 border-line/70 text-ink2 hover:text-ink"
                              }`}
                            >
                              {pt.label}{" "}
                              <span className="num text-ink3">
                                ({String(pt.taxa).replace(".", ",")}%)
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="pc-taxas"
                            className="text-aux text-ink3 block mb-1"
                          >
                            Taxa percentual (%)
                          </label>
                          <input
                            id="pc-taxas"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            max="99"
                            step="any"
                            aria-invalid={Boolean(resultado.erros.taxasLucro)}
                            aria-describedby={
                              resultado.erros.taxasLucro
                                ? "err-pc-taxas-lucro"
                                : undefined
                            }
                            value={form.taxas}
                            onChange={(e) =>
                              atualizarCampo("taxas", e.target.value)
                            }
                            className="input num font-semibold"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="pc-taxa-fixa"
                            className="text-aux text-ink3 block mb-1"
                          >
                            Taxa fixa por venda — opcional (R$)
                          </label>
                          <input
                            id="pc-taxa-fixa"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="any"
                            value={form.taxaFixa ?? 0}
                            onChange={(e) =>
                              atualizarCampo("taxaFixa", e.target.value)
                            }
                            placeholder="0,00"
                            className="input num"
                          />
                        </div>
                      </div>
                      <p className="text-aux text-ink3">
                        Se receber no Pix ou dinheiro sem taxa, deixe 0%. Taxa
                        fixa cobre tarifas por pedido (ex.: R$ 4,00 ou R$ 6,00
                        em marketplaces).
                      </p>
                    </div>

                    {/* Lucro desejado (%) com slider .norteia-range */}
                    <div className="space-y-2 pt-3 border-t border-line">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="pc-lucro"
                            className="text-body font-medium text-ink"
                          >
                            Lucro desejado (%)
                          </label>
                          <HelpToggle
                            id="lucro"
                            abertoId={ajudaAberta}
                            setAbertoId={setAjudaAberta}
                          />
                        </div>
                        <span className="text-card font-semibold text-pos num">
                          {lucroNum}%{" "}
                          {resultado.valido && resultado.precoSugerido > 0 && (
                            <span className="text-aux font-normal text-ink2">
                              · +{money(resultado.lucroPorUnidade)}
                            </span>
                          )}
                        </span>
                      </div>
                      <HelpNote
                        id="lucro"
                        texto={TEXTOS_AJUDA.lucro}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-9">
                          <input
                            type="range"
                            min="0"
                            max="50"
                            step="1"
                            aria-label="Percentual de lucro desejado"
                            value={Math.min(50, lucroNum)}
                            onChange={(e) =>
                              atualizarCampo("lucro", Number(e.target.value))
                            }
                            className="norteia-range"
                          />
                          <div className="relative h-5 text-[11px] text-ink3 num -mt-1 select-none">
                            <button
                              type="button"
                              onClick={() => atualizarCampo("lucro", 0)}
                              className="absolute left-0 hover:text-ink transition-colors"
                            >
                              0%
                            </button>
                            <button
                              type="button"
                              onClick={() => atualizarCampo("lucro", 10)}
                              style={{ left: "20%" }}
                              className="hidden sm:inline-block absolute -translate-x-1/2 hover:text-ink transition-colors"
                            >
                              10%
                            </button>
                            <button
                              type="button"
                              onClick={() => atualizarCampo("lucro", 20)}
                              style={{ left: "40%" }}
                              className="absolute -translate-x-1/2 hover:text-ink transition-colors whitespace-nowrap"
                            >
                              20%{" "}
                              <span className="hidden sm:inline">(rec.)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => atualizarCampo("lucro", 35)}
                              style={{ left: "70%" }}
                              className="hidden sm:inline-block absolute -translate-x-1/2 hover:text-ink transition-colors"
                            >
                              35%
                            </button>
                            <button
                              type="button"
                              onClick={() => atualizarCampo("lucro", 50)}
                              className="absolute right-0 hover:text-ink transition-colors"
                            >
                              50%
                            </button>
                          </div>
                        </div>
                        <div className="sm:col-span-3">
                          <input
                            id="pc-lucro"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            max="99"
                            step="any"
                            aria-invalid={Boolean(resultado.erros.taxasLucro)}
                            aria-describedby={
                              resultado.erros.taxasLucro
                                ? "err-pc-taxas-lucro"
                                : undefined
                            }
                            value={form.lucro}
                            onChange={(e) =>
                              atualizarCampo("lucro", e.target.value)
                            }
                            className="input num font-semibold"
                          />
                        </div>
                      </div>
                      <p className="text-aux text-ink3">
                        A mão de obra paga o seu trabalho. O lucro é a reserva
                        do negócio.
                      </p>
                    </div>

                    {resultado.erros.taxasLucro && (
                      <p
                        id="err-pc-taxas-lucro"
                        role="alert"
                        className="text-aux text-risk bg-risk-soft p-3 rounded-ctl flex items-center gap-2"
                      >
                        <AlertTriangle
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{resultado.erros.taxasLucro}</span>
                      </p>
                    )}

                    <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={voltarPasso}
                        className="btn btn-secondary auth-neu-btn group"
                      >
                        <ArrowLeft
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:-translate-x-1"
                          aria-hidden="true"
                        />
                        <span>Voltar</span>
                      </button>
                      <button
                        type="submit"
                        disabled={Boolean(resultado.erros.taxasLucro)}
                        className="btn btn-primary auth-neu-btn group"
                      >
                        <span>Ver resultado completo</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* ===========================================================
                    PASSO 5 — VISÃO DE RESULTADO COMPLETO
                   =========================================================== */}
                {passo === 5 && (
                  <motion.div
                    key="passo-5"
                    data-tour="preco-passo-5-resultado"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, x: direcaoPasso * 14 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 0, x: -direcaoPasso * 10 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : dur.fast,
                      ease,
                    }}
                    className="space-y-6"
                  >
                    {/* Cartão principal de resultado */}
                    <div className="card auth-neu-card p-5 sm:p-6 space-y-6">
                      {(resultado.erros.tempo || resultado.erros.valorHora) && (
                        <div
                          role="alert"
                          className="rounded-ctl bg-warn-soft/80 border border-warn/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-aux text-ink"
                        >
                          <div className="flex items-start gap-2">
                            <AlertTriangle
                              className="w-4 h-4 text-warn shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>
                              {resultado.erros.tempo ||
                                resultado.erros.valorHora}{" "}
                              Sem esses dados o preço fica incompleto.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => irParaPassoComDirecao(3)}
                            className="btn btn-secondary auth-neu-btn btn-sm shrink-0"
                          >
                            Preencher no Passo 3
                          </button>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-line pb-4">
                        <div className="min-w-0">
                          <span className="label-caps text-pos">
                            Cálculo concluído
                          </span>
                          <h2 className="text-page font-semibold text-ink mt-0.5 break-words">
                            {(form.nome || "").trim() ||
                              (form.tipo === "servico"
                                ? "Seu serviço"
                                : "Seu produto")}
                          </h2>
                          <p className="text-aux text-ink3 num">
                            Valores calculados {labelUnidade}
                            {resultado.rendimento > 1
                              ? ` (lote de ${resultado.rendimento} unidades)`
                              : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => irParaPassoComDirecao(1)}
                          className="btn btn-secondary auth-neu-btn btn-sm self-start shrink-0"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Editar números</span>
                        </button>
                      </div>

                      {/* 3 blocos principais claros: Preço para cobrar | Preço mínimo (piso) | Quanto fica com você */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* 1. Preço para cobrar */}
                        <div className="rounded-card bg-pos-soft/75 border border-pos/30 p-4 flex flex-col justify-between gap-2">
                          <span className="label-caps text-pos">
                            Preço para cobrar
                          </span>
                          <p className="text-[28px] leading-[34px] font-semibold text-ink num">
                            <AnimatedNumber
                              value={resultado.precoVitrine}
                              format={money}
                            />
                          </p>
                          <div className="space-y-1 text-aux text-ink2 num">
                            <span>
                              {resultado.precoVitrine !==
                              resultado.precoSugerido
                                ? `Arredondado de ${money(resultado.precoSugerido)} para facilitar o troco`
                                : `Cobre custos, sua hora e ${lucroNum}% de reserva`}
                            </span>
                            {resultado.rendimento > 1 && (
                              <p className="text-[11px] text-ink3">
                                Lote ({resultado.rendimento} un.):{" "}
                                <strong className="text-ink2 font-semibold">
                                  {money(resultado.lote.faturamentoVitrine)}
                                </strong>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* 2. Preço mínimo (piso) */}
                        <div
                          className={`rounded-card p-4 flex flex-col justify-between gap-2 border transition-all ${
                            destacarMinimo
                              ? "bg-warn-soft/85 border-warn ring-2 ring-warn/40"
                              : "bg-sunken/55 border-line"
                          }`}
                        >
                          <span className="label-caps text-ink2">
                            Preço mínimo (piso)
                          </span>
                          <p className="text-[24px] leading-[30px] font-semibold text-ink num">
                            <AnimatedNumber
                              value={resultado.precoMinimo}
                              format={money}
                            />
                          </p>
                          <div className="space-y-1">
                            <span className="text-aux text-amber-800 dark:text-warn font-medium block">
                              Abaixo disso você tem prejuízo
                            </span>
                            <p className="text-[11px] text-ink3 num">
                              Material {money(resultado.materialPorUnidade)} +
                              Mão de obra {money(resultado.maoDeObraPorUnidade)}
                              {resultado.taxasReaisVitrine > 0
                                ? ` + Taxas ${money(resultado.taxasReaisVitrine)}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        {/* 3. Quanto fica com você */}
                        <div className="rounded-card bg-accent-soft/55 border border-accent/25 p-4 flex flex-col justify-between gap-2">
                          <span className="label-caps text-accent">
                            Quanto fica com você
                          </span>
                          <p className="text-[24px] leading-[30px] font-semibold text-ink num">
                            <AnimatedNumber
                              value={
                                resultado.maoDeObraPorUnidade +
                                resultado.lucroVitrine
                              }
                              format={money}
                            />
                          </p>
                          <div className="space-y-0.5 text-aux text-ink2 num">
                            <p className="text-[11px] text-ink2">
                              Sua mão de obra:{" "}
                              <strong className="text-ink font-semibold">
                                {money(resultado.maoDeObraPorUnidade)}
                              </strong>
                            </p>
                            <p className="text-[11px] text-ink2">
                              Reserva / lucro:{" "}
                              <strong className="text-ink font-semibold">
                                {money(resultado.lucroVitrine)}
                              </strong>{" "}
                              (
                              {resultado.margemRealVitrine
                                .toFixed(1)
                                .replace(".", ",")}
                              %)
                            </p>
                            <p className="text-[11px] text-ink3">
                              Valor real da hora:{" "}
                              <strong className="text-ink font-semibold">
                                {money(resultado.ganhoPorHoraVitrine)}/h
                              </strong>
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Ações principais logo abaixo do veredito */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleSalvarPreco}
                          className="btn btn-primary auth-neu-btn"
                        >
                          <BookmarkCheck
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                          <span>Salvar em &ldquo;Meus preços&rdquo;</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopiarValor(
                              resultado.precoVitrine,
                              "resultado",
                            )
                          }
                          className="btn btn-secondary auth-neu-btn"
                        >
                          {copiadoId === "resultado" ? (
                            <Check
                              className="w-4 h-4 text-pos"
                              aria-hidden="true"
                            />
                          ) : (
                            <Copy className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span>
                            Copiar preço ({money(resultado.precoVitrine)})
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleUsarNoOrcamento()}
                          className="btn btn-secondary auth-neu-btn"
                        >
                          <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                          <span>Usar no meu orçamento</span>
                        </button>
                      </div>

                      {/* Barra horizontal "De onde vem o preço" — somente tokens */}
                      <div className="space-y-2.5 pt-2 border-t border-line">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-body font-semibold text-ink">
                            De onde vem o preço
                          </p>
                          <span className="text-aux text-ink3 num">
                            Base: {money(resultado.precoSugerido)}
                          </span>
                        </div>

                        <div
                          role="img"
                          aria-label={`Composição do preço: Material ${Math.round(resultado.composicao.materialPct)}%, Mão de obra ${Math.round(resultado.composicao.maoDeObraPct)}%, Taxas ${Math.round(resultado.composicao.taxasPct)}%, Lucro ${Math.round(resultado.composicao.lucroPct)}%`}
                          className="h-4 w-full rounded-full bg-sunken overflow-hidden flex"
                        >
                          {resultado.composicao.materialPct > 0 && (
                            <div
                              onMouseEnter={() => setCompDestaque("mat")}
                              onMouseLeave={() => setCompDestaque(null)}
                              style={{
                                width: `${resultado.composicao.materialPct}%`,
                              }}
                              className={`h-full bg-ink3/70 transition-all duration-200 ${
                                compDestaque && compDestaque !== "mat"
                                  ? "opacity-45"
                                  : "opacity-100"
                              }`}
                              title={`Material: ${resultado.composicao.materialPct.toFixed(0)}%`}
                            />
                          )}
                          {resultado.composicao.maoDeObraPct > 0 && (
                            <div
                              onMouseEnter={() => setCompDestaque("mdo")}
                              onMouseLeave={() => setCompDestaque(null)}
                              style={{
                                width: `${resultado.composicao.maoDeObraPct}%`,
                              }}
                              className={`h-full bg-accent transition-all duration-200 ${
                                compDestaque && compDestaque !== "mdo"
                                  ? "opacity-45"
                                  : "opacity-100"
                              }`}
                              title={`Mão de obra: ${resultado.composicao.maoDeObraPct.toFixed(0)}%`}
                            />
                          )}
                          {resultado.composicao.taxasPct > 0 && (
                            <div
                              onMouseEnter={() => setCompDestaque("tax")}
                              onMouseLeave={() => setCompDestaque(null)}
                              style={{
                                width: `${resultado.composicao.taxasPct}%`,
                              }}
                              className={`h-full bg-warn transition-all duration-200 ${
                                compDestaque && compDestaque !== "tax"
                                  ? "opacity-45"
                                  : "opacity-100"
                              }`}
                              title={`Taxas: ${resultado.composicao.taxasPct.toFixed(0)}%`}
                            />
                          )}
                          {resultado.composicao.lucroPct > 0 && (
                            <div
                              onMouseEnter={() => setCompDestaque("luc")}
                              onMouseLeave={() => setCompDestaque(null)}
                              style={{
                                width: `${resultado.composicao.lucroPct}%`,
                              }}
                              className={`h-full bg-pos transition-all duration-200 ${
                                compDestaque && compDestaque !== "luc"
                                  ? "opacity-45"
                                  : "opacity-100"
                              }`}
                              title={`Lucro: ${resultado.composicao.lucroPct.toFixed(0)}%`}
                            />
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-aux text-ink2 pt-1 num">
                          {[
                            {
                              id: "mat",
                              dot: "bg-ink3/70",
                              label: "Material",
                              val: resultado.materialPorUnidade,
                              pct: resultado.composicao.materialPct,
                            },
                            {
                              id: "mdo",
                              dot: "bg-accent",
                              label: "Mão de obra",
                              val: resultado.maoDeObraPorUnidade,
                              pct: resultado.composicao.maoDeObraPct,
                            },
                            {
                              id: "tax",
                              dot: "bg-warn",
                              label: "Taxas",
                              val: resultado.taxasReaisSugerido,
                              pct: resultado.composicao.taxasPct,
                            },
                            {
                              id: "luc",
                              dot: "bg-pos",
                              label: "Lucro",
                              val: resultado.lucroPorUnidade,
                              pct: resultado.composicao.lucroPct,
                            },
                          ].map((seg) => (
                            <button
                              key={seg.id}
                              type="button"
                              aria-pressed={compDestaque === seg.id}
                              onClick={() =>
                                setCompDestaque((prev) =>
                                  prev === seg.id ? null : seg.id,
                                )
                              }
                              onMouseEnter={() => setCompDestaque(seg.id)}
                              onMouseLeave={() => setCompDestaque(null)}
                              onFocus={() => setCompDestaque(seg.id)}
                              onBlur={() => setCompDestaque(null)}
                              className={`inline-flex items-center gap-1.5 rounded-ctl px-2 py-1.5 min-h-[36px] text-left whitespace-nowrap transition-colors ${
                                compDestaque === seg.id
                                  ? "bg-sunken text-ink"
                                  : ""
                              }`}
                            >
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${seg.dot} shrink-0`}
                              />
                              <span>
                                {seg.label}:{" "}
                                <strong className="text-ink font-semibold">
                                  {money(seg.val)}
                                </strong>{" "}
                                ({Math.round(seg.pct)}%)
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Comparativo rápido por forma de pagamento (sem duplicar taxa 0% ou 4,5%) */}
                      {cenariosPagamentoExibidos.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-line">
                          <p className="text-aux font-medium text-ink2">
                            Quanto cobrar conforme a forma de pagamento
                            (mantendo seu lucro):
                          </p>
                          <div
                            className={`grid grid-cols-1 ${
                              cenariosPagamentoExibidos.length === 2
                                ? "sm:grid-cols-2"
                                : "sm:grid-cols-3"
                            } gap-2.5 num`}
                          >
                            {cenariosPagamentoExibidos.map((cen) => (
                              <div
                                key={cen.id}
                                className={`rounded-ctl p-3 border flex items-center justify-between gap-2 ${
                                  cen.id === "atual"
                                    ? "bg-accent-soft/45 border-accent/35"
                                    : "bg-sunken/45 border-line/70"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-aux font-medium text-ink truncate">
                                    {cen.label}
                                  </p>
                                  <p className="text-[11px] text-ink3">
                                    Exato: {money(cen.precoSugerido)}
                                  </p>
                                </div>
                                <span className="text-body font-semibold text-ink shrink-0">
                                  {money(cen.precoVitrine)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Alertas suaves de coerência */}
                      {resultado.alertasCoerencia.length > 0 && (
                        <div className="space-y-2 pt-2">
                          {resultado.alertasCoerencia.map((al) => (
                            <div
                              key={al.id}
                              className="rounded-ctl bg-warn-soft/80 border border-warn/30 p-3 flex items-start gap-2.5 text-aux text-ink"
                            >
                              <AlertTriangle
                                className="w-4 h-4 text-warn shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{al.texto}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Mini-bloco inline: Compare com o que você cobra hoje */}
                      <div className="pt-4 border-t border-line space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor="pc-preco-hoje"
                                className="text-body font-medium text-ink"
                              >
                                Quanto você cobra hoje? (opcional)
                              </label>
                              <HelpToggle
                                id="precoHoje"
                                abertoId={ajudaAberta}
                                setAbertoId={setAjudaAberta}
                              />
                            </div>
                            <p className="text-aux text-ink3">
                              Compare na hora com o valor calculado antes de
                              salvar ou enviar orçamento.
                            </p>
                          </div>

                          <div className="relative w-full sm:w-44 shrink-0">
                            <span
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-aux text-ink3 font-medium pointer-events-none"
                              aria-hidden="true"
                            >
                              R$
                            </span>
                            <input
                              id="pc-preco-hoje"
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              value={form.precoCobradoHoje}
                              onChange={(e) =>
                                atualizarCampo(
                                  "precoCobradoHoje",
                                  e.target.value,
                                )
                              }
                              placeholder={
                                resultado.precoVitrine
                                  ? resultado.precoVitrine
                                      .toFixed(2)
                                      .replace(".", ",")
                                  : "0,00"
                              }
                              className="input num font-semibold pl-9"
                            />
                          </div>
                        </div>

                        <HelpNote
                          id="precoHoje"
                          texto={TEXTOS_AJUDA.precoHoje}
                          abertoId={ajudaAberta}
                          prefersReducedMotion={prefersReducedMotion}
                        />

                        {avaliacaoHoje && resultado.precoSugerido > 0 && (() => {
                          const valHoje = parseNum(form.precoCobradoHoje, 0);
                          const precoIdeal =
                            resultado.precoVitrine || resultado.precoSugerido;
                          if (valHoje <= 0) return null;

                          if (valHoje < resultado.precoMinimo) {
                            const perdaVenda =
                              avaliacaoHoje.lucroOuPrejuizo < 0
                                ? Math.abs(avaliacaoHoje.lucroOuPrejuizo)
                                : Math.max(0, resultado.precoMinimo - valHoje);
                            return (
                              <div
                                role="status"
                                className="rounded-ctl bg-risk-soft/80 border border-risk/30 px-3.5 py-2.5 flex items-start gap-2.5 text-aux text-ink num"
                              >
                                <AlertTriangle
                                  className="w-4 h-4 text-risk shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  <strong className="text-risk font-semibold">
                                    Atenção:
                                  </strong>{" "}
                                  nesse valor você está tendo prejuízo de{" "}
                                  <strong className="font-semibold">
                                    {money(perdaVenda)}
                                  </strong>{" "}
                                  por venda.
                                </span>
                              </div>
                            );
                          }

                          if (valHoje < precoIdeal) {
                            const diferencaIdeal = Math.max(
                              0,
                              precoIdeal - valHoje,
                            );
                            return (
                              <div
                                role="status"
                                className="rounded-ctl bg-warn-soft/80 border border-warn/30 px-3.5 py-2.5 flex items-start gap-2.5 text-aux text-ink num"
                              >
                                <Info
                                  className="w-4 h-4 text-warn shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  Cobre seus custos, mas você está deixando{" "}
                                  <strong className="font-semibold">
                                    {money(diferencaIdeal)}
                                  </strong>{" "}
                                  na mesa em relação ao preço ideal.
                                </span>
                              </div>
                            );
                          }

                          return (
                            <div
                              role="status"
                              className="rounded-ctl bg-pos-soft/80 border border-pos/30 px-3.5 py-2.5 flex items-start gap-2.5 text-aux text-ink"
                            >
                              <Check
                                className="w-4 h-4 text-pos shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>
                                <strong className="text-pos font-semibold">
                                  Ótimo!
                                </strong>{" "}
                                Seu preço atual cobre todos os custos e protege
                                sua margem.
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* =========================================================
                        BLOCO OPCIONAL: CONFERIR COM O MERCADO (expansível sob demanda)
                       ========================================================= */}
                    <div className="card auth-neu-card p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-card font-semibold text-ink">
                              Confira com o mercado
                            </h3>
                            <HelpToggle
                              id="mercado"
                              abertoId={ajudaAberta}
                              setAbertoId={setAjudaAberta}
                            />
                          </div>
                          <p className="text-aux text-ink2 mt-0.5">
                            Opcional. Compare com 1 a 3 preços cobrados por
                            concorrentes.
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-expanded={mercadoAberto}
                          aria-controls="pc-comparar-mercado"
                          onClick={() => setMercadoAberto((v) => !v)}
                          className="btn btn-secondary auth-neu-btn btn-sm min-h-[36px] shrink-0"
                        >
                          {mercadoAberto ? "Recolher" : "Comparar preços"}
                        </button>
                      </div>
                      <HelpNote
                        id="mercado"
                        texto={TEXTOS_AJUDA.mercado}
                        abertoId={ajudaAberta}
                        prefersReducedMotion={prefersReducedMotion}
                      />

                      {mercadoAberto && (
                        <div id="pc-comparar-mercado" className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {[0, 1, 2].map((idx) => (
                              <div key={idx}>
                                <label
                                  htmlFor={`pc-merc-${idx}`}
                                  className="text-aux text-ink3 block mb-1"
                                >
                                  Concorrente {idx + 1} (R$)
                                </label>
                                <input
                                  id={`pc-merc-${idx}`}
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  step="any"
                                  value={(form.precosMercado || [])[idx] || ""}
                                  onChange={(e) => {
                                    const copia = [
                                      ...(form.precosMercado || ["", "", ""]),
                                    ];
                                    copia[idx] = e.target.value;
                                    atualizarCampo("precosMercado", copia);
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
                                avaliacaoMercado.tone === "risk"
                                  ? "bg-risk-soft/85 border-risk/30"
                                  : avaliacaoMercado.tone === "warn"
                                    ? "bg-warn-soft/85 border-warn/30"
                                    : avaliacaoMercado.tone === "pos"
                                      ? "bg-pos-soft/85 border-pos/30"
                                      : "bg-accent-soft/80 border-accent/30"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-aux num">
                                <span className="text-ink2">
                                  Mercado:{" "}
                                  <strong className="text-ink font-semibold">
                                    {avaliacaoMercado.menor ===
                                    avaliacaoMercado.maior
                                      ? money(avaliacaoMercado.menor)
                                      : `${money(avaliacaoMercado.menor)} a ${money(avaliacaoMercado.maior)}`}
                                  </strong>{" "}
                                  (média {money(avaliacaoMercado.media)})
                                </span>
                                <span className="text-ink2">
                                  Seu sugerido:{" "}
                                  <strong className="text-ink font-semibold">
                                    {money(resultado.precoSugerido)}
                                  </strong>
                                </span>
                              </div>

                              {/* Barra visual de posicionamento no mercado */}
                              {mercadoBar && (
                                <div
                                  className="space-y-1.5 pt-1"
                                  aria-hidden="true"
                                >
                                  <div className="relative h-2.5 w-full rounded-full bg-sunken">
                                    <div
                                      className="absolute top-0 bottom-0 rounded-full bg-accent/30 border border-accent/50"
                                      style={{
                                        left: `${mercadoBar.ini}%`,
                                        width: `${mercadoBar.largura}%`,
                                      }}
                                    />
                                    <span
                                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-ink border-2 border-surface shadow-sm"
                                      style={{ left: `${mercadoBar.seuPct}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-between text-[11px] text-ink3 num">
                                    <span>
                                      Menor: {money(avaliacaoMercado.menor)}
                                    </span>
                                    <span>
                                      Maior: {money(avaliacaoMercado.maior)}
                                    </span>
                                  </div>
                                </div>
                              )}

                              <p className="text-body font-medium text-ink">
                                {avaliacaoMercado.mensagem}
                              </p>

                              {avaliacaoMercado.simulacaoTeto && (
                                <p className="text-aux text-ink2 num">
                                  Se cobrar o teto do mercado (
                                  {money(avaliacaoMercado.maior)}), seu{" "}
                                  {avaliacaoMercado.simulacaoTeto
                                    .lucroOuPrejuizo >= 0
                                    ? "lucro"
                                    : "prejuízo"}{" "}
                                  seria{" "}
                                  <strong className="text-ink font-semibold">
                                    {money(
                                      avaliacaoMercado.simulacaoTeto
                                        .lucroOuPrejuizo,
                                    )}
                                  </strong>{" "}
                                  (
                                  {money(
                                    avaliacaoMercado.simulacaoTeto.ganhoPorHora,
                                  )}
                                  /h).
                                </p>
                              )}

                              {avaliacaoMercado.avisoCustoAcimaMercado && (
                                <p className="text-aux text-risk font-medium">
                                  {avaliacaoMercado.avisoCustoAcimaMercado}
                                </p>
                              )}

                              {avaliacaoMercado.perguntasRevisao?.length >
                                0 && (
                                <div className="rounded-ctl bg-surface/80 p-3 space-y-1.5 border border-line/70">
                                  <p className="text-aux font-semibold text-ink">
                                    Vale revisar:
                                  </p>
                                  <ul className="list-disc list-inside text-aux text-ink2 space-y-1">
                                    {avaliacaoMercado.perguntasRevisao.map(
                                      (q, i) => (
                                        <li
                                          key={q}
                                          className={
                                            i === 0 &&
                                            avaliacaoMercado.dicaUnidadesPrimeiro
                                              ? "font-semibold text-ink"
                                              : ""
                                          }
                                        >
                                          {q}
                                          {i === 0 &&
                                            avaliacaoMercado.dicaUnidadesPrimeiro && (
                                              <span className="text-warn ml-1">
                                                (você deixou 1 unidade — se a
                                                receita rende mais, ajuste no
                                                Passo 2)
                                              </span>
                                            )}
                                        </li>
                                      ),
                                    )}
                                  </ul>
                                </div>
                              )}

                              {avaliacaoMercado.mostrarAcoesAcima && (
                                <div className="flex flex-wrap items-center gap-2 pt-2">
                                  {avaliacaoMercado.mostrarBotaoLucro10 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        atualizarCampo("lucro", 10);
                                        toast("Lucro ajustado para 10%.");
                                      }}
                                      className="btn btn-secondary auth-neu-btn btn-sm"
                                    >
                                      Ver com lucro de 10% (
                                      {money(avaliacaoMercado.precoComLucro10)})
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDestacarMinimo(true);
                                      if (destacarTimerRef.current)
                                        clearTimeout(destacarTimerRef.current);
                                      destacarTimerRef.current = setTimeout(
                                        () => setDestacarMinimo(false),
                                        2600,
                                      );
                                    }}
                                    className="btn btn-secondary auth-neu-btn btn-sm"
                                  >
                                    Ver o preço mínimo (
                                    {money(resultado.precoMinimo)})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      irParaPassoComDirecao(
                                        form.semMaterial ? 3 : 2,
                                      )
                                    }
                                    className="btn btn-secondary auth-neu-btn btn-sm"
                                  >
                                    Conferir meus números
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="text-aux text-ink3 text-center px-2">
                      Os valores são uma estimativa baseada nos dados informados
                      por você. O preço final de venda é uma decisão do seu
                      negócio.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* ===============================================================
                COLUNA DIREITA (4 COLUNAS): CARTÃO FIXO "SEU PREÇO ATÉ AGORA"
               =============================================================== */}
            <aside className="hidden lg:block lg:col-span-4 sticky top-24 space-y-4">
              <div
                data-tour="preco-resultado-card"
                className="card auth-neu-card p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                  <div className="flex items-center gap-2">
                    <div className="icon-tile w-8 h-8">
                      <Calculator className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-body font-semibold text-ink">
                        Seu preço até agora
                      </p>
                      <p className="text-aux text-ink3">
                        Atualiza a cada campo preenchido
                      </p>
                    </div>
                  </div>
                  {temCalculoConfirmado && (
                    <StatusChip tone={resultado.valido ? "pos" : "warn"}>
                      {form.tipo === "servico" ? "Serviço" : "Produto"}
                    </StatusChip>
                  )}
                </div>

                {!temCalculoConfirmado ? (
                  <div
                    aria-live="polite"
                    className="rounded-card bg-sunken/45 border border-dashed border-line p-6 text-center space-y-3"
                  >
                    <div className="icon-tile w-10 h-10 mx-auto">
                      <Sparkles
                        className="w-4 h-4 text-accent"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-aux text-ink2 leading-relaxed">
                      {temDadosReais
                        ? "Continue para o Passo 2 e 3 para informar custos e tempo e ver seu preço nascer"
                        : "Preencha os campos ao lado para ver seu preço nascer em tempo real"}
                    </p>
                  </div>
                ) : (
                  <>
                    <div
                      aria-live="polite"
                      className="rounded-card bg-sunken/50 p-4 space-y-2 border border-line/70"
                    >
                      <span className="label-caps text-ink2">
                        Preço para cobrar ({labelUnidade})
                      </span>
                      <p className="text-[28px] leading-[34px] font-semibold text-ink num">
                        <AnimatedNumber
                          value={
                            resultado.precoVitrine || resultado.precoSugerido
                          }
                          format={money}
                        />
                      </p>
                      {resultado.precoVitrine > 0 &&
                        resultado.precoVitrine !== resultado.precoSugerido && (
                          <p className="text-aux text-ink3 num">
                            Exato do cálculo:{" "}
                            <strong className="text-ink2 font-semibold">
                              {money(resultado.precoSugerido)}
                            </strong>
                          </p>
                        )}

                      {/* Mini barra de composição */}
                      {resultado.precoSugerido > 0 && (
                        <div className="h-1.5 w-full rounded-full bg-sunken overflow-hidden flex pt-0">
                          <div
                            style={{
                              width: `${resultado.composicao.materialPct}%`,
                            }}
                            className="h-full bg-ink3/70"
                          />
                          <div
                            style={{
                              width: `${resultado.composicao.maoDeObraPct}%`,
                            }}
                            className="h-full bg-accent"
                          />
                          <div
                            style={{
                              width: `${resultado.composicao.taxasPct}%`,
                            }}
                            className="h-full bg-warn"
                          />
                          <div
                            style={{
                              width: `${resultado.composicao.lucroPct}%`,
                            }}
                            className="h-full bg-pos"
                          />
                        </div>
                      )}
                    </div>

                    {(resultado.erros.tempo || resultado.erros.valorHora) && (
                      <p className="text-aux text-warn bg-warn-soft/75 border border-warn/25 rounded-ctl px-3 py-2">
                        {resultado.erros.tempo || resultado.erros.valorHora}
                      </p>
                    )}

                    <div className="space-y-2 text-aux num">
                      <div className="flex items-center justify-between py-1 border-b border-line/60">
                        <span className="text-ink2">
                          Material {labelUnidade}
                        </span>
                        <span className="font-medium text-ink">
                          {form.semMaterial
                            ? "R$ 0,00 (pulado)"
                            : money(resultado.materialPorUnidade)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-line/60">
                        <span className="text-ink2">
                          Mão de obra {labelUnidade}
                        </span>
                        <span className="font-medium text-ink">
                          {money(resultado.maoDeObraPorUnidade)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-line/60">
                        <span className="text-ink2">Preço mínimo (piso)</span>
                        <span className="font-semibold text-warn">
                          {money(resultado.precoMinimo)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-ink2">
                          Lucro {labelUnidade} ({lucroNum}%)
                        </span>
                        <span className="font-semibold text-pos">
                          {money(resultado.lucroPorUnidade)}
                        </span>
                      </div>
                    </div>

                    {passo < 5 ? (
                      <button
                        type="button"
                        disabled={Boolean(resultado.erros.taxasLucro)}
                        onClick={() => irParaPasso(5)}
                        className="btn btn-secondary auth-neu-btn w-full group"
                      >
                        <span>Ir direto ao resultado</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSalvarPreco}
                        className="btn btn-primary auth-neu-btn w-full"
                      >
                        <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Salvar em &ldquo;Meus preços&rdquo;</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </aside>

            {/* Barra fixa compacta no celular respeitando área segura do iOS */}
            {temCalculoConfirmado && (
              <div
                className="lg:hidden fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] inset-x-0 z-20 glass pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-2.5 flex items-center justify-between gap-3 shadow-lg"
                style={{ borderTop: "1px solid var(--glass-border)" }}
              >
                <div className="min-w-0" aria-live="polite">
                  <p className="text-[11px] text-ink3 truncate">
                    Seu preço até agora ({labelUnidade})
                  </p>
                  <div className="flex items-baseline gap-2 num">
                    <span className="text-card font-semibold text-ink">
                      <AnimatedNumber
                        value={
                          resultado.precoVitrine || resultado.precoSugerido
                        }
                        format={money}
                      />
                    </span>
                    <span className="text-aux text-amber-800 dark:text-warn font-medium">
                      Mín. {money(resultado.precoMinimo)}
                    </span>
                  </div>
                </div>
                {passo < 5 ? (
                  <button
                    type="button"
                    disabled={Boolean(resultado.erros.taxasLucro)}
                    onClick={() => irParaPasso(5)}
                    className="btn btn-primary auth-neu-btn btn-sm min-h-[36px] shrink-0"
                  >
                    Ver resultado
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSalvarPreco}
                    className="btn btn-primary auth-neu-btn btn-sm min-h-[36px] shrink-0"
                  >
                    Salvar preço
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          /* =================================================================
             VISÃO 2: MEUS PREÇOS
             ================================================================= */
          <div className="space-y-5">
            <h2 className="sr-only">Seus preços salvos</h2>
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
                        trocarAbaModo("calcular");
                      }}
                      className="btn btn-primary auth-neu-btn group"
                    >
                      <Plus
                        className="w-4 h-4 transition-transform duration-200 ease-out group-hover:rotate-90"
                        aria-hidden="true"
                      />
                      <span>Calcular meu primeiro preço</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => carregarExemplo("A")}
                      className="btn btn-secondary auth-neu-btn"
                    >
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Ver um exemplo</span>
                    </button>
                  </div>
                }
              />
            ) : (
              <>
                {/* Busca + filtro rápido por tipo + botão calcular outro */}
                <div className="card auth-neu-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
                    <div className="relative flex-1 max-w-md min-w-0">
                      <Search
                        className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="pc-busca-salvos"
                        type="search"
                        aria-label="Buscar preço salvo pelo nome"
                        value={buscaSalvos}
                        onChange={(e) => setBuscaSalvos(e.target.value)}
                        placeholder="Buscar produto ou serviço..."
                        className="input pl-10"
                      />
                    </div>

                    <div className="inline-flex p-1 rounded-ctl bg-sunken auth-neu-inset self-start sm:self-auto shrink-0">
                      {[
                        { id: "todos", label: "Todos" },
                        { id: "produto", label: "Produtos" },
                        { id: "servico", label: "Serviços" },
                      ].map((f) => {
                        const ativo = filtroTipoSalvos === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            aria-pressed={ativo}
                            onClick={() => setFiltroTipoSalvos(f.id)}
                            className={`px-2.5 min-h-[34px] rounded-ctl text-aux font-medium transition-colors whitespace-nowrap ${
                              ativo
                                ? "bg-surface text-ink font-semibold shadow-sm"
                                : "text-ink2 hover:text-ink"
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      limparFormulario();
                      trocarAbaModo("calcular");
                    }}
                    className="btn btn-primary auth-neu-btn shrink-0 group"
                  >
                    <Plus
                      className="w-4 h-4 transition-transform duration-200 ease-out group-hover:rotate-90"
                      aria-hidden="true"
                    />
                    <span>Calcular novo preço</span>
                  </button>
                </div>

                {precosFiltrados.length === 0 ? (
                  <div className="card auth-neu-card p-8 text-center space-y-3">
                    <p className="text-body text-ink2">
                      Nenhum preço encontrado com esse filtro.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setBuscaSalvos("");
                        setFiltroTipoSalvos("todos");
                      }}
                      className="btn btn-secondary auth-neu-btn btn-sm"
                    >
                      Limpar filtros
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {precosFiltrados.map((item) => (
                        <SavedPriceCard
                          key={item.id}
                          item={item}
                          copiado={copiadoId === item.id}
                          destacado={Boolean(recemSalvoId) && String(item.id) === String(recemSalvoId)}
                          prefersReducedMotion={prefersReducedMotion}
                          onVerDetalhes={setItemDetalhes}
                          onEditar={editarPrecoSalvo}
                          onOrcamento={handleUsarNoOrcamento}
                          onCopiar={handleCopiarValor}
                          onDuplicar={handleDuplicarSalvo}
                          onExcluir={setItemParaExcluir}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Modal de confirmação de exclusão */}
      <Modal
        open={Boolean(itemParaExcluir)}
        onClose={() => setItemParaExcluir(null)}
        title="Excluir preço salvo?"
        subtitle="Esta ação remove o cálculo da sua lista de Meus preços."
      >
        <div className="space-y-4">
          <p className="text-body text-ink2">
            Tem certeza que deseja excluir{" "}
            <strong className="text-ink font-semibold">
              {itemParaExcluir?.nome}
            </strong>
            ?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setItemParaExcluir(null)}
              className="btn btn-secondary auth-neu-btn"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={async () => {
                if (itemParaExcluir) {
                  try {
                    await removerPrecoCerto(itemParaExcluir.id);
                    toast(`"${itemParaExcluir.nome}" foi excluído.`);
                    setItemParaExcluir(null);
                  } catch (err) {
                    toast(err?.message || "Não foi possível excluir este item.", "warn");
                  }
                }
              }}
              className="btn btn-danger auth-neu-btn"
            >
              Sim, excluir
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal de detalhes do preço salvo + compartilhamento (Cliente ou Interno) */}
      <SavedPriceDetailsModal
        item={itemDetalhes}
        open={Boolean(itemDetalhes)}
        onClose={() => setItemDetalhes(null)}
        empresa={data?.company}
        onEditar={editarPrecoSalvo}
        onOrcamento={handleUsarNoOrcamento}
      />
    </div>
  );
}
