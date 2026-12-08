import { jsPDF } from 'jspdf';
import { dataPorExtenso } from './extenso.js';
import { money } from './format.js';
import { maskCNPJ } from './cnpj.js';
import { todayISO } from './dates.js';
import { calcularPrecoCerto, parseNum } from '@/features/precoCerto/calcPrecoCerto';

function finiteOrZero(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function slugArquivo(texto, fallback = 'preco') {
  const clean = String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || fallback;
}

function formatarDuracao(horas, minutos) {
  const h = Math.max(0, Math.floor(parseNum(horas, 0)));
  const m = Math.max(0, Math.round(parseNum(minutos, 0)));
  if (h === 0 && m === 0) return '';
  if (h > 0 && m > 0) return `${h}h ${m}min`;
  if (h > 0) return `${h}h`;
  return `${m} min`;
}

/**
 * Resolve todos os dados de precificação de um item salvo em "Meus Preços" com fallback seguro
 * para itens antigos/incompletos (nunca produz NaN).
 */
export function resolverDetalhamentoPreco(item) {
  const safeItem = item && typeof item === 'object' ? item : {};
  const calc = calcularPrecoCerto(safeItem);
  const resSalvo = safeItem.resultados && typeof safeItem.resultados === 'object' ? safeItem.resultados : {};

  const precoSugCalc = finiteOrZero(calc.precoSugerido);
  const precoVitCalc = finiteOrZero(calc.precoVitrine);
  const temDetalhamento = Boolean(calc.valido && precoSugCalc > 0);

  const precoSugerido = precoSugCalc || finiteOrZero(resSalvo.precoSugerido) || finiteOrZero(resSalvo.precoVitrine) || finiteOrZero(safeItem.valor);
  const precoVitrine = precoVitCalc || finiteOrZero(resSalvo.precoVitrine) || precoSugerido;
  const precoMinimo = finiteOrZero(calc.precoMinimo) || finiteOrZero(resSalvo.precoMinimo);

  const materialPorUnidade = finiteOrZero(calc.materialPorUnidade);
  const maoDeObraPorUnidade = finiteOrZero(calc.maoDeObraPorUnidade);
  const custoPorUnidade = finiteOrZero(calc.custoPorUnidade) || finiteOrZero(resSalvo.custo);

  const taxasPctInput = Math.max(0, parseNum(safeItem.taxas, 0));
  const taxaFixaInput = Math.max(0, parseNum(safeItem.taxaFixa, 0));
  const lucroPctInput =
    safeItem.lucro === undefined || safeItem.lucro === null || safeItem.lucro === ''
      ? 20
      : Math.max(0, parseNum(safeItem.lucro, 0));

  const taxasReaisSugerido = finiteOrZero(calc.taxasReaisSugerido);
  const taxasReaisVitrine = finiteOrZero(calc.taxasReaisVitrine) || taxasReaisSugerido;

  const lucroPorUnidade = finiteOrZero(calc.lucroPorUnidade) || finiteOrZero(resSalvo.lucroPorUnidade);
  const lucroVitrine = finiteOrZero(calc.lucroVitrine) || lucroPorUnidade;

  const margemRealVitrine =
    finiteOrZero(calc.margemRealVitrine) ||
    (precoVitrine > 0 && lucroVitrine > 0 ? (lucroVitrine / precoVitrine) * 100 : 0);

  const ganhoPorHoraVitrine =
    finiteOrZero(calc.ganhoPorHoraVitrine) ||
    finiteOrZero(calc.ganhoPorHoraSugerido) ||
    finiteOrZero(resSalvo.ganhoPorHora);

  const quantoFicaComVoce = maoDeObraPorUnidade + lucroVitrine;

  const rendimento = Math.max(1, parseNum(safeItem.rendimento, 1));
  const tempoTexto = formatarDuracao(safeItem.horas, safeItem.minutos);

  const cenariosRaw = Array.isArray(calc.cenariosPagamento) ? calc.cenariosPagamento : [];
  const cenariosPagamento = cenariosRaw.filter((c) => {
    if (c.id !== 'atual') return true;
    return taxasPctInput !== 0 && taxasPctInput !== 4.5 && taxaFixaInput === 0;
  });

  const cenarioPix =
    cenariosPagamento.find((c) => c.id === 'pix') ||
    (precoVitrine > 0
      ? {
          id: 'pix',
          label: 'Pix / Dinheiro',
          taxa: 0,
          taxaFixa: 0,
          precoSugerido,
          precoVitrine,
        }
      : null);

  const cenarioCartao = cenariosPagamento.find((c) => c.id === 'credito') || null;
  const cenarioAtual = cenariosPagamento.find((c) => c.id === 'atual') || null;

  return {
    id: safeItem.id ?? null,
    nome: String(safeItem.nome || '').trim() || (safeItem.tipo === 'servico' ? 'Serviço sem nome' : 'Produto sem nome'),
    tipo: safeItem.tipo === 'servico' ? 'servico' : 'produto',
    tipoLabel: safeItem.tipo === 'servico' ? 'Serviço' : 'Produto',
    dataIso: String(safeItem.atualizadoEm || safeItem.criadoEm || todayISO()).slice(0, 10),
    temDetalhamento,
    rendimento,
    tempoTexto,
    taxasPctInput,
    taxaFixaInput,
    lucroPctInput,
    precoSugerido,
    precoVitrine,
    precoMinimo,
    materialPorUnidade,
    maoDeObraPorUnidade,
    custoPorUnidade,
    taxasReaisSugerido,
    taxasReaisVitrine,
    lucroPorUnidade,
    lucroVitrine,
    margemRealVitrine,
    ganhoPorHoraVitrine,
    quantoFicaComVoce,
    composicao: calc.composicao || { materialPct: 0, maoDeObraPct: 0, taxasPct: 0, lucroPct: 0 },
    lote: calc.lote || {
      faturamentoVitrine: precoVitrine * rendimento,
      faturamentoSugerido: precoSugerido * rendimento,
      taxasVitrine: taxasReaisVitrine * rendimento,
      lucroVitrine: lucroVitrine * rendimento,
      lucroSugerido: lucroPorUnidade * rendimento,
    },
    cenariosPagamento,
    cenarioPix,
    cenarioCartao,
    cenarioAtual,
  };
}

function getDadosEmpresa(empresa) {
  const nome =
    empresa?.nomeFantasia || empresa?.razaoSocial || empresa?.nome || '';
  const razao = empresa?.razaoSocial && empresa.razaoSocial !== nome ? empresa.razaoSocial : '';
  const cnpj = empresa?.cnpj ? maskCNPJ(empresa.cnpj) : '';
  const contato = [empresa?.telefone, empresa?.email].filter(Boolean).join(' · ');
  const cidade = empresa?.cidade || '';
  return { nome, razao, cnpj, contato, cidade };
}

/**
 * Gera texto formatado para copiar ou enviar por WhatsApp.
 * - modo 'cliente': orçamento limpo sem expor custos, piso, valor/hora ou margem.
 * - modo 'interno': ficha completa com toda a memória de cálculo.
 */
export function gerarTextoPrecoCerto(item, empresa, modo = 'cliente') {
  const det = resolverDetalhamentoPreco(item);
  const emp = getDadosEmpresa(empresa);
  const dataExt = dataPorExtenso(det.dataIso);

  if (modo === 'interno') {
    const linhas = [
      `FICHA DE PRECIFICAÇÃO (USO INTERNO)`,
      `${det.nome} (${det.tipoLabel})`,
      `Data: ${dataExt}`,
      '',
      `• Preço para cobrar: ${money(det.precoVitrine)}${
        det.precoVitrine !== det.precoSugerido ? ` (exato: ${money(det.precoSugerido)})` : ''
      }`,
    ];

    if (det.precoMinimo > 0) {
      linhas.push(`• Preço mínimo (piso): ${money(det.precoMinimo)} (abaixo disso há prejuízo)`);
    }

    if (det.temDetalhamento) {
      linhas.push(
        '',
        'MEMÓRIA DE CÁLCULO (por unidade):',
        `• Material: ${money(det.materialPorUnidade)} (${Math.round(det.composicao.materialPct)}%)`,
        `• Mão de obra${det.tempoTexto ? ` (${det.tempoTexto})` : ''}: ${money(det.maoDeObraPorUnidade)} (${Math.round(det.composicao.maoDeObraPct)}%)`,
        `• Taxas (${det.taxasPctInput}%${det.taxaFixaInput > 0 ? ` + ${money(det.taxaFixaInput)}` : ''}): ${money(det.taxasReaisVitrine)} (${Math.round(det.composicao.taxasPct)}%)`,
        `• Lucro líquido: ${money(det.lucroVitrine)} (${det.margemRealVitrine.toFixed(1).replace('.', ',')}%)`,
        `• Quanto fica com você: ${money(det.quantoFicaComVoce)}`,
      );
      if (det.ganhoPorHoraVitrine > 0) {
        linhas.push(`• Valor real da hora: ${money(det.ganhoPorHoraVitrine)}/h`);
      }
      if (det.rendimento > 1) {
        linhas.push(`• Lote (${det.rendimento} un.): ${money(det.lote.faturamentoVitrine)}`);
      }
    }

    if (det.cenariosPagamento.length > 0) {
      linhas.push('', 'FORMAS DE PAGAMENTO (mantendo seu lucro):');
      for (const cen of det.cenariosPagamento) {
        linhas.push(`• ${cen.label}: ${money(cen.precoVitrine)}`);
      }
    }

    linhas.push('', 'Gerado pelo Norteia MEI');
    return linhas.join('\n');
  }

  // Modo Cliente (Orçamento — zero dados internos)
  const valorPix = det.cenarioPix?.precoVitrine || det.precoVitrine;
  const valorCartao = det.cenarioCartao?.precoVitrine || 0;

  const linhas = ['ORÇAMENTO'];
  if (emp.nome) {
    linhas.push(`${emp.nome}${emp.cnpj ? ` · CNPJ ${emp.cnpj}` : ''}`);
  }
  linhas.push(
    '',
    `${det.tipoLabel}: ${det.nome}`,
    `Data: ${dataExt}`,
    '',
    `• À vista (Pix / Dinheiro): ${money(valorPix)}`,
  );

  if (valorCartao > 0 && valorCartao !== valorPix) {
    linhas.push(`• No Cartão: ${money(valorCartao)}`);
  }

  linhas.push(
    '',
    'Orçamento válido por 15 dias a partir da data de emissão.',
  );

  if (emp.contato) {
    linhas.push(emp.contato);
  }

  return linhas.join('\n');
}

function desenharCartaoResumoPdf(doc, x, y, w, h, titulo, valor, subtexto, corDestaque) {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(210, 215, 222);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...corDestaque);
  doc.text(titulo.toUpperCase(), x + 4, y + 6.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(valor, x + 4, y + 14);

  if (subtexto) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(82, 96, 117);
    const lines = doc.splitTextToSize(subtexto, w - 8);
    doc.text(lines.slice(0, 2), x + 4, y + 19.5);
  }
}

