// Envelope crypto: PBKDF2-SHA-256 (600,000 iterations), AES-256-GCM, AAD
// quire-forge|{workspaceId}|{operationId}|kdfVersion=1. No logging of secrets.
export const KDF_VERSION = 1;
export const KDF_ITERATIONS = 600000;
export const SALT_BYTES = 16;
export const IV_BYTES = 12;

function b64encode(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64decode(str) {
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}

export function aadString(workspaceId, operationId, kdfVersion = KDF_VERSION) {
  return 'quire-forge|' + workspaceId + '|' + operationId + '|kdfVersion=' + kdfVersion;
}

export async function deriveKey(passphrase, salt, iterations = KDF_ITERATIONS) {
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) throw new Error('CRYPTO_UNSUPPORTED');
  const material = await subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function randomSalt(bytes = SALT_BYTES) {
  const salt = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(salt);
  return salt;
}

export async function encryptEnvelope(payload, { workspaceId, operationId, passphrase, salt, iterations = KDF_ITERATIONS, kdfVersion = KDF_VERSION } = {}) {
  if (!workspaceId || !operationId || !passphrase) throw new Error('ENVELOPE_INPUT_INVALID');
  const usedSalt = salt || await randomSalt();
  const key = await deriveKey(passphrase, usedSalt, iterations);
  const iv = new Uint8Array(IV_BYTES);
  globalThis.crypto.getRandomValues(iv);
  const aad = new TextEncoder().encode(aadString(workspaceId, operationId, kdfVersion));
  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    new TextEncoder().encode(typeof payload === 'string' ? payload : JSON.stringify(payload))
  );
  return {
    saltB64: b64encode(usedSalt),
    ivB64: b64encode(iv),
    ciphertextB64: b64encode(new Uint8Array(ciphertext)),
    kdfVersion,
    iterations
  };
}

export async function decryptEnvelope(envelope, passphrase, { workspaceId, operationId } = {}) {
  if (!envelope || !envelope.saltB64 || !envelope.ivB64 || !envelope.ciphertextB64) throw new Error('ENVELOPE_INVALID');
  const salt = b64decode(envelope.saltB64);
  const iv = b64decode(envelope.ivB64);
  const ciphertext = b64decode(envelope.ciphertextB64);
  const iterations = envelope.iterations || KDF_ITERATIONS;
  const kdfVersion = envelope.kdfVersion || KDF_VERSION;
  const key = await deriveKey(passphrase, salt, iterations);
  const aad = new TextEncoder().encode(aadString(workspaceId, operationId, kdfVersion));
  const plain = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    ciphertext
  );
  return new TextDecoder().decode(plain);
}

function bytesToArrayBuffer(zipBytes) {
  if (zipBytes instanceof Uint8Array || ArrayBuffer.isView(zipBytes)) {
    return new Uint8Array(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  }
  if (typeof zipBytes === 'string') return new TextEncoder().encode(zipBytes);
  if (zipBytes instanceof ArrayBuffer) return new Uint8Array(zipBytes);
  throw new Error('BACKUP_BYTES_INVALID');
}

export function encryptBackupBytes(zipBytes, passphrase) {
  if (!passphrase) throw new Error('ENVELOPE_INPUT_INVALID');
  return (async () => {
    const salt = await randomSalt();
    const key = await deriveKey(passphrase, salt, KDF_ITERATIONS);
    const iv = new Uint8Array(IV_BYTES);
    globalThis.crypto.getRandomValues(iv);
    const ciphertext = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      bytesToArrayBuffer(zipBytes)
    );
    const header = { format: 'quire-forge-backup', version: 1, encrypted: true, saltB64: b64encode(salt), ivB64: b64encode(iv), iterations: KDF_ITERATIONS };
    return new TextEncoder().encode(JSON.stringify(header) + '\n' + b64encode(new Uint8Array(ciphertext)));
  })();
}

export async function decryptBackupBytes(blob, passphrase) {
  const text = typeof blob === 'string' ? blob : new TextDecoder().decode(blob);
  const nl = text.indexOf('\n');
  if (nl === -1) throw new Error('BACKUP_FORMAT');
  const header = JSON.parse(text.slice(0, nl));
  if (!header || header.format !== 'quire-forge-backup' || header.encrypted !== true) throw new Error('BACKUP_FORMAT');
  const salt = b64decode(header.saltB64);
  const iv = b64decode(header.ivB64);
  const ciphertext = b64decode(text.slice(nl + 1).trim());
  const key = await deriveKey(passphrase, salt, header.iterations || KDF_ITERATIONS);
  const plain = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new Uint8Array(plain);
}

export const BACKUP_HEADER_FORMAT = 'quire-forge-backup';
