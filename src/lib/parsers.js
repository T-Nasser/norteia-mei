/**
 * Leitura de arquivos no navegador (nada é enviado a servidor):
 * - XML da NFS-e (padrão nacional e alguns layouts municipais comuns)
 * - Extrato OFX
 * - Extrato CSV (com mapeamento de colunas)
 */
import Papa from 'papaparse';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { parseBRNumber, onlyDigits } from './format';
import { pad, todayISO } from './dates';

if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

/** Lê arquivo como texto, aceitando UTF-8 ou ISO-8859-1/Windows-1252. */
export async function readFileText(file) {
  const buf = await file.arrayBuffer();
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf);
  return text;
}

/* ------------------------------- NFS-e XML ------------------------------- */
function firstEl(root, names) {
  for (const n of names) {
    const el = root.getElementsByTagNameNS?.('*', n)?.[0] || root.getElementsByTagName(n)?.[0];
    if (el) return el;
  }
  return null;
}
const textOf = (root, names) => firstEl(root, names)?.textContent?.trim() || '';

export function parseNFSeXML(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Arquivo XML inválido.');
  const numero = textOf(doc, ['nNFSe', 'NumeroNfse', 'Numero', 'nNF']);
  const dataRaw = textOf(doc, ['dhEmi', 'DataEmissao', 'dhProc', 'dCompet', 'Competencia']);
  const valorRaw = textOf(doc, ['vServ', 'ValorServicos', 'vLiq', 'ValorLiquidoNfse', 'vNF']);
  const descricao = textOf(doc, ['xDescServ', 'Discriminacao', 'xDescricao']);
  const tomador = firstEl(doc, ['toma', 'Tomador', 'TomadorServico', 'tomador']);
  const clienteNome = tomador ? textOf(tomador, ['xNome', 'RazaoSocial', 'Nome']) : '';
  const clienteDoc = tomador ? onlyDigits(textOf(tomador, ['CNPJ', 'CPF', 'Cnpj', 'Cpf'])) : '';
  const valor = parseBRNumber(valorRaw.includes(',') ? valorRaw : valorRaw.replace(/,/g, ''));
  if (!numero && !valorRaw) throw new Error('Não encontramos os dados da nota neste arquivo.');
  return {
    numero: numero || '',
    data: dataRaw ? dataRaw.slice(0, 10) : '',
    valor: Number.isFinite(valor) ? valor : 0,
    descricao,
    clienteNome,
    clienteDoc,
  };
}