/**
 * Cria o documento PDF em folha A4 utilizando o mesmo motor jsPDF e estilo sobrio de Recibos.
 */
export function criarDocPdfPrecoCerto(item, empresa, modo = 'cliente') {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const det = resolverDetalhamentoPreco(item);
  const emp = getDadosEmpresa(empresa);
  const dataExt = dataPorExtenso(det.dataIso);

  const x = 18;
  const y = 18;
  const w = 174;

  if (modo === 'interno') {
    const h = 196;
    doc.setDrawColor(210, 215, 222);
    doc.setFillColor(255, 255, 255);
    doc.rect(x, y, w, h, 'FD');

    doc.setFillColor(245, 247, 250);
    doc.rect(x, y, w, 24, 'F');
    doc.setDrawColor(220, 225, 232);
    doc.line(x, y + 24, x + w, y + 24);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(24, 33, 47);
    doc.text('FICHA DE PRECIFICAÇÃO (USO INTERNO)', x + 8, y + 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(82, 96, 117);
    doc.text(`${det.nome} · ${det.tipoLabel} · ${dataExt}`, x + 8, y + 18.5);

    const cardW = (w - 24) / 3;
    const cardsY = y + 31;
    const cardH = 26;

    desenharCartaoResumoPdf(
      doc,
      x + 8,
      cardsY,
      cardW,
      cardH,
      'Preço para cobrar',
      money(det.precoVitrine),
      det.precoVitrine !== det.precoSugerido ? `Exato: ${money(det.precoSugerido)}` : 'Valor de vitrine',
      [22, 163, 74],
    );

    desenharCartaoResumoPdf(
      doc,
      x + 8 + cardW + 4,
      cardsY,
      cardW,
      cardH,
      'Preço mínimo (piso)',
      det.precoMinimo > 0 ? money(det.precoMinimo) : '—',
      det.precoMinimo > 0 ? 'Abaixo disso há prejuízo' : 'Sem dados de custo',
      [217, 119, 6],
    );

    desenharCartaoResumoPdf(
      doc,
      x + 8 + (cardW + 4) * 2,
      cardsY,
      cardW,
      cardH,
      'Quanto fica com você',
      det.temDetalhamento ? money(det.quantoFicaComVoce) : money(det.precoVitrine),
      det.ganhoPorHoraVitrine > 0 ? `Hora real: ${money(det.ganhoPorHoraVitrine)}/h` : 'Mão de obra + lucro',
      [37, 99, 235],
    );

    let cursorY = cardsY + cardH + 10;

    if (det.temDetalhamento) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(24, 33, 47);
      doc.text('Composição do preço (por unidade)', x + 8, cursorY);
      cursorY += 5;

      const linhasComp = [
        ['Material', money(det.materialPorUnidade), `${Math.round(det.composicao.materialPct)}%`],
        [
          `Mão de obra${det.tempoTexto ? ` (${det.tempoTexto})` : ''}`,
          money(det.maoDeObraPorUnidade),
          `${Math.round(det.composicao.maoDeObraPct)}%`,
        ],
        [
          `Taxas (${det.taxasPctInput}%${det.taxaFixaInput > 0 ? ` + ${money(det.taxaFixaInput)}` : ''})`,
          money(det.taxasReaisVitrine),
          `${Math.round(det.composicao.taxasPct)}%`,
        ],
        [
          'Reserva / Lucro líquido',
          money(det.lucroVitrine),
          `${det.margemRealVitrine.toFixed(1).replace('.', ',')}%`,
        ],
      ];

      for (const [rotulo, valorStr, pctStr] of linhasComp) {
        doc.setDrawColor(232, 236, 242);
        doc.line(x + 8, cursorY + 6.5, x + w - 8, cursorY + 6.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        doc.text(rotulo, x + 8, cursorY + 4);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(`${valorStr} (${pctStr})`, x + w - 8, cursorY + 4, { align: 'right' });
        cursorY += 8.5;
      }

      if (det.rendimento > 1) {
        cursorY += 2;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(82, 96, 117);
        doc.text(
          `Lote completo (${det.rendimento} unidades): faturamento de ${money(det.lote.faturamentoVitrine)} · lucro de ${money(det.lote.lucroVitrine)}.`,
          x + 8,
          cursorY + 3,
        );
        cursorY += 8;
      }
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(82, 96, 117);
      doc.text(
        'Este registro possui apenas o preço resumido salvo. Edite na calculadora para detalhar custos e margem.',
        x + 8,
        cursorY,
      );
      cursorY += 10;
    }

    if (det.cenariosPagamento.length > 0) {
      cursorY += 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(24, 33, 47);
      doc.text('Valores por forma de pagamento (mantendo seu lucro)', x + 8, cursorY);
      cursorY += 5;

      for (const cen of det.cenariosPagamento) {
        doc.setDrawColor(232, 236, 242);
        doc.line(x + 8, cursorY + 6.5, x + w - 8, cursorY + 6.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        doc.text(cen.label, x + 8, cursorY + 4);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(
          `${money(cen.precoVitrine)}${cen.precoVitrine !== cen.precoSugerido ? ` (exato: ${money(cen.precoSugerido)})` : ''}`,
          x + w - 8,
          cursorY + 4,
          { align: 'right' },
        );
        cursorY += 8.5;
      }
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Documento de uso interno — não enviar ao cliente.', x + 8, y + h - 7);
    doc.text('Gerado pelo Norteia MEI', x + w - 8, y + h - 7, { align: 'right' });
    return doc;
  }

  // Modo Cliente (Orçamento limpo — NUNCA expõe custos, piso, valor/hora ou lucro)
  const h = 132;
  doc.setDrawColor(210, 215, 222);
  doc.setFillColor(255, 255, 255);
  doc.rect(x, y, w, h, 'FD');

  doc.setFillColor(245, 247, 250);
  doc.rect(x, y, w, 24, 'F');
  doc.setDrawColor(220, 225, 232);
  doc.line(x, y + 24, x + w, y + 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(24, 33, 47);
  doc.text('ORÇAMENTO', x + 8, y + 14);

  const valorPix = det.cenarioPix?.precoVitrine || det.precoVitrine;
  const valorCartao = det.cenarioCartao?.precoVitrine || 0;

  const valFormatado = money(valorPix);
  doc.setFontSize(14);
  const valWidth = doc.getTextWidth(valFormatado);
  const boxW = valWidth + 14;
  const boxX = x + w - boxW - 8;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(180, 190, 205);
  doc.roundedRect(boxX, y + 6.5, boxW, 11, 2, 2, 'FD');
  doc.text(valFormatado, boxX + 7, y + 14.5);

  let corpoY = y + 35;

  if (emp.nome) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 33, 47);
    doc.text(emp.nome, x + 8, corpoY);
    corpoY += 5.5;

    if (emp.cnpj || emp.contato) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const infoEmp = [emp.cnpj ? `CNPJ: ${emp.cnpj}` : '', emp.contato].filter(Boolean).join(' · ');
      doc.text(infoEmp, x + 8, corpoY);
      corpoY += 7;
    } else {
      corpoY += 2;
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 96, 117);
  doc.text(`${det.tipoLabel} orçado`, x + 8, corpoY);
  corpoY += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(15, 23, 42);
  const tituloLines = doc.splitTextToSize(det.nome, w - 16);
  doc.text(tituloLines.slice(0, 2), x + 8, corpoY);
  corpoY += tituloLines.slice(0, 2).length * 6 + 4;

  const temCartao = valorCartao > 0 && valorCartao !== valorPix;
  const boxPgW = temCartao ? (w - 20) / 2 : w - 16;

  desenharCartaoResumoPdf(
    doc,
    x + 8,
    corpoY,
    boxPgW,
    24,
    'À vista (Pix / Dinheiro)',
    money(valorPix),
    'Pagamento imediato sem acréscimos',
    [22, 163, 74],
  );

  if (temCartao) {
    desenharCartaoResumoPdf(
      doc,
      x + 12 + boxPgW,
      corpoY,
      boxPgW,
      24,
      'Pagamento no Cartão',
      money(valorCartao),
      'Valor para pagamento no cartão',
      [37, 99, 235],
    );
  }

  const cidadeData = emp.cidade ? `${emp.cidade}, ${dataExt}.` : `Emitido em ${dataExt}.`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 96, 117);
  doc.text(`${cidadeData} Orçamento válido por 15 dias a partir da data de emissão.`, x + 8, y + h - 14);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Gerado pelo Norteia MEI', x + w - 8, y + h - 6, { align: 'right' });

  return doc;
}

/**
 * Gera e faz o download direto do PDF (modo 'cliente' ou 'interno').
 */
export function baixarPdfPrecoCerto(item, empresa, modo = 'cliente') {
  const doc = criarDocPdfPrecoCerto(item, empresa, modo);
  const slug = slugArquivo(item?.nome, 'preco');
  const nomeArq = modo === 'interno' ? `ficha-preco-${slug}.pdf` : `orcamento-${slug}.pdf`;
  doc.save(nomeArq);
  return nomeArq;
}
