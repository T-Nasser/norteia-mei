/**
 * Utilitários centrais de segurança no cliente:
 * - Política estrita Zero-Imagens (nenhuma imagem é aceita nem salva no banco)
 * - Validação real de assinatura mágica de PDF (%PDF-) e tamanho máximo
 * - Higienização de payloads de cópia de segurança contra Prototype Pollution e imagens legadas
 */

const IMAGE_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg',
  '.bmp', '.ico', '.heic', '.heif', '.avif', '.tiff', '.tif',
]);

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SVG_PATH_RE = /^([ML]\s*-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?\s*)+$/i;

/**
 * Valida e sanitiza assinatura vetorial SVG Path (somente comandos M/L com coordenadas numéricas).
 * Garante texto puro (~1 KB), zero HTML, zero scripts e zero imagens Base64.
 */
export function sanitizeSvgSignaturePath(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 8000) return '';
  return SVG_PATH_RE.test(trimmed) ? trimmed : '';
}

function getExtension(filename = '') {
  const idx = String(filename).lastIndexOf('.');
  return idx >= 0 ? String(filename).slice(idx).toLowerCase() : '';
}

/** Verifica se o arquivo selecionado é uma imagem pelo MIME type ou pela extensão. */
export function isImageFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  const ext = getExtension(file.name);
  return type.startsWith('image/') || IMAGE_EXTENSIONS.has(ext);
}

/**
 * Valida documentos aceitos pelo sistema (ex.: .pdf ou .xml), bloqueando imagens e arquivos adulterados.
 */
export async function validateAllowedDocumentFile(
  file,
  { allowedExtensions = ['.pdf'], maxMB = 5 } = {},
) {
  if (!file) {
    return { ok: false, error: 'Nenhum arquivo selecionado.' };
  }

  if (isImageFile(file)) {
    return {
      ok: false,
      error: 'O cadastro e envio de imagens está desativado no momento.',
    };
  }

  if (file.size > maxMB * 1024 * 1024) {
    return {
      ok: false,
      error: `O arquivo deve ter no máximo ${maxMB} MB.`,
    };
  }

  const ext = getExtension(file.name);
  const allowed = allowedExtensions.map((e) => e.toLowerCase());
  if (!allowed.includes(ext)) {
    return {
      ok: false,
      error: `Formato não permitido. Aceitos: ${allowed.join(', ')}.`,
    };
  }

  if (ext === '.pdf') {
    try {
      const header = await file.slice(0, 5).text();
      if (!header.startsWith('%PDF-')) {
        return {
          ok: false,
          error: 'O arquivo selecionado não possui assinatura válida de PDF.',
        };
      }
    } catch {
      return {
        ok: false,
        error: 'Não foi possível validar o arquivo PDF.',
      };
    }
  }

  return { ok: true, error: null };
}

function stripUnsafeKeys(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      clean[key] = stripUnsafeKeys(value[key], depth + 1);
    }
    return clean;
  }
  return value;
}

/**
 * Valida estrutura de backup JSON e remove imagens legadas (ex.: assinaturas Base64 antigas)
 * e chaves perigosas antes de aplicar no estado da aplicação.
 */
export function sanitizeBackupPayload(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== 'norteia-mei' || !obj.dados?.company || typeof obj.dados.company !== 'object') {
    throw new Error('Este arquivo não é uma cópia de segurança do Norteia MEI.');
  }

  const clean = stripUnsafeKeys(obj);
  const dados = clean.dados || {};

  if (Array.isArray(dados.recibos)) {
    dados.recibos = dados.recibos.map((r) => {
      const safeVetor = sanitizeSvgSignaturePath(r?.assinatura?.vetor || r?.assinaturaCanvas || '');
      return {
        ...r,
        assinaturaTipo: safeVetor ? 'desenhada' : 'nome',
        assinaturaCanvas: safeVetor,
        assinatura: {
          tipo: safeVetor ? 'desenhada' : 'digitada',
          vetor: safeVetor || null,
          imagem: null,
        },
      };
    });
  }

  if (dados.company && 'avatar' in dados.company) {
    delete dados.company.avatar;
  }
  if (dados.company && 'foto' in dados.company) {
    delete dados.company.foto;
  }

  return { ...clean, dados };
}
