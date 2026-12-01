import { jsPDF } from 'jspdf';
import {
  valorPorExtenso,
  formatarNumeroRecibo,
  dataPorExtenso,
  nomeArquivoRecibo,
} from './extenso.js';
import { money } from './format.js';
import { maskDoc, maskCNPJ } from './cnpj.js';

/**
 * Gera o texto puro do recibo para cópia ou envio de mensagem de texto.
 */
export function gerarTextoRecibo(recibo, empresa, opcoes = {}) {
  const num = formatarNumeroRecibo(recibo.numero);
  const val = Number(recibo.valor) || 0;
  const valExt = valorPorExtenso(val);
  const dataExt = dataPorExtenso(recibo.data);
  const forma = recibo.formaPagamento || 'Pix';
  const emissorNome =
    empresa?.nomeFantasia || empresa?.razaoSocial || empresa?.nome || 'Emissor';
  const emissorCnpj = empresa?.cnpj ? maskCNPJ(empresa.cnpj) : '';

  let textoPagador = recibo.nomePagador || recibo.clienteNome || '';
  const docPagador = recibo.docPagador || recibo.clienteDoc || '';
  if (textoPagador && docPagador) {
    textoPagador += `, CPF/CNPJ nº ${maskDoc(docPagador)}`;
  } else if (!textoPagador && docPagador) {
    textoPagador = `CPF/CNPJ nº ${maskDoc(docPagador)}`;
  }

  const pronome = recibo.pronomeRecebimento === 'recebemos' ? 'Recebemos' : 'Recebi';
  const pronomeQuitacao = recibo.pronomeRecebimento === 'recebemos' ? 'dando plena e rasa quitação' : 'dando plena quitação';
  const pagadorStr = textoPagador ? `de ${textoPagador}` : '';

  let corpo = '';
  if (recibo.tipo === 'parcial') {
    const rotuloParcial = recibo.tipoParcial || 'sinal';
    const total = Number(recibo.valorTotal) || val;
    const saldo =
      recibo.saldoRestante !== undefined
        ? Number(recibo.saldoRestante)
        : Math.max(0, total - val);

    corpo = `${pronome} ${pagadorStr ? `${pagadorStr} ` : ''}a quantia de ${money(val)} (${valExt}), a título de ${rotuloParcial}, referente a ${recibo.descricao || 'serviços prestados'}, pago por ${forma}. Valor total: ${money(total)}. Saldo restante: ${money(saldo)}.`;
  } else {
    corpo = `${pronome} ${pagadorStr ? `${pagadorStr} ` : ''}a quantia de ${money(val)} (${valExt}), referente a ${recibo.descricao || 'serviços prestados'}, pago por ${forma}, ${pronomeQuitacao}.`;
  }

  const canceladoAviso =
    recibo.situacao === 'cancelado'
      ? `*** RECIBO CANCELADO ***${recibo.motivoCancelamento ? ` (Motivo: ${recibo.motivoCancelamento})` : ''}\n\n`
      : '';

  const cidadeData = `${recibo.cidade || empresa?.cidade || 'São Paulo'}, ${dataExt}.`;

  const contato = [empresa?.telefone, empresa?.email].filter(Boolean).join(' · ');

  const rodapeNorteia =
    opcoes.incluirRodapeNorteia !== false ? '\n\nGerado pelo Norteia MEI' : '';

  return (
    `${canceladoAviso}RECIBO Nº ${num}\n` +
    `Valor: ${money(val)} (${valExt})\n\n` +
    `${corpo}\n\n` +
    `${cidadeData}\n\n` +
    `_________________________________________\n` +
    `${emissorNome}${emissorCnpj ? `, CNPJ ${emissorCnpj}` : ''}\n` +
    (contato ? `${contato}\n` : '') +
    rodapeNorteia
  );
}

function drawVectorSignatureOnPdf(doc, pathStr, boxX, boxY, boxW, boxH) {
  if (typeof pathStr !== 'string' || !pathStr.trim()) return false;
  const cmds = Array.from(pathStr.matchAll(/([ML])\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/gi));
  if (!cmds.length) return false;

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  let prevX = null;
  let prevY = null;
  let drew = false;

  for (const m of cmds) {
    const cmd = m[1].toUpperCase();
    const px = boxX + (Number(m[2]) / 320) * boxW;
    const py = boxY + (Number(m[3]) / 96) * boxH;
    if (cmd === 'L' && prevX !== null && prevY !== null) {
      doc.line(prevX, prevY, px, py);
      drew = true;
    }
    prevX = px;
    prevY = py;
  }

  return drew;
}

