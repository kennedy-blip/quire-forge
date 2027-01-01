import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { openDatabase, closeDatabase, promisifyRequest, txComplete } from '../src/db/open.js';
import * as projects from '../src/db/projects.js';
import * as papers from '../src/db/papers.js';
import * as signatures from '../src/db/signatures.js';
import * as state from '../src/db/state.js';
import * as queue from '../src/db/queue.js';
import { exportBackup, getBackupValues, importBackup, applyBackup, mergeRecords, isEncryptedBackup } from '../src/backup/export.js';
import { parseBackupZip, buildBackupZip, FIXED_MTIME, TOTAL_LIMIT_BYTES } from '../src/backup/manifest.js';
import * as cryptoMod from '../src/sync/crypto.js';

const ROOT = join(import.meta.dirname, '..');

const projectInput = {
  title: 'Backup Book',
  author: 'A. Author',
  pages: 48,
  trimW: 9601200,
  trimH: 13578840,
  caliperUm: 100,
  grainAxis: 'height',
  paperId: null,
  allowedSizes: [4, 8, 16, 32],
  hingeTicks: 365760,
  squareTicks: 137160,
  turnInTicks: 685800,
  foreEdgeTrimUm: 3000,
  notes: '',
  tags: ['backup']
};

let db;
beforeEach(async () => {
  db = await openDatabase('qf-backup-' + Math.random().toString(36).slice(2));
});
afterEach(async () => {
  await closeDatabase(db);
});

async function seedProjects() {
  const p = await projects.createProject(db, projectInput);
  await papers.createPaper(db, { name: 'Munken', gsm: 90, caliperUm: 100, grainAxis: 'height', sheetW: 640 * 45720, sheetH: 900 * 45720 });
  await signatures.createSignature(db, { projectId: p.id, order: 0, pages: 32, startPage: 1, label: 'a', blankPages: [] });
  await state.setPref(db, 'zoom', 120);
  return p;
}

describe('backup export', () => {
  it('exports a valid zip with manifest and fixed mtime', async () => {
    const p = await seedProjects();
    const values = await getBackupValues(db);
    const { kind, bytes } = await exportBackup(db, values, null);
    expect(kind).toBe('zip');
    const files = unzipSync(bytes);
    const names = Object.keys(files).sort();
    expect(names).toEqual([
      'data/papers.json',
      'data/projects.json',
      'data/revisions.json',
      'data/signatures.json',
      'data/vault-state.json',
      'manifest.json'
    ]);
    const manifestRaw = new TextDecoder().decode(files['manifest.json']);
    const manifest = JSON.parse(manifestRaw);
    expect(manifest.app).toBe('quire-forge');
    expect(manifest.schemaVersion).toBe(2);
    expect(manifest.counts.projects).toBe(1);
    expect(manifest.counts.papers).toBe(1);
    expect(manifest.counts.signatures).toBe(1);
    expect(manifest.files).toHaveLength(5);
    expect(manifest.files.map((f) => f.path)).toEqual([
      'data/papers.json',
      'data/projects.json',
      'data/revisions.json',
      'data/signatures.json',
      'data/vault-state.json'
    ]);
    const parsed = await parseBackupZip(bytes);
    expect(parsed.allOk).toBe(true);
    expect(parsed.counts.projects).toBe(1);
    expect(parsed.exportedAt).toBeDefined();
    expect(p.id).toBeDefined();
  });

  it('encrypts the payload when a passphrase is given and round-trips', async () => {
    const values = await getBackupValues(db);
    await seedProjects();
    const fresh = await getBackupValues(db);
    const { kind, bytes } = await exportBackup(db, fresh, 'correct-horse-battery-staple');
    expect(kind).toBe('qfbak');
    expect(await isEncryptedBackup(bytes)).toBe(true);
    // wrong passphrase must fail
    await expect(importBackup(db, bytes, { passphrase: 'wrong-passphrase' })).rejects.toThrow();
    const { parsed, bytes: zipBytes } = await importBackup(db, bytes, { passphrase: 'correct-horse-battery-staple' });
    expect(parsed.allOk).toBe(true);
    const other = unzipSync(zipBytes);
    expect(Object.keys(other).sort()).toContain('manifest.json');
  });

  it('fails to import an encrypted backup without a passphrase', async () => {
    await seedProjects();
    const values = await getBackupValues(db);
    const { bytes } = await exportBackup(db, values, 'pass-phrase-123');
    await expect(importBackup(db, bytes)).rejects.toMatchObject({ code: 'BACKUP_ENCRYPTED_NO_PASSPHRASE' });
  });
});

