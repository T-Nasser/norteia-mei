/**
 * Criptografia Ponta a Ponta (E2EE) para Dados Pessoais/Sensíveis (CPF, CNPJ, Razão Social, Telefone, E-mail).
 *
 * Como funciona:
 * - Usa exclusivamente a Web Crypto API nativa do navegador (AES-256-GCM + PBKDF2-SHA256 + HMAC-SHA256).
 * - A chave mestra do usuário (DEK) fica SOMENTE em memória RAM (variáveis não exportáveis `aesDekKey` / `hmacBlindKey`),
 *   jamais em localStorage ou sessionStorage.
 * - O banco de dados MariaDB armazena somente textos cifrados (`enc:v1:<iv>.<cipher>`) e hashes cegos HMAC para busca.
 * - Assim, quem acessa o banco pelo HeidiSQL não consegue visualizar CPFs, CNPJs, nomes ou telefones reais dos clientes.
 */

import { onlyDigits } from '@/lib/format';

const ENC_PREFIX = 'enc:v1:';
const WRAP_PREFIX = 'wrap:v1:';
const PBKDF2_ITERATIONS = 100000;

let aesDekKey = null;
let hmacBlindKey = null;

const te = new TextEncoder();
const td = new TextDecoder();

export const CAMPOS_SENSIVEIS_ENTIDADE = {
  empresa: ['cnpj', 'razaoSocial', 'nomeFantasia', 'nome', 'nomeContato', 'email', 'emailContato'],
  cliente: ['nome', 'doc', 'email', 'telefone'],
  recibo: [
    'clienteNome',
    'nomePagador',
    'docPagador',
    'clienteDoc',
    'telefonePagador',
    'clienteTelefone',
    'emailPagador',
    'clienteEmail',
  ],
  nota: ['numero', 'clienteNome', 'clienteDoc'],
  lead: ['nomeSolicitante', 'nome', 'emailSolicitante', 'email', 'telefoneSolicitante', 'telefone', 'mensagem'],
};

function getSubtle() {
  const subtle = globalThis?.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API indisponível neste navegador.');
  }
  return subtle;
}

