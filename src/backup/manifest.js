// Backup manifest construction and verification.
import { unzipSync, zipSync } from 'fflate';

export const BACKUP_FORMAT = 'quire-forge-backup';
export const BACKUP_SCHEMA_VERSION = 2;
export const FIXED_MTIME = new Date(Date.UTC(1980, 0, 1, 0, 0, 0));
export const ENTRY_LIMIT_BYTES = 10 * 1024 * 1024;
export const TOTAL_LIMIT_BYTES = 25 * 1024 * 1024;

export const EXPECTED_PATHS = [
  'manifest.json',
  'data/projects.json',
  'data/papers.json',
  'data/signatures.json',
  'data/revisions.json',
  'data/vault-state.json'
];

function toBytes(bytes) {
  if (bytes instanceof Uint8Array || ArrayBuffer.isView(bytes)) {
    return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  if (typeof bytes === 'string') return new TextEncoder().encode(bytes);
  if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes);
  throw new Error('SHA256_INPUT_INVALID');
}

export async function sha256Bytes(bytes) {
  const input = toBytes(bytes);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function collectRecords(store) {
  const projects = Array.isArray(store.projects) ? store.projects : [];
  const papers = Array.isArray(store.papers) ? store.papers : [];
  const signatures = Array.isArray(store.signatures) ? store.signatures : [];
  const revisions = Array.isArray(store.revisions) ? store.revisions : [];
  const vault = (Array.isArray(store.vaultState) ? store.vaultState : []).filter((row) => !row.key.startsWith('queue:') && row.key !== 'sync:token');
  return {
    projects, papers, signatures, revisions, vaultState: vault,
    counts: { projects: projects.length, papers: papers.length, signatures: signatures.length, revisions: revisions.length, vaultState: vault.length }
  };
}

export async function buildBackupZip(store) {
  const records = collectRecords(store);
  const updatedAt = Math.max(
    0,
    ...records.projects.map((r) => r.updatedAt || 0),
    ...records.papers.map((r) => r.updatedAt || 0),
    ...records.signatures.map((r) => r.updatedAt || 0),
    ...records.revisions.map((r) => r.createdAt || 0),
    ...records.vaultState.map((r) => r.updatedAt || 0)
  );
  const manifest = {
    app: 'quire-forge',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date(updatedAt).toISOString(),
    counts: records.counts,
    files: []
  };
  const files = {
    'data/projects.json': new TextEncoder().encode(JSON.stringify(records.projects, null, 2) + '\n'),
    'data/papers.json': new TextEncoder().encode(JSON.stringify(records.papers, null, 2) + '\n'),
    'data/signatures.json': new TextEncoder().encode(JSON.stringify(records.signatures, null, 2) + '\n'),
    'data/revisions.json': new TextEncoder().encode(JSON.stringify(records.revisions, null, 2) + '\n'),
    'data/vault-state.json': new TextEncoder().encode(JSON.stringify(records.vaultState, null, 2) + '\n')
  };
  manifest.files = [];
  for (const path of Object.keys(files)) {
    manifest.files.push({ path, sha256: await sha256Bytes(files[path]), bytes: files[path].length });
  }
  manifest.files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2) + '\n');
  const zip = {};
  for (const path of Object.keys(files)) zip[path] = [files[path], { mtime: FIXED_MTIME }];
  zip['manifest.json'] = [manifestBytes, { mtime: FIXED_MTIME }];
  return zipSync(zip);
}

function validatePath(name) {
  if (typeof name !== 'string' || name.length === 0) throw new Error('BACKUP_EMPTY_PATH');
  if (name.indexOf('\\') !== -1) throw new Error('BACKUP_PATH_BACKSLASH');
  if (name.indexOf('\0') !== -1) throw new Error('BACKUP_PATH_NUL');
  if (name.startsWith('/') || /^[a-z]:/i.test(name)) throw new Error('BACKUP_ABSOLUTE');
  const segments = name.split('/');
  for (const seg of segments) {
    if (seg === '..') throw new Error('BACKUP_TRAVERSAL');
    if (seg === '') throw new Error('BACKUP_BAD_SEGMENT');
  }
}

export async function parseBackupZip(zipBytes) {
  const files = unzipSync(zipBytes, {
    filter: (file) => file.originalSize <= ENTRY_LIMIT_BYTES
  });
  const names = Object.keys(files);
  const seen = new Set();
  for (const name of names) {
    if (seen.has(name)) throw new Error('BACKUP_DUPLICATE:' + name);
    seen.add(name);
    validatePath(name);
  }
  const total = names.reduce((sum, name) => sum + files[name].length, 0);
  if (total > TOTAL_LIMIT_BYTES) throw new Error('BACKUP_TOO_LARGE');
  const allowed = new Set(EXPECTED_PATHS);
  for (const name of names) {
    if (!allowed.has(name)) throw new Error('BACKUP_UNKNOWN_PATH:' + name);
  }
  if (!files['manifest.json']) throw new Error('BACKUP_FORMAT');
  const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
  if (manifest.app !== 'quire-forge' || manifest.schemaVersion !== BACKUP_SCHEMA_VERSION) throw new Error('BACKUP_FORMAT');
  const perFile = [];
  for (const entry of manifest.files) {
    const bytes = files[entry.path];
    if (!bytes) {
      perFile.push({ path: entry.path, status: 'missing', expected: entry.sha256, actual: null });
      continue;
    }
    const actual = await sha256Bytes(bytes);
    perFile.push({ path: entry.path, status: actual === entry.sha256 ? 'ok' : 'mismatch', expected: entry.sha256, actual });
  }
  const allOk = perFile.every((f) => f.status === 'ok');
  return {
    manifest,
    files,
    perFile,
    allOk,
    counts: manifest.counts,
    exportedAt: manifest.exportedAt
  };
}

export async function readBackupJson(files, path) {
  const bytes = files[path];
  if (!bytes) return [];
  return JSON.parse(new TextDecoder().decode(bytes));
}