describe('parseBackupZip validation', () => {
  it('rejects unknown paths inside the archive', async () => {
    const files = { 'manifest.json': new TextEncoder().encode(JSON.stringify({ app: 'quire-forge', schemaVersion: 2, files: [] })) };
    // zip built without data/ entries; paths are not in the allowed set
    const { zipSync } = await import('fflate');
    const bytes = zipSync({ 'evil.sh': new TextEncoder().encode('x'), 'manifest.json': new TextEncoder().encode(JSON.stringify({ app: 'quire-forge', schemaVersion: 2, files: [] })) });
    await expect(parseBackupZip(bytes)).rejects.toThrow('BACKUP_UNKNOWN_PATH');
  });

  it('rejects manifest paths with traversal', async () => {
    const { zipSync } = await import('fflate');
    const bytes = zipSync({ '../manifest.json': new TextEncoder().encode('x') });
    await expect(parseBackupZip(bytes)).rejects.toThrow();
  });

  it('reports a per-file checksum status for every manifest entry', async () => {
    await seedProjects();
    const values = await getBackupValues(db);
    const zipBytes = await buildBackupZip(values);
    const parsed = await parseBackupZip(zipBytes);
    expect(parsed.perFile).toHaveLength(5);
    for (const f of parsed.perFile) expect(f.status).toBe('ok');
    expect(parsed.allOk).toBe(true);
  });

  it('flags a corrupted file as a checksum mismatch', async () => {
    await seedProjects();
    const values = await getBackupValues(db);
    const zipBytes = await buildBackupZip(values);
    const files = unzipSync(zipBytes);
    files['data/papers.json'] = new TextEncoder().encode('[{"id":"tampered"}]');
    const { zipSync } = await import('fflate');
    const tampered = zipSync(files);
    const parsed = await parseBackupZip(tampered);
    const paper = parsed.perFile.find((f) => f.path === 'data/papers.json');
    expect(paper.status).toBe('mismatch');
    expect(parsed.allOk).toBe(false);
  });
});

describe('applyBackup', () => {
  beforeEach(async () => {
    await seedProjects();
  });

  it('replaces the store contents atomically', async () => {
    // Export from a fresh workspace
    const other = await openDatabase('qf-backup-other-' + Math.random().toString(36).slice(2));
    await projects.createProject(other, { ...projectInput, title: 'Foreign Book', notes: '' });
    const otherValues = await getBackupValues(other);
    const { bytes } = await exportBackup(other, otherValues, null);
    const parsed = await parseBackupZip(bytes);
    const result = await applyBackup(db, parsed, 'replace');
    expect(result.projects).toBe(1);
    expect(await projects.listProjects(db)).toHaveLength(1);
    expect((await projects.listProjects(db))[0].title).toBe('Foreign Book');
    await closeDatabase(other);
  });

  it('merges by taking the greater revision, ties keep local', () => {
    const merged = mergeRecords(
      [{ id: 'a', rev: 2, title: 'local' }, { id: 'b', rev: 1, title: 'localB' }],
      [{ id: 'a', rev: 3, title: 'imported' }, { id: 'b', rev: 1, title: 'importedB' }, { id: 'c', rev: 1, title: 'new' }]
    );
    expect(merged).toHaveLength(3);
    expect(merged.find((r) => r.id === 'a').title).toBe('imported');
    expect(merged.find((r) => r.id === 'b').title).toBe('localB');
    expect(merged.find((r) => r.id === 'c').title).toBe('new');
  });

  it('merges vaultState by key', () => {
    const merged = mergeRecords(
      [{ key: 'pref:zoom', value: 40, rev: 2 }, { key: 'pref:other', value: true, rev: 1 }],
      [{ key: 'pref:zoom', value: 60, rev: 1 }, { key: 'pref:new', value: 9, rev: 1 }],
      'key'
    );
    expect(merged.find((r) => r.key === 'pref:zoom').value).toBe(40);
    expect(merged.find((r) => r.key === 'pref:new').value).toBe(9);
  });

  it('applies merge from a backup into the existing store', async () => {
    const before = await projects.listProjects(db);
    expect(before).toHaveLength(1);
    const other = await openDatabase('qf-backup-other-' + Math.random().toString(36).slice(2));
    await projects.createProject(other, { ...projectInput, title: 'Foreign Book' });
    const values = await getBackupValues(other);
    const { bytes } = await exportBackup(other, values, null);
    const parsed = await parseBackupZip(bytes);
    const result = await applyBackup(db, parsed, 'merge');
    expect(result.projects).toBe(2);
    const after = await projects.listProjects(db);
    expect(after.map((p) => p.title).sort()).toEqual(['Backup Book', 'Foreign Book']);
    await closeDatabase(other);
  });
});

describe('mergeRecords', () => {
  it('handles empty inputs', () => {
    expect(mergeRecords([], [])).toEqual([]);
    expect(mergeRecords([{ id: 'x', rev: 1 }], [])).toEqual([{ id: 'x', rev: 1 }]);
  });
});