/* ------------------------------- NFS-e PDF ------------------------------- */
export async function parseNFSePDF(file) {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdfDoc = await loadingTask.promise;
    let fullText = '';
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => item.str).join(' ');
      fullText += pageText + '\n';
    }
    const cleanText = fullText.replace(/\s+/g, ' ').trim();
    if (!cleanText || cleanText.length < 15) {
      return {
        imagemPura: true,
        numero: file.name.replace(/\D/g, '').slice(0, 6) || '',
        data: todayISO(),
        valor: 0,
        descricao: '',
        clienteNome: '',
        clienteDoc: '',
        rawText: cleanText,
      };
    }

    // 1. Número da nota
    let numero = '';
    const numMatch =
      cleanText.match(/(?:n[úu]mero(?:\s+da)?\s*(?:nfs-?e|nota(?:\s+fiscal)?|\s*da\s*nota)?|nfs-?e\s*(?:n[º°o]?\.?)|nota\s+fiscal\s*(?:n[º°o]?\.?))\s*[:\s#]?\s*(\d{1,12})/i) ||
      cleanText.match(/n[º°]\s*[:.]?\s*(\d{1,12})/i);
    if (numMatch) {
      numero = numMatch[1];
    } else {
      numero = file.name.replace(/\D/g, '').slice(0, 6) || '';
    }

    // 2. Data de emissão
    let dataIso = '';
    const dataMatch =
      cleanText.match(/(?:data(?:\s+e\s+hora)?(?:\s+d[ea]\s+emiss[ãa]o)?|compet[êe]ncia|emiss[ãa]o)\s*[:\s]*(\d{2}[\/.-]\d{2}[\/.-]\d{4})/i) ||
      cleanText.match(/(\d{2}\/\d{2}\/\d{4})/);
    if (dataMatch) {
      const parts = dataMatch[1].split(/[\/.-]/);
      if (parts.length === 3) {
        dataIso = `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
    }

    // 3. Valor
    let valor = 0;
    const valorMatch =
      cleanText.match(/(?:valor\s*(?:total|l[íi]quido|dos\s*servi[çc]os|do\s*servi[çc]o|da\s*nota|recebido)|total\s*(?:da\s*nota|l[íi]quido|dos\s*servi[çc]os))\s*[:\s]*R?\$?\s*([\d\.]*,\d{2})/i) ||
      cleanText.match(/R\$\s*([\d\.]*,\d{2})/i);
    if (valorMatch) {
      valor = parseBRNumber(valorMatch[1]);
    }

    // 4. Tomador / Cliente
    let clienteNome = '';
    let clienteDoc = '';
    const cnpjMatch = cleanText.match(/\b(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\b/g);
    const cpfMatch = cleanText.match(/\b(\d{3}\.\d{3}\.\d{3}-\d{2})\b/g);

    const tomadorSectionMatch = cleanText.match(/tomador[^\n\r]*?(?:nome|raz[ãa]o\s*social)?\s*[:\s-]*([^,.;\n]{3,60})/i);
    if (tomadorSectionMatch) {
      clienteNome = tomadorSectionMatch[1].trim();
    } else {
      const nomeMatch = cleanText.match(/(?:tomador|cliente|raz[ãa]o\s*social|nome\s*empresarial)\s*[:\s-]*([^,.;\n]{3,60})/i);
      if (nomeMatch) {
        clienteNome = nomeMatch[1].trim();
      }
    }

    const tomadorDocMatch = cleanText.match(/(?:tomador|cliente)[^]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{3}\.\d{3}\.\d{3}-\d{2})/i);
    if (tomadorDocMatch) {
      clienteDoc = onlyDigits(tomadorDocMatch[1]);
    } else if (cnpjMatch && cnpjMatch.length > 1) {
      clienteDoc = onlyDigits(cnpjMatch[1]);
    } else if (cpfMatch && cpfMatch.length > 0) {
      clienteDoc = onlyDigits(cpfMatch[0]);
    }

    // 5. Descrição / Discriminação
    let descricao = '';
    const descMatch = cleanText.match(/(?:discrimina[çc][ãa]o\s*(?:dos\s*servi[çc]os?|do\s*servi[çc]o)?|descri[çc][ãa]o\s*(?:dos\s*servi[çc]os?|do\s*servi[çc]o)?|servi[çc]os?\s*prestados?)\s*[:\s-]*([^]{5,250}?)(?=(?:c[oó]digo|valor|tribut|imposto|iss|inss|irrf|pis|cofins|dados|$))/i);
    if (descMatch) {
      descricao = descMatch[1].trim().replace(/\s+/g, ' ');
    }

    return {
      imagemPura: false,
      numero: numero.trim(),
      data: dataIso || todayISO(),
      valor: Number.isFinite(valor) ? valor : 0,
      descricao: descricao.slice(0, 200),
      clienteNome: clienteNome.slice(0, 100),
      clienteDoc,
      rawText: cleanText.slice(0, 500),
    };
  } catch (err) {
    console.error('Erro ao ler PDF:', err);
    return {
      imagemPura: true,
      numero: file.name.replace(/\D/g, '').slice(0, 6) || '',
      data: todayISO(),
      valor: 0,
      descricao: '',
      clienteNome: '',
      clienteDoc: '',
      erro: err.message,
    };
  }
}

/* ---------------------------------- OFX ---------------------------------- */
export function parseOFX(text) {
  const tag = (block, t) => {
    const m = block.match(new RegExp(`<${t}>([^<\\r\\n]*)`, 'i'));
    return m ? m[1].trim() : '';
  };
  const banco = tag(text, 'ORG') || (tag(text, 'BANKID') ? `Banco ${tag(text, 'BANKID')}` : 'Extrato OFX');
  const blocks = text.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]);
  const transacoes = blocks
    .map((b, i) => {
      const dt = tag(b, 'DTPOSTED');
      const valor = parseFloat(tag(b, 'TRNAMT').replace(',', '.'));
      return {
        id: tag(b, 'FITID') || `ofx-${i}-${dt}-${valor}`,
        data: dt.length >= 8 ? `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}` : '',
        descricao: tag(b, 'MEMO') || tag(b, 'NAME') || 'Movimentação',
        valor,
      };
    })
    .filter((t) => t.data && Number.isFinite(t.valor) && t.valor !== 0);
  if (!transacoes.length) throw new Error('Não encontramos movimentações neste arquivo OFX.');
  return { banco, transacoes };
}

/* ---------------------------------- CSV ---------------------------------- */
export function parseCSVRaw(text) {
  const res = Papa.parse(text.trim(), { skipEmptyLines: true });
  const rows = res.data.filter((r) => r.some((c) => String(c).trim()));
  if (rows.length < 2) throw new Error('O arquivo CSV não tem linhas suficientes.');
  return { header: rows[0].map((h) => String(h).trim()), rows: rows.slice(1) };
}

export function guessCSVMapping(header) {
  const find = (re) => header.findIndex((h) => re.test(h.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));
  return {
    data: Math.max(find(/data|date|dt/), 0),
    descricao: Math.max(find(/descri|historico|lancamento|memo|detalhe/), header.length > 1 ? 1 : 0),
    valor: Math.max(find(/valor|amount|quantia|montante/), header.length - 1),
  };
}

function parseDateBR(s) {
  const v = String(s).trim();
  let m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${pad(m[2])}-${pad(m[1])}`;
  }
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

export function applyCSVMapping({ rows }, map) {
  return rows
    .map((r, i) => ({
      id: `csv-${i}-${r[map.data]}-${r[map.valor]}`,
      data: parseDateBR(r[map.data]),
      descricao: String(r[map.descricao] ?? '').trim() || 'Movimentação',
      valor: parseBRNumber(r[map.valor]),
    }))
    .filter((t) => t.data && Number.isFinite(t.valor) && t.valor !== 0);
}

export const csvSignature = (header) => header.map((h) => h.toLowerCase()).join('|');

