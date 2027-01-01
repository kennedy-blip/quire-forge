// Backup export and import. Apply is one readwrite transaction across all five stores.
import { buildBackupZip, parseBackupZip, FIXED_MTIME } from './manifest.js';
import { encryptBackupBytes, decryptBackupBytes } from '../sync/crypto.js';
import { promisifyRequest, txComplete } from '../db/open.js';
import { LIMITS } from '../db/schema.js';
import { QfError } from '../engine/index.js';

export async function exportBackup(db, store, passphrase) {
  const records = collect(store);
  const zip = await buildBackupZip(records);
  if (passphrase) {
    const encrypted = await encryptBackupBytes(zip, passphrase);
    return { kind: 'qfbak', bytes: encrypted, counts: records.counts, exportedAt: records.exportedAt };
  }
  return { kind: 'zip', bytes: zip, counts: records.counts, exportedAt: records.exportedAt };
}

function collect(store) {
  return {
    projects: store.projects || [],
    papers: store.papers || [],
    signatures: store.signatures || [],
    revisions: store.revisions || [],
    vaultState: store.vaultState || []
  };
}

export async function getBackupValues(db) {
  const [projects, papers, signatures, revisionsRows, vaultRows] = await Promise.all([
    promisifyRequest(db.transaction('projects', 'readonly').objectStore('projects').getAll()),
    promisifyRequest(db.transaction('papers', 'readonly').objectStore('papers').getAll()),
    promisifyRequest(db.transaction('signatures', 'readonly').objectStore('signatures').getAll()),
    promisifyRequest(db.transaction('revisions', 'readonly').objectStore('revisions').getAll()),
    promisifyRequest(db.transaction('vaultState', 'readonly').objectStore('vaultState').getAll())
  ]);
  return {
    projects, papers, signatures, revisions: revisionsRows, vaultState: vaultRows,
    counts: { projects: projects.length, papers: papers.length, signatures: signatures.length, revisions: revisionsRows.length, vaultState: vaultRows.filter((r) => !r.key.startsWith('queue:') && r.key !== 'sync:token').length }
  };
}

export async function importBackup(db, bytes, options = {}) {
  const passphrase = options.passphrase;
  const isQfbak = await isEncryptedBackup(bytes);
  let zipBytes = bytes;
  if (isQfbak) {
    if (!passphrase) throw new QfError('BACKUP_ENCRYPTED_NO_PASSPHRASE', 'Backup is encrypted; passphrase required');
    zipBytes = await decryptBackupBytes(bytes, passphrase);
  }
  const parsed = await parseBackupZip(zipBytes);
  return { parsed, bytes: zipBytes };
}

export async function isEncryptedBackup(bytes) {
  try {
    const text = new TextDecoder().decode(bytes);
    const nl = text.indexOf('\n');
    if (nl === -1) return false;
    const header = JSON.parse(text.slice(0, nl));
    return header && header.format === 'quire-forge-backup' && header.encrypted === true;
  } catch (e) {
    return false;
  }
}

export function mergeRecords(local, imported, keyField = 'id') {
  const out = new Map();
  for (const r of local) out.set(r[keyField], r);
  for (const r of imported) {
    const prev = out.get(r[keyField]);
    if (!prev) {
      out.set(r[keyField], r);
      continue;
    }
    const rev = Number(r.rev || 0);
    const prevRev = Number(prev.rev || 0);
    // greater rev wins; ties keep local
    if (rev > prevRev) out.set(r[keyField], r);
  }
  return Array.from(out.values());
}

export async function applyBackup(db, parsed, mode) {
  if (mode !== 'merge' && mode !== 'replace') throw new QfError('BACKUP_MODE_INVALID', 'BACKUP_MODE_INVALID');
  const files = parsed.files;
  const projects = mode === 'merge'
    ? mergeRecords(await allFromStore(db, 'projects'), await readJson(files, 'data/projects.json'))
    : await readJson(files, 'data/projects.json');
  const papers = mode === 'merge'
    ? mergeRecords(await allFromStore(db, 'papers'), await readJson(files, 'data/papers.json'))
    : await readJson(files, 'data/papers.json');
  const signatures = mode === 'merge'
    ? mergeRecords(await allFromStore(db, 'signatures'), await readJson(files, 'data/signatures.json'))
    : await readJson(files, 'data/signatures.json');
  const revisions = mode === 'merge'
    ? mergeRecords(await allFromStore(db, 'revisions'), await readJson(files, 'data/revisions.json'))
    : await readJson(files, 'data/revisions.json');
  const vault = mode === 'merge'
    ? mergeRecords(await allFromStore(db, 'vaultState'), await readJson(files, 'data/vault-state.json'), 'key')
    : await readJson(files, 'data/vault-state.json');

  const tx = db.transaction(['projects', 'papers', 'signatures', 'revisions', 'vaultState'], 'readwrite');
  const stores = { projects: tx.objectStore('projects'), papers: tx.objectStore('papers'), signatures: tx.objectStore('signatures'), revisions: tx.objectStore('revisions'), vaultState: tx.objectStore('vaultState') };
  if (mode === 'replace') {
    for (const name of ['projects', 'papers', 'signatures', 'revisions', 'vaultState']) stores[name].clear();
  }
  for (const p of projects) stores.projects.put(p);
  for (const p of papers) stores.papers.put(p);
  for (const p of signatures) stores.signatures.put(p);
  for (const p of revisions) stores.revisions.put(p);
  for (const p of vault) stores.vaultState.put(p);
  await txComplete(tx);
  return { projects: projects.length, papers: papers.length, signatures: signatures.length, revisions: revisions.length, vaultState: vault.length };
}

async function allFromStore(db, name) {
  const tx = db.transaction(name, 'readonly');
  return promisifyRequest(tx.objectStore(name).getAll());
}

async function readJson(files, path) {
  const bytes = files[path];
  if (!bytes) return [];
  return JSON.parse(new TextDecoder().decode(bytes));
}
