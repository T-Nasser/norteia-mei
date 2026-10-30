/**
 * Leitura de arquivos no navegador (nada é enviado a servidor):
 * - XML da NFS-e (padrão nacional e alguns layouts municipais comuns)
 * - Extrato OFX
 * - Extrato CSV (com mapeamento de colunas)
 */
import Papa from 'papaparse';
import { parseBRNumber, onlyDigits } from './format';
import { pad } from './dates';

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

