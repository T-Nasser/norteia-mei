import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Upload, FileText, Receipt, Search, CheckCircle2, AlertTriangle, X,
  ChevronDown, ChevronUp, Download, Printer, Send, Share2, Copy, ExternalLink,
  Trash2, ArrowRight, ChevronLeft, RotateCcw, Smartphone, Check, HelpCircle,
  Info, Calendar, ArrowUpRight, CopyCheck, Tag,
} from 'lucide-react';
import { StatusChip, EmptyState, Field, Modal, Banner } from '@/components/ui';
import { FixedOrientationBlock } from '@/components/FixedOrientationBlock';
import { SignatureCanvas } from '@/components/SignatureCanvas';
import { ReceiptLivePreview } from '@/components/ReceiptLivePreview';
import { useStore } from '@/data/store';
import { useToast } from '@/components/Toast';
import { fiscalConfig as cfg } from '@/data/fiscalConfig';
import { GUIA_NFSE_CONTENT } from '@/data/guiaNfseContent';
import { readFileText, parseNFSeXML, parseNFSePDF } from '@/lib/parsers';
import { sampleNFSeXML } from '@/data/samples';
import { copyText } from '@/lib/download';
import { maskDoc, maskCNPJ } from '@/lib/cnpj';
import {
  maskMoneyInput, moneyInputFromNumber, parseBRNumber, money, onlyDigits, normalize,
} from '@/lib/format';
import {
  valorPorExtenso, formatarNumeroRecibo, dataPorExtenso, nomeArquivoRecibo,
} from '@/lib/extenso';
import {
  criarDocPdfRecibo, baixarPdfRecibo, gerarFilePdfRecibo, gerarTextoRecibo,
} from '@/lib/pdfRecibo';
import { fmtDate, todayISO, monthKeyOf, yearOf } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function NotasPage({ forceFlow = false }) {
  const {
    data, derived, salvarRecibo, cancelarRecibo, duplicarRecibo, registrarEnvioRecibo,
    salvarNotaImportada, removerNota, salvarCliente, salvarReceita,
  } = useStore();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const novoParam = params.get('novo') === '1' || forceFlow;
  const importarParam = params.get('importar') === '1';
  const servicoParam = params.get('servico');
  const clienteParam = params.get('clienteId');
  const receitaParam = params.get('receitaId');
  const abaParam = params.get('aba');

  // Aba ativa: 'recibos' | 'notas' | 'guia'
  const [abaAtiva, setAbaAtiva] = useState(() => {
    if (abaParam === 'notas' || importarParam) return 'notas';
    if (abaParam === 'guia') return 'guia';
    return 'recibos';
  });

  // Banner informativo da aba recibos (fechável na sessão)
  const [bannerVisivel, setBannerVisivel] = useState(() => {
    return sessionStorage.getItem('norteia_banner_recibo_oculto') !== '1';
  });

  const fecharBanner = () => {
    setBannerVisivel(false);
    sessionStorage.setItem('norteia_banner_recibo_oculto', '1');
  };

  // Filtros da aba de recibos
  const [filtroPeriodo, setFiltroPeriodo] = useState('mes');
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroSituacao, setFiltroSituacao] = useState('todos'); // todos | validos | cancelados
  const [buscaTexto, setBuscaTexto] = useState('');

  // Estados de criação / visualização de recibo
  const [emNovoRecibo, setEmNovoRecibo] = useState(novoParam);
  const [abaMobileNovo, setAbaMobileNovo] = useState('form'); // 'form' | 'previa'
  const [reciboVisualizar, setReciboVisualizar] = useState(null);
  const [reciboParaCancelar, setReciboParaCancelar] = useState(null);
  const [reciboParaEnvio, setReciboParaEnvio] = useState(null);
  const [modalPrecosAberto, setModalPrecosAberto] = useState(false);

  // Estados do formulário de novo recibo
  const [formNumeroCustomizado, setFormNumeroCustomizado] = useState(false);
  const [formNumero, setFormNumero] = useState('');
  const [formData, setFormData] = useState(todayISO());
  const [formClienteId, setFormClienteId] = useState('');
  const [formClienteNome, setFormClienteNome] = useState('');
  const [formClienteDoc, setFormClienteDoc] = useState('');
  const [formClienteTelefone, setFormClienteTelefone] = useState('');
  const [formClienteEmail, setFormClienteEmail] = useState('');
  const [formSalvarNovoCliente, setFormSalvarNovoCliente] = useState(true);
  const [formDescricao, setFormDescricao] = useState('');
  const [formValorStr, setFormValorStr] = useState('');
  const [formFormaPagamento, setFormFormaPagamento] = useState('Pix');
  const [formTipoPagamento, setFormTipoPagamento] = useState('total'); // 'total' | 'parcial'
  const [formSaldoRestanteStr, setFormSaldoRestanteStr] = useState('');
  const [formAssinaturaTipo, setFormAssinaturaTipo] = useState('nome'); // 'nome' | 'desenhada'
  const [formAssinaturaCanvas, setFormAssinaturaCanvas] = useState('');
  const [formPronomeRecebimento, setFormPronomeRecebimento] = useState('recebi'); // 'recebi' | 'recebemos'
  const [formMaisDetalhesAberto, setFormMaisDetalhesAberto] = useState(false);
  const [formRegistrarReceita, setFormRegistrarReceita] = useState(true);
  const [formReceitaVinculadaId, setFormReceitaVinculadaId] = useState(null);
  const [formServicoVinculadoId, setFormServicoVinculadoId] = useState(null);
  const [erroForm, setErroForm] = useState('');

  // Estados da aba de importação de notas
  const [modalImportarNotaAberto, setModalImportarNotaAberto] = useState(importarParam);
  const [filaImportacao, setFilaImportacao] = useState([]);
  const [indiceFila, setIndiceFila] = useState(0);
  const [notaEmRevisao, setNotaEmRevisao] = useState(null);
  const [avisoDuplicidade, setAvisoDuplicidade] = useState(null);
  const [notaParaExcluir, setNotaParaExcluir] = useState(null);
  const [excluirReceitaVinculada, setExcluirReceitaVinculada] = useState(true);

  // Calculando próximo número de recibo sugerido
  const proximoNumeroSugerido = useMemo(() => {
    const recibos = data?.recibos || [];
    if (!recibos.length) return 1;
    const nums = recibos
      .map((r) => parseInt(String(r.numero).replace(/\D/g, ''), 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    return nums.length ? Math.max(...nums) + 1 : 1;
  }, [data?.recibos]);

  // Sincroniza formulário com parâmetros de rota
  useEffect(() => {
    const verId = location.state?.reciboVisualizarId || params.get('ver');
    if (verId && data?.recibos) {
      const r = data.recibos.find((x) => x.id === verId);
      if (r) setReciboVisualizar(r);
    }

    if (novoParam) {
      iniciarNovoRecibo({
        clienteId: clienteParam,
        receitaId: receitaParam,
        servicoId: servicoParam,
      });
    }
    if (importarParam) {
      setAbaAtiva('notas');
      setModalImportarNotaAberto(true);
    }
  }, [novoParam, importarParam, clienteParam, receitaParam, servicoParam, location.state?.reciboVisualizarId, data?.recibos]);

  const iniciarNovoRecibo = ({ clienteId, receitaId, servicoId, dadosIniciais } = {}) => {
    setEmNovoRecibo(true);
    setAbaMobileNovo('form');
    setErroForm('');
    setFormNumeroCustomizado(false);
    setFormNumero(formatarNumeroRecibo(proximoNumeroSugerido));
    setFormData(todayISO());
    setFormFormaPagamento('Pix');
    setFormTipoPagamento('total');
    setFormSaldoRestanteStr('');
    setFormAssinaturaTipo('nome');
    setFormAssinaturaCanvas('');
    setFormPronomeRecebimento('recebi');
    setFormMaisDetalhesAberto(false);
    setFormSalvarNovoCliente(true);

    if (dadosIniciais) {
      setFormClienteNome(dadosIniciais.clienteNome || '');
      setFormClienteDoc(dadosIniciais.clienteDoc || '');
      setFormClienteTelefone(dadosIniciais.clienteTelefone || '');
      setFormClienteEmail(dadosIniciais.clienteEmail || '');
      setFormDescricao(dadosIniciais.descricao || '');
      setFormValorStr(dadosIniciais.valor ? moneyInputFromNumber(dadosIniciais.valor) : '');
      setFormFormaPagamento(dadosIniciais.formaPagamento || 'Pix');
      setFormTipoPagamento(dadosIniciais.tipo || 'total');
      if (dadosIniciais.saldoRestante) {
        setFormSaldoRestanteStr(moneyInputFromNumber(dadosIniciais.saldoRestante));
      }
      setFormAssinaturaTipo(dadosIniciais.assinaturaTipo || 'nome');
      setFormAssinaturaCanvas(dadosIniciais.assinaturaCanvas || '');
      setFormPronomeRecebimento(dadosIniciais.pronomeRecebimento || 'recebi');
      setFormRegistrarReceita(false); // recibos duplicados não duplicam receita por padrão
      return;
    }

    if (receitaId && data?.receitas) {
      const rec = data.receitas.find((r) => r.id === receitaId);
      if (rec) {
        const cli = data.clientes?.find((c) => c.id === rec.clienteId);
        setFormClienteId(rec.clienteId || '');
        setFormClienteNome(cli?.nome || '');
        setFormClienteDoc(cli?.doc ? maskDoc(cli.doc) : '');
        setFormDescricao(rec.descricao || 'Serviços prestados');
        setFormValorStr(moneyInputFromNumber(rec.valor));
        setFormData(rec.data || todayISO());
        const mapaForma = {
          PIX: 'Pix',
          Pix: 'Pix',
          Dinheiro: 'Dinheiro',
          Crédito: 'Cartão de crédito',
          Débito: 'Cartão de débito',
        };
        setFormFormaPagamento(mapaForma[rec.formaPagamento] || 'Pix');
        setFormReceitaVinculadaId(rec.id);
        setFormRegistrarReceita(true);
        return;
      }
    }

    if (servicoId && data?.servicos) {
      const srv = data.servicos.find((s) => s.id === servicoId);
      if (srv) {
        const cli = data.clientes?.find((c) => c.id === srv.clienteId);
        setFormClienteId(srv.clienteId || '');
        setFormClienteNome(cli?.nome || '');
        setFormClienteDoc(cli?.doc ? maskDoc(cli.doc) : '');
        setFormDescricao(srv.titulo || '');
        setFormValorStr(moneyInputFromNumber(srv.valor));
        setFormServicoVinculadoId(srv.id);
        setFormRegistrarReceita(true);
        return;
      }
    }

    if (clienteId && data?.clientes) {
      const cli = data.clientes.find((c) => c.id === clienteId);
      if (cli) {
        setFormClienteId(cli.id);
        setFormClienteNome(cli.nome);
        setFormClienteDoc(cli.doc ? maskDoc(cli.doc) : '');
        setFormClienteTelefone(cli.telefone || '');
        setFormClienteEmail(cli.email || '');
      }
    } else {
      setFormClienteId('');
      setFormClienteNome('');
      setFormClienteDoc('');
      setFormClienteTelefone('');
      setFormClienteEmail('');
    }

    setFormDescricao('');
    setFormValorStr('');
    setFormReceitaVinculadaId(null);
    setFormServicoVinculadoId(null);
    setFormRegistrarReceita(true);
  };

  // Quando escolhe cliente existente no formulário
  const selecionarCliente = (cid) => {
    setFormClienteId(cid);
    if (!cid) return;
    const c = data?.clientes?.find((cli) => cli.id === cid);
    if (c) {
      setFormClienteNome(c.nome);
      setFormClienteDoc(c.doc ? maskDoc(c.doc) : '');
      setFormClienteTelefone(c.telefone || '');
      setFormClienteEmail(c.email || '');
    }
  };

  // Valor numérico em tempo real
  const formValorNum = useMemo(() => parseBRNumber(formValorStr) || 0, [formValorStr]);
  const formSaldoRestanteNum = useMemo(
    () => parseBRNumber(formSaldoRestanteStr) || 0,
    [formSaldoRestanteStr],
  );
  const formValorExtenso = useMemo(() => valorPorExtenso(formValorNum), [formValorNum]);

  // Submissão do formulário de novo recibo
  const handleGerarRecibo = (e) => {
    e.preventDefault();
    setErroForm('');

    if (!formClienteNome.trim()) {
      setErroForm('Informe o nome de quem pagou (cliente).');
      return;
    }
    if (!formDescricao.trim()) {
      setErroForm('Informe o que foi pago (descrição do serviço ou produto).');
      return;
    }
    if (formValorNum <= 0) {
      setErroForm('Informe um valor válido maior que zero.');
      return;
    }

    // Se cliente é novo e marcou para salvar
    let finalClienteId = formClienteId;
    if (!finalClienteId && formSalvarNovoCliente && formClienteNome.trim()) {
      const limpoDoc = onlyDigits(formClienteDoc);
      const novoCli = salvarCliente({
        nome: formClienteNome.trim(),
        doc: limpoDoc,
        tipo: limpoDoc.length > 11 ? 'empresa' : 'pessoa',
        telefone: formClienteTelefone.trim(),
        email: formClienteEmail.trim(),
        cidade: data?.company?.cidade || 'São Paulo',
      });
      finalClienteId = novoCli.id;
    }

    const numeroReciboFinal = formNumero.trim() || formatarNumeroRecibo(proximoNumeroSugerido);

    const novoRecibo = salvarRecibo({
      numero: numeroReciboFinal,
      data: formData || todayISO(),
      clienteId: finalClienteId || null,
      clienteNome: formClienteNome.trim(),
      clienteDoc: onlyDigits(formClienteDoc),
      clienteTelefone: formClienteTelefone.trim(),
      clienteEmail: formClienteEmail.trim(),
      descricao: formDescricao.trim(),
      valor: formValorNum,
      formaPagamento: formFormaPagamento,
      tipo: formTipoPagamento,
      saldoRestante: formTipoPagamento === 'parcial' ? formSaldoRestanteNum : 0,
      assinaturaTipo: formAssinaturaTipo,
      assinaturaCanvas: formAssinaturaCanvas,
      pronomeRecebimento: formPronomeRecebimento,
      registrarReceita: formRegistrarReceita,
      receitaVinculadaId: formReceitaVinculadaId,
      servicoId: formServicoVinculadoId,
      cidade: data?.company?.cidade || 'São Paulo',
    });

    toast(`Recibo #${numeroReciboFinal} gerado com sucesso!`);
    setEmNovoRecibo(false);
    setReciboVisualizar(novoRecibo);
    navigate('/notas', {
      replace: true,
      state: { reciboVisualizarId: novoRecibo?.id },
    });
  };

  /* =========================================================================
     FILTRAGEM DE RECIBOS
     ========================================================================= */
  const recibosFiltrados = useMemo(() => {
    const list = data?.recibos || [];
    const hojeIso = todayISO();
    const anoAtual = yearOf(hojeIso);
    const mesAtual = monthKeyOf(hojeIso);
    const term = normalize(buscaTexto);

    return list.filter((r) => {
      // Período
      if (filtroPeriodo === 'mes' && monthKeyOf(r.data) !== mesAtual) return false;
      if (filtroPeriodo === 'ano' && yearOf(r.data) !== anoAtual) return false;

      // Cliente
      if (filtroCliente) {
        if (r.clienteId !== filtroCliente && r.clienteNome?.toLowerCase() !== filtroCliente.toLowerCase()) {
          return false;
        }
      }

      // Situação
      if (filtroSituacao === 'validos' && r.situacao === 'cancelado') return false;
      if (filtroSituacao === 'cancelados' && r.situacao !== 'cancelado') return false;

      // Busca
      if (term) {
        const str = normalize(
          `${r.numero} ${r.clienteNome || ''} ${r.descricao || ''} ${r.formaPagamento || ''}`,
        );
        if (!str.includes(term)) return false;
      }

      return true;
    });
  }, [data?.recibos, filtroPeriodo, filtroCliente, filtroSituacao, buscaTexto]);

  // Resumo do período
  const totalRecibosValidosPeriodo = useMemo(() => {
    return recibosFiltrados
      .filter((r) => r.situacao !== 'cancelado')
      .reduce((sum, r) => sum + (Number(r.valor) || 0), 0);
  }, [recibosFiltrados]);

  const qtdRecibosValidosPeriodo = useMemo(() => {
    return recibosFiltrados.filter((r) => r.situacao !== 'cancelado').length;
  }, [recibosFiltrados]);

  /* =========================================================================
     IMPORTAÇÃO DE NOTAS FISCAIS (XML e PDF)
     ========================================================================= */
  const handleArquivosDrop = async (files) => {
    if (!files || !files.length) return;
    const fila = [];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const isXml = f.name.toLowerCase().endsWith('.xml') || f.type.includes('xml');
      const isPdf = f.name.toLowerCase().endsWith('.pdf') || f.type.includes('pdf');

      if (!isXml && !isPdf) continue;

      try {
        if (isXml) {
          const text = await readFileText(f);
          const parsed = parseNFSeXML(text);
          fila.push({
            arquivoNome: f.name,
            tipoArquivo: 'xml',
            numero: parsed.numero || '',
            data: parsed.data || todayISO(),
            valor: parsed.valor || 0,
            descricao: parsed.descricao || '',
            clienteNome: parsed.clienteNome || '',
            clienteDoc: parsed.clienteDoc || '',
            registrarReceita: true,
            imagemPura: false,
          });
        } else {
          const parsed = await parseNFSePDF(f);
          fila.push({
            arquivoNome: f.name,
            tipoArquivo: 'pdf',
            numero: parsed.numero || '',
            data: parsed.data || todayISO(),
            valor: parsed.valor || 0,
            descricao: parsed.descricao || '',
            clienteNome: parsed.clienteNome || '',
            clienteDoc: parsed.clienteDoc || '',
            registrarReceita: true,
            imagemPura: Boolean(parsed.imagemPura),
          });
        }
      } catch (err) {
        console.error('Erro ao ler arquivo da nota:', err);
        fila.push({
          arquivoNome: f.name,
          tipoArquivo: isXml ? 'xml' : 'pdf',
          numero: '',
          data: todayISO(),
          valor: 0,
          descricao: '',
          clienteNome: '',
          clienteDoc: '',
          registrarReceita: true,
          imagemPura: true,
          erroLeitura: err.message || 'Erro na leitura do arquivo',
        });
      }
    }

    if (!fila.length) {
      toast('Nenhum arquivo XML ou PDF válido encontrado.');
      return;
    }

    setFilaImportacao(fila);
    setIndiceFila(0);
    prepararRevisaoNota(fila[0]);
  };

  const prepararRevisaoNota = (notaRaw) => {
    // Verifica duplicidade com notas já salvas
    const existente = (data?.notas || []).find(
      (n) => n.numero && n.numero === notaRaw.numero && yearOf(n.data) === yearOf(notaRaw.data),
    );

    if (existente && notaRaw.numero) {
      setAvisoDuplicidade({
        notaExistente: existente,
        notaNova: notaRaw,
      });
    } else {
      setAvisoDuplicidade(null);
    }

    setNotaEmRevisao({
      ...notaRaw,
      valorStr: moneyInputFromNumber(notaRaw.valor || 0),
    });
    setModalImportarNotaAberto(true);
  };

  const confirmarSalvarNota = () => {
    if (!notaEmRevisao) return;
    const valor = parseBRNumber(notaEmRevisao.valorStr) || 0;
    if (!notaEmRevisao.numero.trim()) {
      toast('Informe o número da nota fiscal.');
      return;
    }
    if (valor <= 0) {
      toast('Informe um valor válido para a nota.');
      return;
    }

    // Procura ou cadastra cliente
    let finalClienteId = null;
    if (notaEmRevisao.clienteNome.trim()) {
      const cliExistente = (data?.clientes || []).find(
        (c) =>
          (notaEmRevisao.clienteDoc && onlyDigits(c.doc) === onlyDigits(notaEmRevisao.clienteDoc)) ||
          c.nome.toLowerCase() === notaEmRevisao.clienteNome.trim().toLowerCase(),
      );
      if (cliExistente) {
        finalClienteId = cliExistente.id;
      } else {
        const limpoDoc = onlyDigits(notaEmRevisao.clienteDoc);
        const novoCli = salvarCliente({
          nome: notaEmRevisao.clienteNome.trim(),
          doc: limpoDoc,
          tipo: limpoDoc.length > 11 ? 'empresa' : 'pessoa',
          cidade: data?.company?.cidade || 'São Paulo',
        });
        finalClienteId = novoCli.id;
      }
    }

    salvarNotaImportada({
      nota: {
        id: avisoDuplicidade ? avisoDuplicidade.notaExistente.id : undefined,
        numero: notaEmRevisao.numero.trim(),
        data: notaEmRevisao.data || todayISO(),
        valor,
        descricao: notaEmRevisao.descricao.trim() || `Nota fiscal #${notaEmRevisao.numero.trim()}`,
        clienteId: finalClienteId,
        origemRegistro: notaEmRevisao.tipoArquivo === 'pdf' ? 'pdf' : 'xml',
        arquivoNome: notaEmRevisao.arquivoNome,
      },
      registrarReceita: notaEmRevisao.registrarReceita,
    });

    toast(
      avisoDuplicidade
        ? `Nota #${notaEmRevisao.numero} atualizada com sucesso.`
        : `Nota #${notaEmRevisao.numero} importada com sucesso!`,
    );

    // Próximo arquivo da fila ou fecha
    const proxIndice = indiceFila + 1;
    if (proxIndice < filaImportacao.length) {
      setIndiceFila(proxIndice);
      prepararRevisaoNota(filaImportacao[proxIndice]);
    } else {
      setFilaImportacao([]);
      setNotaEmRevisao(null);
      setAvisoDuplicidade(null);
      setModalImportarNotaAberto(false);
      setAbaAtiva('notas');
    }
  };

  /* =========================================================================
     ENVIO ASSISTIDO (WHATSAPP E E-MAIL)
     ========================================================================= */
  const handleEnviarWhatsApp = async (recibo) => {
    const telefone = onlyDigits(recibo.clienteTelefone || '');
    const perfil = data?.company;
    const nomeEmissor = perfil?.nomeFantasia || perfil?.nome || 'Norteia MEI';
    const msg = `Olá, ${recibo.clienteNome}! Segue o recibo nº ${formatarNumeroRecibo(recibo.numero)} referente a ${recibo.descricao}, no valor de ${money(recibo.valor)}. Obrigado pela preferência! — ${nomeEmissor}`;

    // Tenta compartilhamento nativo com arquivo (mobile moderno)
    try {
      const file = gerarFilePdfRecibo(recibo, perfil);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Recibo #${formatarNumeroRecibo(recibo.numero)}`,
          text: msg,
        });
        registrarEnvioRecibo(recibo.id, 'whatsapp');
        toast('Recibo compartilhado por WhatsApp.');
        if (reciboVisualizar?.id === recibo.id) {
          setReciboVisualizar((r) => ({
            ...r,
            envio: { tipo: 'whatsapp', dataHora: new Date().toISOString() },
          }));
        }
        return;
      }
    } catch (err) {
      // Ignora cancelamento do usuário
      if (err.name === 'AbortError') return;
      console.warn('Share de arquivo não suportado, abrindo fluxo assistido:', err);
    }

    // Fluxo assistido: baixa PDF e abre conversa
    baixarPdfRecibo(recibo, perfil);
    registrarEnvioRecibo(recibo.id, 'whatsapp');

    const urlWa = telefone
      ? `https://wa.me/55${telefone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;

    window.open(urlWa, '_blank', 'noopener,noreferrer');
    toast('PDF do recibo baixado! Basta anexá-lo na conversa do WhatsApp que foi aberta.');

    if (reciboVisualizar?.id === recibo.id) {
      setReciboVisualizar((r) => ({
        ...r,
        envio: { tipo: 'whatsapp', dataHora: new Date().toISOString() },
      }));
    }
  };

  const handleEnviarEmail = (recibo) => {
    const perfil = data?.company;
    const nomeEmissor = perfil?.nomeFantasia || perfil?.nome || 'Norteia MEI';
    const assunto = `Recibo nº ${formatarNumeroRecibo(recibo.numero)} - ${nomeEmissor}`;
    const corpo = gerarTextoRecibo(recibo, perfil);

    baixarPdfRecibo(recibo, perfil);
    registrarEnvioRecibo(recibo.id, 'email');

    const mailto = `mailto:${encodeURIComponent(recibo.clienteEmail || '')}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.location.href = mailto;
    toast('PDF baixado! Anexe o arquivo no seu cliente de e-mail.');

    if (reciboVisualizar?.id === recibo.id) {
      setReciboVisualizar((r) => ({
        ...r,
        envio: { tipo: 'email', dataHora: new Date().toISOString() },
      }));
    }
  };

  /* =========================================================================
     RENDERIZAÇÃO DO FORMULÁRIO DE NOVO RECIBO (2 COLUNAS)
     ========================================================================= */
  if (emNovoRecibo) {
    return (
      <div className="w-full max-w-6xl mx-auto space-y-6">
        {/* Barra superior de voltar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setEmNovoRecibo(false);
              navigate('/notas', { replace: true });
            }}
            className="btn btn-link text-body inline-flex items-center gap-1.5"
          >
            <ChevronLeft className="w-4 h-4" /> Voltar para lista de recibos
          </button>
          <span className="text-aux text-ink3 font-medium">Recibo nº {formNumero}</span>
        </div>

        {/* Abas mobile para alternar entre preencher e prévia */}
        <div className="lg:hidden flex border-b border-line">
          <button
            type="button"
            onClick={() => setAbaMobileNovo('form')}
            className={`flex-1 py-2.5 text-body font-semibold text-center border-b-2 transition-colors ${
              abaMobileNovo === 'form'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink3'
            }`}
          >
            Preencher dados
          </button>
          <button
            type="button"
            onClick={() => setAbaMobileNovo('previa')}
            className={`flex-1 py-2.5 text-body font-semibold text-center border-b-2 transition-colors ${
              abaMobileNovo === 'previa'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink3'
            }`}
          >
            Pré-visualização
          </button>
        </div>

        {/* Grade de 2 colunas no desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Coluna 1: Formulário (7 colunas) */}
          <div
            className={`lg:col-span-7 card p-6 sm:p-7 space-y-6 ${
              abaMobileNovo === 'previa' ? 'hidden lg:block' : 'block'
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-card font-semibold text-ink">Novo recibo de venda</h1>
                <div className="flex items-center gap-1.5 text-aux text-ink2">
                  <span>Recibo nº</span>
                  {!formNumeroCustomizado ? (
                    <>
                      <strong className="text-ink font-bold num">{formNumero}</strong>
                      <button
                        type="button"
                        onClick={() => setFormNumeroCustomizado(true)}
                        className="btn btn-link text-aux text-accent ml-1"
                      >
                        Alterar número
                      </button>
                    </>
                  ) : (
                    <input
                      type="text"
                      value={formNumero}
                      onChange={(e) => setFormNumero(e.target.value)}
                      className="input num w-24 py-1 px-2 text-aux"
                      placeholder="0001"
                    />
                  )}
                </div>
              </div>
              {formNumeroCustomizado && (
                <p className="text-[12px] text-ink3 mt-1.5 bg-sunken/60 p-2 rounded">
                  A numeração sequencial ajuda na sua organização. Só altere se você já usa outra sequência.
                </p>
              )}
            </div>

            <form onSubmit={handleGerarRecibo} className="space-y-5">
              {/* Quem pagou (obrigatório) com marcador RECEBI / RECEBEMOS */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="rec-cliente-nome" className="label font-medium text-ink">
                    Quem pagou (cliente ou pagador) *
                  </label>
                  {/* Marcador Recebi / Recebemos */}
                  <div className="inline-flex items-center rounded-ctl bg-sunken p-0.5 border border-line text-aux">
                    <button
                      type="button"
                      onClick={() => setFormPronomeRecebimento('recebi')}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                        formPronomeRecebimento === 'recebi'
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-ink3 hover:text-ink'
                      }`}
                    >
                      RECEBI
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormPronomeRecebimento('recebemos')}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                        formPronomeRecebimento === 'recebemos'
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-ink3 hover:text-ink'
                      }`}
                    >
                      RECEBEMOS
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <input
                    id="rec-cliente-nome"
                    value={formClienteNome}
                    onChange={(e) => {
                      setFormClienteNome(e.target.value);
                      setFormClienteId('');
                    }}
                    placeholder="Nome completo ou razão social de quem pagou"
                    className="input"
                    required
                  />

                  {/* Sugestões de clientes existentes */}
                  {data?.clientes?.length > 0 && !formClienteId && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-aux text-ink3">Clientes cadastrados:</span>
                      {data.clientes.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => selecionarCliente(c.id)}
                          className="text-aux px-2 py-0.5 rounded-full bg-sunken hover:bg-line text-ink transition-colors"
                        >
                          {c.nome}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Opção de salvar cliente se não estiver cadastrado */}
                {!formClienteId && formClienteNome.trim() && (
                  <label className="flex items-center gap-2 text-aux text-ink2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formSalvarNovoCliente}
                      onChange={(e) => setFormSalvarNovoCliente(e.target.checked)}
                      className="rounded accent-accent"
                    />
                    <span>Salvar este cliente nos meus cadastros</span>
                  </label>
                )}
              </div>

              {/* O que foi pago (obrigatório) */}
              <Field label="O que foi pago (descrição do serviço ou produto) *" htmlFor="rec-desc">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-aux text-ink3">Descreva o trabalho realizado</span>
                    {data?.precosSalvos?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setModalPrecosAberto(true)}
                        className="btn btn-link text-aux text-accent inline-flex items-center gap-1"
                      >
                        <Tag className="w-3.5 h-3.5" /> Escolher de Meus preços
                      </button>
                    )}
                  </div>
                  <input
                    id="rec-desc"
                    value={formDescricao}
                    onChange={(e) => setFormDescricao(e.target.value)}
                    placeholder="Ex.: Manutenção elétrica residencial / 10 bolos de pote"
                    className="input"
                    required
                  />
                </div>
              </Field>

              {/* Valor e Data */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Valor recebido (R$) *" htmlFor="rec-val">
                  <input
                    id="rec-val"
                    inputMode="numeric"
                    value={formValorStr}
                    onChange={(e) => setFormValorStr(maskMoneyInput(e.target.value))}
                    placeholder="0,00"
                    className="input num font-semibold text-lg"
                    required
                  />
                  {/* Valor por extenso automático e não editável */}
                  <div className="rounded-ctl bg-sunken/60 px-3 py-2 mt-2">
                    <span className="text-[11px] uppercase tracking-wider text-ink3 font-medium block">
                      Valor por extenso (automático):
                    </span>
                    <p className="text-aux text-ink font-medium capitalize-first mt-0.5">
                      {formValorExtenso || 'zero reais'}
                    </p>
                  </div>
                </Field>

                <Field label="Data do recebimento *" htmlFor="rec-data">
                  <input
                    id="rec-data"
                    type="date"
                    value={formData}
                    onChange={(e) => setFormData(e.target.value)}
                    className="input num"
                    required
                  />
                  <p className="text-aux text-ink3 mt-1.5">
                    Geralmente a data de hoje ou do pagamento.
                  </p>
                </Field>
              </div>

              {/* Seção retrátil: Mais detalhes (opcional) */}
              <div className="border border-line rounded-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setFormMaisDetalhesAberto((v) => !v)}
                  className="w-full px-4 py-3 bg-sunken/50 hover:bg-sunken flex items-center justify-between text-body font-medium text-ink transition-colors"
                >
                  <span>Mais detalhes (CPF/CNPJ, forma de pagamento, assinatura...)</span>
                  {formMaisDetalhesAberto ? (
                    <ChevronUp className="w-4 h-4 text-ink3" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ink3" />
                  )}
                </button>

                {formMaisDetalhesAberto && (
                  <div className="p-4 sm:p-5 space-y-4 border-t border-line bg-page/50">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="CPF ou CNPJ de quem pagou" htmlFor="rec-doc" optional>
                        <input
                          id="rec-doc"
                          value={formClienteDoc}
                          onChange={(e) => setFormClienteDoc(maskDoc(e.target.value))}
                          placeholder="000.000.000-00 ou CNPJ"
                          className="input num"
                        />
                      </Field>

                      <Field label="Forma de pagamento" htmlFor="rec-forma">
                        <select
                          id="rec-forma"
                          value={formFormaPagamento}
                          onChange={(e) => setFormFormaPagamento(e.target.value)}
                          className="input"
                        >
                          <option value="Pix">Pix</option>
                          <option value="Dinheiro">Dinheiro</option>
                          <option value="Cartão de crédito">Cartão de crédito</option>
                          <option value="Cartão de débito">Cartão de débito</option>
                          <option value="Transferência / TED">Transferência / TED</option>
                          <option value="Boleto">Boleto bancário</option>
                          <option value="Outro">Outro</option>
                        </select>
                      </Field>
                    </div>

                    {/* Tipo de pagamento: Total vs Entrada/Parcial */}
                    <div className="space-y-3 pt-2">
                      <span className="text-body font-medium text-ink block">Condição de pagamento</span>
                      <div className="grid grid-cols-2 gap-3">
                        <label
                          className={`p-3 rounded-ctl border text-center cursor-pointer transition-colors ${
                            formTipoPagamento === 'total'
                              ? 'border-accent bg-accent-soft/40 text-ink font-semibold'
                              : 'border-line bg-sunken/40 text-ink2'
                          }`}
                        >
                          <input
                            type="radio"
                            name="tipoPagamento"
                            value="total"
                            checked={formTipoPagamento === 'total'}
                            onChange={() => setFormTipoPagamento('total')}
                            className="sr-only"
                          />
                          Pagamento total (quitação)
                        </label>

                        <label
                          className={`p-3 rounded-ctl border text-center cursor-pointer transition-colors ${
                            formTipoPagamento === 'parcial'
                              ? 'border-accent bg-accent-soft/40 text-ink font-semibold'
                              : 'border-line bg-sunken/40 text-ink2'
                          }`}
                        >
                          <input
                            type="radio"
                            name="tipoPagamento"
                            value="parcial"
                            checked={formTipoPagamento === 'parcial'}
                            onChange={() => setFormTipoPagamento('parcial')}
                            className="sr-only"
                          />
                          Entrada / Parcial
                        </label>
                      </div>

                      {formTipoPagamento === 'parcial' && (
                        <Field label="Saldo restante a pagar (R$)" htmlFor="rec-saldo">
                          <input
                            id="rec-saldo"
                            inputMode="numeric"
                            value={formSaldoRestanteStr}
                            onChange={(e) => setFormSaldoRestanteStr(maskMoneyInput(e.target.value))}
                            placeholder="0,00"
                            className="input num font-semibold"
                          />
                        </Field>
                      )}
                    </div>

                    {/* Contato do pagador */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <Field label="WhatsApp / Telefone de quem pagou" htmlFor="rec-tel" optional>
                        <input
                          id="rec-tel"
                          type="tel"
                          value={formClienteTelefone}
                          onChange={(e) => setFormClienteTelefone(e.target.value)}
                          placeholder="(11) 98765-4321"
                          className="input num"
                        />
                      </Field>

                      <Field label="E-mail de quem pagou" htmlFor="rec-email" optional>
                        <input
                          id="rec-email"
                          type="email"
                          value={formClienteEmail}
                          onChange={(e) => setFormClienteEmail(e.target.value)}
                          placeholder="cliente@exemplo.com"
                          className="input"
                        />
                      </Field>
                    </div>

                    {/* Assinatura do Emissor */}
                    <div className="space-y-3 pt-3 border-t border-line">
                      <div className="flex items-center justify-between">
                        <span className="text-body font-medium text-ink">Assinatura no recibo</span>
                        <div className="flex items-center gap-2 text-aux">
                          <button
                            type="button"
                            onClick={() => setFormAssinaturaTipo('nome')}
                            className={`px-2.5 py-1 rounded transition-colors ${
                              formAssinaturaTipo === 'nome'
                                ? 'bg-accent text-white font-semibold'
                                : 'text-ink3 hover:text-ink'
                            }`}
                          >
                            Nome impresso
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormAssinaturaTipo('desenhada')}
                            className={`px-2.5 py-1 rounded transition-colors ${
                              formAssinaturaTipo === 'desenhada'
                                ? 'bg-accent text-white font-semibold'
                                : 'text-ink3 hover:text-ink'
                            }`}
                          >
                            Desenhar assinatura
                          </button>
                        </div>
                      </div>

                      {formAssinaturaTipo === 'nome' ? (
                        <p className="text-aux text-ink3 bg-sunken/50 p-3 rounded-ctl">
                          O recibo será gerado com o nome impresso da sua empresa (
                          <strong>{data?.company?.nomeFantasia || data?.company?.nome || 'Minha Empresa'}</strong>
                          ) sobre a linha de assinatura.
                        </p>
                      ) : (
                        <SignatureCanvas
                          value={formAssinaturaCanvas}
                          onChange={setFormAssinaturaCanvas}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Checkbox: Registrar como receita no controle financeiro */}
              <div className="p-3.5 rounded-ctl bg-sunken/60 border border-line">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formRegistrarReceita}
                    disabled={Boolean(formReceitaVinculadaId)}
                    onChange={(e) => setFormRegistrarReceita(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded accent-accent"
                  />
                  <div className="text-aux text-ink2">
                    <strong className="text-ink font-semibold">
                      Registrar este valor como receita no meu controle financeiro ({money(formValorNum)})
                    </strong>
                    <p className="mt-0.5 text-ink3">
                      {formReceitaVinculadaId
                        ? 'Vinculado à receita já existente no seu controle.'
                        : 'Lança automaticamente nas suas receitas e atualiza o termômetro do limite anual do MEI.'}
                    </p>
                  </div>
                </label>
              </div>

              {erroForm && (
                <p role="alert" className="text-aux text-risk font-medium">
                  {erroForm}
                </p>
              )}

              {/* Botão de gerar recibo */}
              <div className="flex items-center justify-between pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setEmNovoRecibo(false)}
                  className="btn btn-secondary"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary min-w-[160px]">
                  <Check className="w-4 h-4" />
                  <span>Gerar recibo</span>
                </button>
              </div>
            </form>
          </div>

          {/* Coluna 2: Prévia em tempo real (5 colunas no desktop) */}
          <div
            className={`lg:col-span-5 sticky top-24 space-y-3 ${
              abaMobileNovo === 'form' ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="flex items-center justify-between text-aux text-ink2 px-1">
              <span className="font-semibold uppercase tracking-wider">Pré-visualização do recibo</span>
              <span className="text-ink3">Atualiza em tempo real</span>
            </div>

            <ReceiptLivePreview
              numero={formNumero}
              data={formData}
              clienteNome={formClienteNome}
              clienteDoc={formClienteDoc}
              descricao={formDescricao}
              valor={formValorNum}
              valorExtenso={formValorExtenso}
              formaPagamento={formFormaPagamento}
              tipoPagamento={formTipoPagamento}
              saldoRestante={formSaldoRestanteNum}
              assinaturaTipo={formAssinaturaTipo}
              assinaturaCanvas={formAssinaturaCanvas}
              pronomeRecebimento={formPronomeRecebimento}
              company={data?.company}
            />

            <p className="text-[12px] text-ink3 text-center pt-1">
              O PDF gerado ocupa a metade superior de uma folha A4 em branco, ideal para impressão ou envio digital.
            </p>
          </div>
        </div>

        {/* Modal para escolher itens de Preço Certo */}
        {modalPrecosAberto && (
          <Modal
            open={modalPrecosAberto}
            onClose={() => setModalPrecosAberto(false)}
            title="Escolher de Meus Preços"
            subtitle="Puxe um produto ou serviço cadastrado para preencher descrição e valor"
            maxWidth="max-w-md"
          >
            <div className="space-y-3">
              {(data?.precosSalvos || []).map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    setFormDescricao(p.nome);
                    setFormValorStr(moneyInputFromNumber(p.precoSugerido));
                    setModalPrecosAberto(false);
                    toast(`"${p.nome}" selecionado com valor de ${money(p.precoSugerido)}.`);
                  }}
                  className="card card-hover p-3 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <p className="text-body font-semibold text-ink">{p.nome}</p>
                    <p className="text-aux text-ink3">{p.tipo === 'servico' ? 'Serviço' : 'Produto'}</p>
                  </div>
                  <span className="text-body font-bold text-ink num">{money(p.precoSugerido)}</span>
                </div>
              ))}
            </div>
          </Modal>
        )}
      </div>
    );
  }

  /* =========================================================================
     PÁGINA PRINCIPAL: RECIBOS E NOTAS
     ========================================================================= */
  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      {/* Cabeçalho da página */}
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-page font-semibold text-ink mt-0.5">Recibos e notas</h1>
          <p className="text-body text-ink2 mt-1">
            Comprove o que você recebeu e organize suas notas fiscais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFilaImportacao([]);
              setNotaEmRevisao(null);
              setModalImportarNotaAberto(true);
            }}
            className="btn btn-secondary"
          >
            <Upload className="w-4 h-4 text-accent" />
            <span>Importar nota</span>
          </button>

          <button
            type="button"
            onClick={() => iniciarNovoRecibo()}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Novo recibo</span>
          </button>
        </div>
      </motion.div>

      {/* Navegação entre as 3 abas */}
      <motion.div variants={rise} className="border-b border-line flex items-center gap-2 overflow-x-auto scroll-thin">
        {[
          { id: 'recibos', label: 'Recibos', count: data?.recibos?.length },
          { id: 'notas', label: 'Notas importadas', count: data?.notas?.length },
          { id: 'guia', label: 'Guia NFS-e', badge: 'Gratuito' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setAbaAtiva(tab.id)}
            className={`py-3 px-4 text-body font-semibold border-b-2 whitespace-nowrap inline-flex items-center gap-2 transition-colors ${
              abaAtiva === tab.id
                ? 'border-accent text-accent'
                : 'border-transparent text-ink3 hover:text-ink'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="num text-xs px-2 py-0.5 rounded-full bg-sunken text-ink2">
                {tab.count}
              </span>
            )}
            {tab.badge && (
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-pos-soft text-pos">
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </motion.div>

      {/* =====================================================================
          ABA 1: RECIBOS
         ===================================================================== */}
      {abaAtiva === 'recibos' && (
        <motion.div variants={rise} className="space-y-6">
          {/* Banner informativo */}
          {bannerVisivel && (
            <div className="relative rounded-card border border-accent/30 bg-accent-soft/30 p-4 sm:p-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-body text-ink">
                    <strong>O recibo comprova que você recebeu</strong>, mas não substitui a nota fiscal quando ela é obrigatória (ex.: venda para empresa). Para empresas, emita a nota no app oficial.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAbaAtiva('guia')}
                    className="btn btn-link text-aux text-accent inline-flex items-center gap-1 font-semibold"
                  >
                    Ver guia de emissão gratuita da NFS-e →
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={fecharBanner}
                aria-label="Fechar aviso"
                className="text-ink3 hover:text-ink p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Card de resumo rápido */}
          <div className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="label-caps">Resumo de recibos emitidos ({filtroPeriodo === 'mes' ? 'este mês' : filtroPeriodo === 'ano' ? 'este ano' : 'todo o período'})</p>
              <div className="flex items-baseline gap-3">
                <span className="text-stat font-bold text-ink num">{money(totalRecibosValidosPeriodo)}</span>
                <span className="text-aux text-ink3">
                  ({qtdRecibosValidosPeriodo} {qtdRecibosValidosPeriodo === 1 ? 'recibo válido' : 'recibos válidos'})
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => iniciarNovoRecibo()}
              className="btn btn-primary shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Novo recibo</span>
            </button>
          </div>

          {/* Filtros e Busca */}
          <div className="card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Field label="Período" htmlFor="flt-rec-per">
              <select
                id="flt-rec-per"
                value={filtroPeriodo}
                onChange={(e) => setFiltroPeriodo(e.target.value)}
                className="input"
              >
                <option value="mes">Este mês</option>
                <option value="ano">Este ano</option>
                <option value="todos">Todo o histórico</option>
              </select>
            </Field>

            <Field label="Cliente" htmlFor="flt-rec-cli">
              <select
                id="flt-rec-cli"
                value={filtroCliente}
                onChange={(e) => setFiltroCliente(e.target.value)}
                className="input"
              >
                <option value="">Todos os clientes</option>
                {data?.clientes?.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </Field>

            <Field label="Situação" htmlFor="flt-rec-sit">
              <select
                id="flt-rec-sit"
                value={filtroSituacao}
                onChange={(e) => setFiltroSituacao(e.target.value)}
                className="input"
              >
                <option value="todos">Todas as situações</option>
                <option value="validos">Válidos</option>
                <option value="cancelados">Cancelados</option>
              </select>
            </Field>

            <Field label="Buscar" htmlFor="flt-rec-busca">
              <div className="relative">
                <Search className="w-4 h-4 text-ink3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="flt-rec-busca"
                  type="search"
                  value={buscaTexto}
                  onChange={(e) => setBuscaTexto(e.target.value)}
                  placeholder="Cliente, descrição ou nº"
                  className="input pl-9"
                />
              </div>
            </Field>
          </div>

          {/* Lista ou Estado Vazio */}
          {recibosFiltrados.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="Você ainda não emitiu nenhum recibo neste período"
              description="Recibos são a forma mais simples de comprovar pagamentos recebidos de pessoas físicas e manter seu controle em dia."
              action={
                <button
                  type="button"
                  onClick={() => iniciarNovoRecibo()}
                  className="btn btn-primary"
                >
                  <Plus className="w-4 h-4" /> Emitir meu primeiro recibo
                </button>
              }
            />
          ) : (
            <div className="card p-4 sm:p-6 space-y-4">
              {/* Tabela Desktop */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-aux text-ink3">
                      <th className="py-2.5 pr-3 font-medium">Número</th>
                      <th className="py-2.5 px-3 font-medium">Data</th>
                      <th className="py-2.5 px-3 font-medium">Quem pagou</th>
                      <th className="py-2.5 px-3 font-medium">O que foi pago</th>
                      <th className="py-2.5 px-3 font-medium text-right">Valor</th>
                      <th className="py-2.5 px-3 font-medium">Situação</th>
                      <th className="py-2.5 px-3 font-medium">Envio</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-body">
                    {recibosFiltrados.map((r) => {
                      const isCancelado = r.situacao === 'cancelado';
                      return (
                        <tr key={r.id} className="hover:bg-sunken/50 transition-colors">
                          <td className="py-3.5 pr-3 font-bold text-ink num">
                            #{formatarNumeroRecibo(r.numero)}
                          </td>
                          <td className="py-3.5 px-3 text-ink2 num">{fmtDate(r.data)}</td>
                          <td className="py-3.5 px-3 font-semibold text-ink">
                            {r.clienteNome || 'Cliente'}
                          </td>
                          <td className="py-3.5 px-3 text-ink2 max-w-xs truncate" title={r.descricao}>
                            {r.descricao}
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-ink num">
                            {money(r.valor)}
                          </td>
                          <td className="py-3.5 px-3">
                            {isCancelado ? (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-500/15 text-red-500"
                                title={r.motivoCancelamento || 'Cancelado'}
                              >
                                Cancelado
                              </span>
                            ) : (
                              <StatusChip tone="pos">Válido</StatusChip>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-aux">
                            {r.envio?.tipo === 'whatsapp' ? (
                              <span className="text-pos font-medium">WhatsApp</span>
                            ) : r.envio?.tipo === 'email' ? (
                              <span className="text-accent font-medium">E-mail</span>
                            ) : (
                              <span className="text-ink3">Não enviado</span>
                            )}
                          </td>
                          <td className="py-3.5 pl-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setReciboVisualizar(r)}
                                className="btn btn-secondary btn-sm"
                                title="Abrir e opções de envio"
                              >
                                Abrir
                              </button>
                              <button
                                type="button"
                                onClick={() => baixarPdfRecibo(r, data?.company)}
                                aria-label="Baixar PDF"
                                title="Baixar PDF"
                                className="p-1.5 text-ink3 hover:text-ink rounded"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => iniciarNovoRecibo({ dadosIniciais: r })}
                                aria-label="Duplicar recibo"
                                title="Duplicar recibo"
                                className="p-1.5 text-ink3 hover:text-ink rounded"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              {!isCancelado && (
                                <button
                                  type="button"
                                  onClick={() => setReciboParaCancelar(r)}
                                  aria-label="Cancelar recibo"
                                  title="Cancelar recibo"
                                  className="p-1.5 text-ink3 hover:text-risk rounded"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Cartões no Celular */}
              <div className="md:hidden space-y-3">
                {recibosFiltrados.map((r) => {
                  const isCancelado = r.situacao === 'cancelado';
                  return (
                    <div key={r.id} className="rounded-card bg-sunken/60 p-4 space-y-3 border border-line">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink num">
                          Recibo #{formatarNumeroRecibo(r.numero)}
                        </span>
                        {isCancelado ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-500/15 text-red-500">
                            Cancelado
                          </span>
                        ) : (
                          <StatusChip tone="pos">Válido</StatusChip>
                        )}
                      </div>

                      <div>
                        <p className="text-body font-semibold text-ink">{r.clienteNome || 'Cliente'}</p>
                        <p className="text-aux text-ink2">{r.descricao}</p>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-line/60">
                        <div className="text-aux text-ink3 num">
                          <span>{fmtDate(r.data)}</span>
                          {r.envio?.tipo && (
                            <span className="ml-2 font-medium text-ink2">
                              · {r.envio.tipo === 'whatsapp' ? 'WhatsApp' : 'E-mail'}
                            </span>
                          )}
                        </div>
                        <strong className="text-body font-bold text-ink num">{money(r.valor)}</strong>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-line/60">
                        <button
                          type="button"
                          onClick={() => setReciboVisualizar(r)}
                          className="btn btn-secondary btn-sm flex-1"
                        >
                          Visualizar
                        </button>
                        <button
                          type="button"
                          onClick={() => baixarPdfRecibo(r, data?.company)}
                          className="btn btn-secondary btn-sm"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                        {!isCancelado && (
                          <button
                            type="button"
                            onClick={() => setReciboParaCancelar(r)}
                            className="btn btn-ghost btn-sm text-risk"
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* =====================================================================
          ABA 2: NOTAS IMPORTADAS
         ===================================================================== */}
      {abaAtiva === 'notas' && (
        <motion.div variants={rise} className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 card p-5">
            <div>
              <h2 className="text-card font-semibold text-ink">Notas fiscais importadas (XML e PDF)</h2>
              <p className="text-aux text-ink2 mt-0.5">
                Organize suas notas de serviço emitidas no emissor do governo para atualizar o seu limite e alimentar o controle.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFilaImportacao([]);
                setNotaEmRevisao(null);
                setModalImportarNotaAberto(true);
              }}
              className="btn btn-primary shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>Importar nota</span>
            </button>
          </div>

          {(data?.notas || []).length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Nenhuma nota fiscal importada ainda"
              description="Quando você emitir notas de serviço no aplicativo ou site oficial do governo, salve o arquivo XML ou PDF e importe aqui."
              action={
                <button
                  type="button"
                  onClick={() => setModalImportarNotaAberto(true)}
                  className="btn btn-primary"
                >
                  <Upload className="w-4 h-4" /> Importar minha primeira nota
                </button>
              }
            />
          ) : (
            <div className="card p-4 sm:p-6 space-y-4">
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-aux text-ink3">
                      <th className="py-2.5 pr-3 font-medium">Número</th>
                      <th className="py-2.5 px-3 font-medium">Data</th>
                      <th className="py-2.5 px-3 font-medium">Tomador (Cliente)</th>
                      <th className="py-2.5 px-3 font-medium">Descrição</th>
                      <th className="py-2.5 px-3 font-medium text-right">Valor</th>
                      <th className="py-2.5 px-3 font-medium">Origem</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-body">
                    {data.notas.map((n) => (
                      <tr key={n.id} className="hover:bg-sunken/50">
                        <td className="py-3.5 pr-3 font-bold text-ink num">#{n.numero}</td>
                        <td className="py-3.5 px-3 text-ink2 num">{fmtDate(n.data)}</td>
                        <td className="py-3.5 px-3 text-ink font-semibold">
                          {derived?.clienteById?.[n.clienteId]?.nome || 'Cliente'}
                        </td>
                        <td className="py-3.5 px-3 text-ink2 max-w-xs truncate">{n.descricao}</td>
                        <td className="py-3.5 px-3 text-right font-bold text-ink num">{money(n.valor)}</td>
                        <td className="py-3.5 px-3">
                          <StatusChip tone="pos">
                            Emitida {n.origemRegistro === 'pdf' ? '(PDF)' : '(XML)'}
                          </StatusChip>
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => setNotaParaExcluir(n)}
                            className="btn btn-link text-aux text-risk"
                          >
                            Excluir
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile */}
              <div className="md:hidden space-y-3">
                {data.notas.map((n) => (
                  <div key={n.id} className="rounded-card bg-sunken/60 p-4 space-y-2 border border-line">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ink num">Nota #{n.numero}</span>
                      <StatusChip tone="pos">
                        Emitida {n.origemRegistro === 'pdf' ? '(PDF)' : '(XML)'}
                      </StatusChip>
                    </div>
                    <p className="text-body font-semibold text-ink">
                      {derived?.clienteById?.[n.clienteId]?.nome || 'Cliente'} · {n.descricao}
                    </p>
                    <div className="flex items-center justify-between text-aux text-ink2 num pt-1 border-t border-line/60">
                      <span>{fmtDate(n.data)}</span>
                      <strong className="text-ink font-bold">{money(n.valor)}</strong>
                    </div>
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => setNotaParaExcluir(n)}
                        className="btn btn-ghost btn-sm text-risk"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* =====================================================================
          ABA 3: GUIA NFS-E
         ===================================================================== */}
      {abaAtiva === 'guia' && (
        <motion.div variants={rise} className="space-y-6">
          {/* Faixa introdutória */}
          <div className="card p-6 sm:p-7 space-y-3">
            <div className="flex items-center gap-2 text-pos font-semibold text-aux">
              <CheckCircle2 className="w-4 h-4" />
              <span>Emissão 100% gratuita no App Oficial do Governo</span>
            </div>
            <h2 className="text-page font-bold text-ink">
              Como emitir nota fiscal de serviço (NFS-e) no app oficial
            </h2>
            <p className="text-body text-ink2 max-w-2xl leading-relaxed">
              O MEI não precisa pagar nada nem comprar certificado digital para emitir NFS-e. O governo disponibiliza o portal web e o aplicativo NFS-e Mobile para Android e iPhone. Siga os passos abaixo:
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={GUIA_NFSE_CONTENT.linksOficiais.emissorNacional.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <span>{GUIA_NFSE_CONTENT.linksOficiais.emissorNacional.label}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <a
                href={GUIA_NFSE_CONTENT.linksOficiais.passoAPassoMei.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <span>{GUIA_NFSE_CONTENT.linksOficiais.passoAPassoMei.label}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Destaques (preciso emitir? é de graça?) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GUIA_NFSE_CONTENT.destaques.map((d) => (
              <div key={d.id} className="card p-5 space-y-2">
                <h3 className="text-card font-semibold text-ink flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-accent" />
                  <span>{d.titulo}</span>
                </h3>
                <p className="text-body text-ink2 leading-relaxed">{d.texto}</p>
              </div>
            ))}
          </div>

          {/* Passo a passo 1 a 5 */}
          <div className="space-y-3">
            <h3 className="text-card font-semibold text-ink">Passo a passo para emitir</h3>
            <div className="grid grid-cols-1 gap-3">
              {GUIA_NFSE_CONTENT.passoAPasso.map((p) => (
                <div key={p.numero} className="card p-5 flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-accent-soft text-accent font-bold text-sm flex items-center justify-center shrink-0">
                    {p.numero}
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-body font-bold text-ink">{p.titulo}</h4>
                    <p className="text-body text-ink2 leading-relaxed">{p.descricao}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Perguntas frequentes */}
          <div className="card p-6 space-y-4">
            <h3 className="text-card font-semibold text-ink">Perguntas frequentes sobre NFS-e</h3>
            <div className="divide-y divide-line">
              {GUIA_NFSE_CONTENT.perguntasFrequentes.map((f) => (
                <details key={f.id} className="py-3.5 group cursor-pointer">
                  <summary className="text-body font-semibold text-ink flex items-center justify-between list-none">
                    <span>{f.pergunta}</span>
                    <ChevronDown className="w-4 h-4 text-ink3 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="text-aux text-ink2 pt-2.5 leading-relaxed">{f.resposta}</p>
                </details>
              ))}
            </div>
          </div>

          {/* Aviso do rodapé */}
          <p className="text-[12px] text-ink3 text-center px-4 leading-relaxed">
            {GUIA_NFSE_CONTENT.avisoRodape}
          </p>
        </motion.div>
      )}

      {/* =====================================================================
          MODAIS GLOBAIS
         ===================================================================== */}

      {/* Modal: Visualizar Recibo Gerado e Ações */}
      {reciboVisualizar && (
        <Modal
          open={Boolean(reciboVisualizar)}
          onClose={() => setReciboVisualizar(null)}
          title={`Recibo #${formatarNumeroRecibo(reciboVisualizar.numero)}`}
          subtitle="Comprovante de pagamento com validade legal"
          maxWidth="max-w-2xl"
        >
          <div className="space-y-6">
            {/* Banner de sucesso se gerado recentemente */}
            <div className="rounded-card bg-pos-soft/80 p-3.5 flex items-center justify-between gap-3 text-pos font-medium text-aux">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Recibo nº {formatarNumeroRecibo(reciboVisualizar.numero)} pronto para compartilhamento.</span>
              </div>
              {reciboVisualizar.envio?.tipo && (
                <span className="text-[11px] bg-white/40 px-2 py-0.5 rounded num">
                  Enviado por {reciboVisualizar.envio.tipo}
                </span>
              )}
            </div>

            {/* Prévia do recibo */}
            <ReceiptLivePreview
              numero={reciboVisualizar.numero}
              data={reciboVisualizar.data}
              clienteNome={reciboVisualizar.clienteNome}
              clienteDoc={reciboVisualizar.clienteDoc}
              descricao={reciboVisualizar.descricao}
              valor={reciboVisualizar.valor}
              valorExtenso={valorPorExtenso(reciboVisualizar.valor)}
              formaPagamento={reciboVisualizar.formaPagamento}
              tipoPagamento={reciboVisualizar.tipo}
              saldoRestante={reciboVisualizar.saldoRestante}
              assinaturaTipo={reciboVisualizar.assinaturaTipo}
              assinaturaCanvas={reciboVisualizar.assinaturaCanvas}
              pronomeRecebimento={reciboVisualizar.pronomeRecebimento || 'recebi'}
              cancelado={reciboVisualizar.situacao === 'cancelado'}
              canceladoEm={reciboVisualizar.canceladoEm}
              motivoCancelamento={reciboVisualizar.motivoCancelamento}
              company={data?.company}
            />

            {/* Ações imediatas */}
            <div className="space-y-3 pt-2">
              <span className="text-aux text-ink3 uppercase font-semibold tracking-wider block">
                Opções de envio e download
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleEnviarWhatsApp(reciboVisualizar)}
                  className="btn btn-secondary inline-flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4 text-pos" />
                  <span>Enviar por WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleEnviarEmail(reciboVisualizar)}
                  className="btn btn-secondary inline-flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4 text-accent" />
                  <span>Enviar por E-mail</span>
                </button>

                <button
                  type="button"
                  onClick={() => baixarPdfRecibo(reciboVisualizar, data?.company)}
                  className="btn btn-primary inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar PDF</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const txt = gerarTextoRecibo(reciboVisualizar, data?.company);
                    await copyText(txt);
                    toast('Texto do recibo copiado para a área de transferência.');
                  }}
                  className="btn btn-secondary inline-flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copiar texto</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-line">
              <button
                type="button"
                onClick={() => {
                  setReciboVisualizar(null);
                  iniciarNovoRecibo();
                }}
                className="btn btn-secondary"
              >
                + Novo recibo
              </button>
              <button
                type="button"
                onClick={() => setReciboVisualizar(null)}
                className="btn btn-primary"
              >
                Concluir
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Cancelar Recibo */}
      {reciboParaCancelar && (
        <Modal
          open={Boolean(reciboParaCancelar)}
          onClose={() => setReciboParaCancelar(null)}
          title={`Cancelar recibo #${formatarNumeroRecibo(reciboParaCancelar.numero)}`}
          subtitle="A numeração será mantida na sequência para fins de auditoria e controle"
          maxWidth="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const motivo = e.target.motivo.value;
              const estornar = e.target.estornarReceita?.checked;
              cancelarRecibo(reciboParaCancelar.id, motivo, { estornarReceita: estornar });
              toast(`Recibo #${formatarNumeroRecibo(reciboParaCancelar.numero)} cancelado.`);
              setReciboParaCancelar(null);
            }}
            className="space-y-4"
          >
            <Field label="Motivo do cancelamento *" htmlFor="canc-motivo">
              <select id="canc-motivo" name="motivo" className="input" required>
                <option value="Erro no valor ou dados">Erro no valor ou dados</option>
                <option value="Pagamento não confirmado">Pagamento não confirmado</option>
                <option value="Cancelamento a pedido do cliente">Cancelamento a pedido do cliente</option>
                <option value="Serviço ou venda desfeita">Serviço ou venda desfeita</option>
                <option value="Outro motivo">Outro motivo</option>
              </select>
            </Field>

            {reciboParaCancelar.receitaId && (
              <label className="flex items-start gap-2.5 p-3 rounded-ctl bg-sunken/60 text-aux text-ink2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  name="estornarReceita"
                  defaultChecked
                  className="mt-0.5 accent-accent"
                />
                <div>
                  <strong className="text-ink">Estornar a receita vinculada ({money(reciboParaCancelar.valor)})</strong>
                  <p className="text-ink3 mt-0.5">
                    Remove o lançamento de receita para não contabilizar no seu limite anual.
                  </p>
                </div>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setReciboParaCancelar(null)}
                className="btn btn-secondary"
              >
                Voltar
              </button>
              <button type="submit" className="btn btn-primary bg-risk border-risk text-white">
                Confirmar cancelamento
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Importar Nota Fiscal (XML ou PDF) */}
      {modalImportarNotaAberto && (
        <Modal
          open={modalImportarNotaAberto}
          onClose={() => {
            setModalImportarNotaAberto(false);
            setNotaEmRevisao(null);
            setFilaImportacao([]);
          }}
          title={notaEmRevisao ? 'Revisar dados da nota' : 'Importar nota fiscal'}
          subtitle={
            notaEmRevisao
              ? `Arquivo: ${notaEmRevisao.arquivoNome} (${indiceFila + 1} de ${filaImportacao.length || 1})`
              : 'Selecione ou arraste os arquivos XML ou PDF das suas notas emitidas'
          }
          maxWidth="max-w-xl"
        >
          {!notaEmRevisao ? (
            /* Área de upload / arrastar e soltar */
            <div className="space-y-4">
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleArquivosDrop(e.dataTransfer.files);
                }}
                className="card card-hover p-8 border-2 border-dashed border-line text-center flex flex-col items-center justify-center gap-3 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-full bg-accent-soft flex items-center justify-center text-accent">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-body font-bold text-ink">Arraste os arquivos XML ou PDF aqui</p>
                  <p className="text-aux text-ink3 mt-0.5">
                    Suporta múltiplos arquivos de uma vez. Lido diretamente no seu navegador.
                  </p>
                </div>
                <span className="btn btn-secondary btn-sm mt-1">Selecionar arquivos</span>
                <input
                  type="file"
                  accept=".xml,.pdf"
                  multiple
                  onChange={(e) => handleArquivosDrop(e.target.files)}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  const text = sampleNFSeXML();
                  const parsed = parseNFSeXML(text);
                  setFilaImportacao([
                    {
                      arquivoNome: 'exemplo-nfse-450.xml',
                      tipoArquivo: 'xml',
                      ...parsed,
                      registrarReceita: true,
                    },
                  ]);
                  setIndiceFila(0);
                  prepararRevisaoNota({
                    arquivoNome: 'exemplo-nfse-450.xml',
                    tipoArquivo: 'xml',
                    ...parsed,
                    registrarReceita: true,
                  });
                }}
                className="w-full card p-3.5 flex items-center justify-between text-left hover:bg-sunken transition-colors"
              >
                <div>
                  <p className="text-body font-semibold text-ink">Testar com XML de exemplo</p>
                  <p className="text-aux text-ink3">Simula uma NFS-e de R$ 450,00</p>
                </div>
                <span className="text-aux text-accent font-medium">Testar →</span>
              </button>
            </div>
          ) : (
            /* Etapa de Revisão Obrigatória */
            <div className="space-y-4">
              {/* Aviso se PDF for imagem pura */}
              {notaEmRevisao.imagemPura && (
                <div className="rounded-card bg-amber-500/15 border border-amber-500/30 p-3.5 flex items-start gap-2.5 text-aux text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>PDF digitalizado como imagem:</strong> Não foi possível extrair o texto automaticamente. Preencha os campos abaixo para salvar.
                  </div>
                </div>
              )}

              {/* Aviso de duplicidade */}
              {avisoDuplicidade && (
                <div className="rounded-card bg-amber-500/15 border border-amber-500/30 p-3.5 space-y-2 text-aux text-amber-700 dark:text-amber-300">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Nota já importada anteriormente</span>
                  </div>
                  <p>
                    Uma nota com o número <strong>#{avisoDuplicidade.notaExistente.numero}</strong> já foi importada em {fmtDate(avisoDuplicidade.notaExistente.data)}. Deseja substituir os dados existentes?
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Número da nota *" htmlFor="rev-num">
                  <input
                    id="rev-num"
                    value={notaEmRevisao.numero}
                    onChange={(e) => setNotaEmRevisao({ ...notaEmRevisao, numero: e.target.value })}
                    placeholder="123"
                    className={`input num font-semibold ${
                      !notaEmRevisao.numero ? 'border-amber-400 bg-amber-50/10' : ''
                    }`}
                    required
                  />
                </Field>

                <Field label="Data de emissão *" htmlFor="rev-data">
                  <input
                    id="rev-data"
                    type="date"
                    value={notaEmRevisao.data}
                    onChange={(e) => setNotaEmRevisao({ ...notaEmRevisao, data: e.target.value })}
                    className="input num"
                    required
                  />
                </Field>

                <Field label="Valor (R$) *" htmlFor="rev-val">
                  <input
                    id="rev-val"
                    inputMode="numeric"
                    value={notaEmRevisao.valorStr}
                    onChange={(e) =>
                      setNotaEmRevisao({
                        ...notaEmRevisao,
                        valorStr: maskMoneyInput(e.target.value),
                      })
                    }
                    placeholder="0,00"
                    className={`input num font-semibold ${
                      parseBRNumber(notaEmRevisao.valorStr) <= 0
                        ? 'border-amber-400 bg-amber-50/10'
                        : ''
                    }`}
                    required
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Tomador (Cliente)" htmlFor="rev-cli" optional>
                  <input
                    id="rev-cli"
                    value={notaEmRevisao.clienteNome}
                    onChange={(e) =>
                      setNotaEmRevisao({ ...notaEmRevisao, clienteNome: e.target.value })
                    }
                    placeholder="Nome do cliente ou empresa"
                    className="input"
                  />
                </Field>

                <Field label="CPF ou CNPJ do tomador" htmlFor="rev-doc" optional>
                  <input
                    id="rev-doc"
                    value={notaEmRevisao.clienteDoc}
                    onChange={(e) =>
                      setNotaEmRevisao({ ...notaEmRevisao, clienteDoc: maskDoc(e.target.value) })
                    }
                    placeholder="000.000.000-00 ou CNPJ"
                    className="input num"
                  />
                </Field>
              </div>

              <Field label="Discriminação dos serviços" htmlFor="rev-desc">
                <input
                  id="rev-desc"
                  value={notaEmRevisao.descricao}
                  onChange={(e) => setNotaEmRevisao({ ...notaEmRevisao, descricao: e.target.value })}
                  placeholder="Serviços prestados"
                  className="input"
                />
              </Field>

              {/* Checkbox "Registrar como receita" marcado por padrão */}
              <label className="flex items-start gap-3 p-3 rounded-ctl bg-sunken/60 text-aux text-ink2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={notaEmRevisao.registrarReceita}
                  onChange={(e) =>
                    setNotaEmRevisao({
                      ...notaEmRevisao,
                      registrarReceita: e.target.checked,
                    })
                  }
                  className="mt-0.5 accent-accent"
                />
                <div>
                  <strong className="text-ink">
                    Registrar como receita ({money(parseBRNumber(notaEmRevisao.valorStr) || 0)})
                  </strong>
                  <p className="text-ink3 mt-0.5">
                    Lança automaticamente no controle financeiro e atualiza seu limite anual.
                  </p>
                </div>
              </label>

              <div className="flex items-center justify-between pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => {
                    const prox = indiceFila + 1;
                    if (prox < filaImportacao.length) {
                      setIndiceFila(prox);
                      prepararRevisaoNota(filaImportacao[prox]);
                    } else {
                      setNotaEmRevisao(null);
                      setFilaImportacao([]);
                      setModalImportarNotaAberto(false);
                    }
                  }}
                  className="btn btn-secondary"
                >
                  Pular este arquivo
                </button>

                <button
                  type="button"
                  onClick={confirmarSalvarNota}
                  disabled={!notaEmRevisao.numero.trim() || parseBRNumber(notaEmRevisao.valorStr) <= 0}
                  className="btn btn-primary"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirmar e salvar nota</span>
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* Modal: Confirmação de Exclusão de Nota */}
      {notaParaExcluir && (
        <Modal
          open={Boolean(notaParaExcluir)}
          onClose={() => setNotaParaExcluir(null)}
          title={`Excluir nota #${notaParaExcluir.numero}`}
          subtitle="Confirma a exclusão deste registro de nota fiscal?"
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-body text-ink">
              Esta ação removerá a nota <strong>#{notaParaExcluir.numero}</strong> da sua lista de notas importadas.
            </p>

            <label className="flex items-start gap-2.5 p-3 rounded-ctl bg-sunken/60 text-aux text-ink2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={excluirReceitaVinculada}
                onChange={(e) => setExcluirReceitaVinculada(e.target.checked)}
                className="mt-0.5 accent-accent"
              />
              <div>
                <strong className="text-ink">Remover também o lançamento de receita correspondente</strong>
                <p className="text-ink3 mt-0.5">
                  Garante que o valor de {money(notaParaExcluir.valor)} seja deduzido do faturamento do mês.
                </p>
              </div>
            </label>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setNotaParaExcluir(null)}
                className="btn btn-secondary"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  removerNota(notaParaExcluir.id, { excluirReceita: excluirReceitaVinculada });
                  toast(`Nota #${notaParaExcluir.numero} removida.`);
                  setNotaParaExcluir(null);
                }}
                className="btn btn-primary bg-risk border-risk text-white"
              >
                Excluir nota
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Bloco de orientação final */}
      <motion.div variants={rise}>
        <FixedOrientationBlock />
      </motion.div>
    </motion.div>
  );
}