function bytesToBase64Url(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) {
    bin += String.fromCharCode(arr[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToHex(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let hex = '';
  for (let i = 0; i < arr.length; i++) {
    hex += arr[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function derivarKek(senha, saltBytes) {
  const subtle = getSubtle();
  const baseKey = await subtle.importKey('raw', te.encode(String(senha || '')), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function hidratarCofreMemoria(dekBytes) {
  const subtle = getSubtle();
  const rawBytes = dekBytes instanceof Uint8Array ? dekBytes : new Uint8Array(dekBytes);

  // Separa subchave de cifragem (AES-GCM) e subchave de índice cego (HMAC-SHA256)
  const aesMaterial = await subtle.digest('SHA-256', rawBytes);
  const hmacSeed = new Uint8Array(rawBytes.length + 5);
  hmacSeed.set(rawBytes, 0);
  hmacSeed.set(te.encode('blind'), rawBytes.length);
  const hmacMaterial = await subtle.digest('SHA-256', hmacSeed);

  aesDekKey = await subtle.importKey('raw', aesMaterial, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
  hmacBlindKey = await subtle.importKey(
    'raw',
    hmacMaterial,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

/** Verifica se o cofre criptográfico está desbloqueado na memória RAM desta aba. */
export function isCofreAtivo() {
  return Boolean(aesDekKey && hmacBlindKey);
}

/** Limpa imediatamente as chaves criptográficas da memória RAM. */
export function limparCofreMemoria() {
  aesDekKey = null;
  hmacBlindKey = null;
}

/** Compatibilidade de nomenclatura com fluxos de logout/401. */
export const clearVaultKeysInMemory = limparCofreMemoria;

/** Verifica se um campo já está no formato cifrado `enc:v1:...`. */
export function isValorCifrado(val) {
  return typeof val === 'string' && val.startsWith(ENC_PREFIX);
}

/**
 * Cria o cofre pessoal do usuário no momento do cadastro:
 * - Gera uma DEK aleatória de 256 bits e um salt aleatório de 128 bits.
 * - Protege a DEK usando PBKDF2 derivado da senha antes de enviá-la ao MariaDB.
 */
export async function gerarCofreUsuario(senha) {
  const subtle = getSubtle();
  const dekBytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const saltBytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));

  const kek = await derivarKek(senha, saltBytes);
  const wrapped = await subtle.encrypt({ name: 'AES-GCM', iv }, kek, dekBytes);

  await hidratarCofreMemoria(dekBytes);
  const dekSessaoB64 = bytesToBase64Url(dekBytes);
  dekBytes.fill(0);

  return {
    kdfSalt: bytesToBase64Url(saltBytes),
    chaveDadosCifrada: `${WRAP_PREFIX}${bytesToBase64Url(iv)}.${bytesToBase64Url(wrapped)}`,
    dekSessaoB64,
  };
}

/**
 * Desbloqueia o cofre do usuário no login usando a senha + `KDF_SALT` + `CHAVE_DADOS_CIFRADA` vindos do PHP.
 */
export async function desbloquearCofreUsuario(senha, kdfSalt, chaveDadosCifrada) {
  if (!kdfSalt || typeof chaveDadosCifrada !== 'string' || !chaveDadosCifrada.startsWith(WRAP_PREFIX)) {
    throw new Error('Cofre de dados pessoais inválido ou ausente.');
  }
  const subtle = getSubtle();
  const body = chaveDadosCifrada.slice(WRAP_PREFIX.length);
  const [ivB64, cipherB64] = body.split('.');
  if (!ivB64 || !cipherB64) {
    throw new Error('Formato de chave cifrada inválido.');
  }

  const saltBytes = base64UrlToBytes(kdfSalt);
  const iv = base64UrlToBytes(ivB64);
  const cipherBytes = base64UrlToBytes(cipherB64);
  const kek = await derivarKek(senha, saltBytes);

  const plainDekBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, kek, cipherBytes);
  const dekBytes = new Uint8Array(plainDekBuf);
  await hidratarCofreMemoria(dekBytes);

  const dekSessaoB64 = bytesToBase64Url(dekBytes);
  dekBytes.fill(0);

  return { dekSessaoB64 };
}

/** Hidrata o cofre na memória RAM ao recarregar a página (via payload entregue pelo cookie HttpOnly selado). */
export async function hidratarCofreSessaoB64(dekSessaoB64) {
  if (typeof dekSessaoB64 !== 'string' || !dekSessaoB64.trim()) return false;
  const dekBytes = base64UrlToBytes(dekSessaoB64.trim());
  if (dekBytes.length !== 32) return false;
  await hidratarCofreMemoria(dekBytes);
  dekBytes.fill(0);
  return true;
}

/** Codifica/cifra um campo sensível para envio seguro ao backend (`enc:v1:<iv>.<cipher>`). */
export async function encodeCampoSensivel(valor) {
  if (valor === null || valor === undefined) return '';
  const texto = String(valor);
  if (!texto) return '';
  if (isValorCifrado(texto) || !aesDekKey) return texto;

  const subtle = getSubtle();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await subtle.encrypt({ name: 'AES-GCM', iv }, aesDekKey, te.encode(texto));
  return `${ENC_PREFIX}${bytesToBase64Url(iv)}.${bytesToBase64Url(cipherBuf)}`;
}

/** Decodifica/decifra um campo sensível recebido do backend em memória RAM. */
export async function decodeCampoSensivel(valor) {
  if (valor === null || valor === undefined) return '';
  const texto = String(valor);
  if (!texto || !isValorCifrado(texto)) return texto;
  if (!aesDekKey) return '';

  const body = texto.slice(ENC_PREFIX.length);
  const [ivB64, cipherB64] = body.split('.');
  if (!ivB64 || !cipherB64) return '';

  try {
    const subtle = getSubtle();
    const iv = base64UrlToBytes(ivB64);
    const cipherBytes = base64UrlToBytes(cipherB64);
    const plainBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, aesDekKey, cipherBytes);
    return td.decode(plainBuf);
  } catch {
    return '';
  }
}

/**
 * Gera Blind Index HMAC-SHA256 (64 hex chars) para consultas exatas de CPF/CNPJ no banco
 * sem expor o documento original.
 */
export async function gerarHashBuscaCega(valor) {
  const digits = onlyDigits(valor);
  if (!digits || !hmacBlindKey) return '';
  const subtle = getSubtle();
  const sig = await subtle.sign('HMAC', hmacBlindKey, te.encode(digits));
  return bytesToHex(sig);
}

/** Codifica todos os campos sensíveis configurados de um objeto antes de enviar para a API PHP. */
export async function encodeEntidadeSensivel(tipo, registro) {
  if (!registro || typeof registro !== 'object') return registro;
  const campos = CAMPOS_SENSIVEIS_ENTIDADE[tipo] || [];
  if (!campos.length || !isCofreAtivo()) return registro;

  const next = { ...registro };
  for (const campo of campos) {
    if (campo in next && next[campo] !== null && next[campo] !== undefined && next[campo] !== '') {
      next[campo] = await encodeCampoSensivel(next[campo]);
    }
  }
  return next;
}

/** Decodifica todos os campos sensíveis configurados de um objeto retornado pela API PHP. */
export async function decodeEntidadeSensivel(tipo, registro) {
  if (!registro || typeof registro !== 'object') return registro;
  const campos = CAMPOS_SENSIVEIS_ENTIDADE[tipo] || [];
  if (!campos.length) return registro;

  const next = { ...registro };
  for (const campo of campos) {
    if (campo in next && isValorCifrado(next[campo])) {
      next[campo] = await decodeCampoSensivel(next[campo]);
    }
  }
  return next;
}