/**
 * Cria a instância do documento jsPDF configurada com o recibo em folha A4 vertical.
 * Segue padrão sóbrio, fundo branco e texto escuro nos dois modos do app.
 */
export function criarDocPdfRecibo(recibo, empresa, opcoes = {}) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const num = formatarNumeroRecibo(recibo.numero);
  const val = Number(recibo.valor) || 0;
  const valExt = valorPorExtenso(val);
  const dataExt = dataPorExtenso(recibo.data);
  const forma = recibo.formaPagamento || 'Pix';
  const emissorNome =
    empresa?.nomeFantasia || empresa?.razaoSocial || empresa?.nome || 'Emissor';
  const emissorCnpj = empresa?.cnpj ? maskCNPJ(empresa.cnpj) : '';

  // Margens e dimensões (topo da folha A4)
  const x = 18;
  const y = 18;
  const w = 174;
  const h = 132;

  // Caixa do recibo
  doc.setDrawColor(210, 215, 222);
  doc.setFillColor(255, 255, 255);
  doc.rect(x, y, w, h, 'FD');

  // Faixa superior com destaque sutil
  doc.setFillColor(245, 247, 250);
  doc.rect(x, y, w, 22, 'F');
  doc.setDrawColor(220, 225, 232);
  doc.line(x, y + 22, x + w, y + 22);

  // Título e número do recibo
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(24, 33, 47);
  doc.text(`RECIBO Nº ${num}`, x + 8, y + 14);

  // Box do valor à direita
  const valFormatado = money(val);
  doc.setFontSize(14);
  const valWidth = doc.getTextWidth(valFormatado);
  const boxW = valWidth + 14;
  const boxX = x + w - boxW - 8;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(180, 190, 205);
  doc.roundedRect(boxX, y + 5.5, boxW, 11, 2, 2, 'FD');
  doc.text(valFormatado, boxX + 7, y + 13.5);

  // Marcação d'água / selo caso o recibo esteja CANCELADO
  if (recibo.situacao === 'cancelado') {
    doc.saveGraphicsState();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(44);
    doc.setTextColor(220, 38, 38);
    // Marca d'água no centro da via
    doc.text('CANCELADO', x + w / 2, y + 70, { align: 'center', angle: 25 });
    doc.restoreGraphicsState();

    // Faixa no topo indicando cancelamento
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(239, 68, 68);
    doc.rect(x + 8, y + 26, w - 16, 8, 'FD');
    doc.setFontSize(9);
    doc.setTextColor(185, 28, 28);
    const mot = recibo.motivoCancelamento
      ? `Cancelado: ${recibo.motivoCancelamento}`
      : 'Este recibo foi cancelado e não possui valor de quitação.';
    doc.text(mot, x + 12, y + 31.5);
  }

  // Texto do corpo
  let textoPagador = recibo.nomePagador || recibo.clienteNome || '';
  const docPagador = recibo.docPagador || recibo.clienteDoc || '';
  if (textoPagador && docPagador) {
    textoPagador += `, CPF/CNPJ nº ${maskDoc(docPagador)}`;
  } else if (!textoPagador && docPagador) {
    textoPagador = `CPF/CNPJ nº ${maskDoc(docPagador)}`;
  }

  const pronome = recibo.pronomeRecebimento === 'recebemos' ? 'Recebemos' : 'Recebi';
  const pronomeQuitacao = recibo.pronomeRecebimento === 'recebemos' ? 'dando plena e rasa quitação' : 'dando plena quitação';
  const pagadorStr = textoPagador ? `de ${textoPagador}` : '';

  let corpo = '';
  if (recibo.tipo === 'parcial') {
    const rotuloParcial = recibo.tipoParcial || 'sinal';
    const total = Number(recibo.valorTotal) || val;
    const saldo =
      recibo.saldoRestante !== undefined
        ? Number(recibo.saldoRestante)
        : Math.max(0, total - val);

    corpo = `${pronome} ${pagadorStr ? `${pagadorStr} ` : ''}a quantia de ${valFormatado} (${valExt}), a título de ${rotuloParcial}, referente a ${recibo.descricao || 'serviços prestados'}, pago por ${forma}. Valor total do serviço: ${money(total)}. Saldo restante: ${money(saldo)}.`;
  } else {
    corpo = `${pronome} ${pagadorStr ? `${pagadorStr} ` : ''}a quantia de ${valFormatado} (${valExt}), referente a ${recibo.descricao || 'serviços prestados'}, pago por ${forma}, ${pronomeQuitacao}.`;
  }

  const startY = recibo.situacao === 'cancelado' ? y + 40 : y + 32;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(40, 50, 65);
  const linhasCorpo = doc.splitTextToSize(corpo, w - 16);
  doc.text(linhasCorpo, x + 8, startY);

  // Cidade e data por extenso
  const cidadeData = `${recibo.cidade || empresa?.cidade || 'São Paulo'}, ${dataExt}.`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(70, 80, 95);
  doc.text(cidadeData, x + 8, y + 84);

  // Área de assinatura
  const linhaAssinaturaY = y + 104;
  doc.setDrawColor(160, 170, 185);
  doc.line(x + w / 2 - 45, linhaAssinaturaY, x + w / 2 + 45, linhaAssinaturaY);

  // Assinatura vetorial, legada ou digitada
  const vetorAssinatura =
    recibo.assinatura?.vetor ||
    (recibo.assinaturaTipo === 'desenhada' &&
    typeof recibo.assinaturaCanvas === 'string' &&
    recibo.assinaturaCanvas.trim().toUpperCase().startsWith('M')
      ? recibo.assinaturaCanvas
      : '');

  if (vetorAssinatura && drawVectorSignatureOnPdf(doc, vetorAssinatura, x + w / 2 - 28, linhaAssinaturaY - 15, 56, 14)) {
    // Desenhado diretamente via coordenadas vetoriais
  } else if (
    recibo.assinatura?.tipo === 'desenhada' &&
    recibo.assinatura?.imagem &&
    typeof recibo.assinatura.imagem === 'string' &&
    recibo.assinatura.imagem.startsWith('data:image/')
  ) {
    try {
      doc.addImage(
        recibo.assinatura.imagem,
        'PNG',
        x + w / 2 - 32,
        linhaAssinaturaY - 14,
        64,
        13,
      );
    } catch {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59);
      doc.text(emissorNome, x + w / 2, linhaAssinaturaY - 3, { align: 'center' });
    }
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text(emissorNome, x + w / 2, linhaAssinaturaY - 3, { align: 'center' });
  }

  // Nome e CNPJ abaixo da linha de assinatura
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(24, 33, 47);
  doc.text(emissorNome, x + w / 2, linhaAssinaturaY + 5, { align: 'center' });

  if (emissorCnpj) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(90, 100, 115);
    doc.text(`CNPJ: ${emissorCnpj}`, x + w / 2, linhaAssinaturaY + 9, { align: 'center' });
  }

  // Rodapé do recibo (contato e crédito Norteia MEI se ativo)
  const contato = [empresa?.telefone, empresa?.email].filter(Boolean).join(' · ');
  doc.setFontSize(8);
  doc.setTextColor(130, 140, 155);
  if (contato) {
    doc.text(contato, x + 8, y + h - 5);
  }

  if (opcoes.incluirRodapeNorteia !== false) {
    doc.text('Gerado pelo Norteia MEI', x + w - 8, y + h - 5, { align: 'right' });
  }

  // Linha de recorte ("Corte aqui")
  const corteY = y + h + 10;
  doc.setDrawColor(180, 190, 205);
  doc.setLineDashPattern([2.5, 2.5], 0);
  doc.line(x, corteY, x + w, corteY);
  doc.setFontSize(8);
  doc.setTextColor(150, 160, 175);
  doc.text('corte aqui', x + w / 2, corteY - 1.5, { align: 'center' });
  doc.setLineDashPattern([], 0); // restaura linha cheia

  return doc;
}

/**
 * Gera e faz o download direto do arquivo PDF no navegador.
 */
export function baixarPdfRecibo(recibo, empresa, opcoes = {}) {
  const doc = criarDocPdfRecibo(recibo, empresa, opcoes);
  const nomeArq = nomeArquivoRecibo(recibo.numero, recibo.nomePagador || recibo.clienteNome);
  doc.save(nomeArq);
  return nomeArq;
}

/**
 * Gera o PDF e retorna um File para Web Share API (`navigator.share`).
 */
export function gerarFilePdfRecibo(recibo, empresa, opcoes = {}) {
  const doc = criarDocPdfRecibo(recibo, empresa, opcoes);
  const blob = doc.output('blob');
  const nomeArq = nomeArquivoRecibo(recibo.numero, recibo.nomePagador || recibo.clienteNome);
  return new File([blob], nomeArq, { type: 'application/pdf' });
}
