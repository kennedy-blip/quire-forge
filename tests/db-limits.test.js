import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { openDatabase } from '../src/db/open.js';
import { LIMITS } from '../src/db/schema.js';
import * as projects from '../src/db/projects.js';
import * as papers from '../src/db/papers.js';
import * as signatures from '../src/db/signatures.js';
import * as revisions from '../src/db/revisions.js';
import * as state from '../src/db/state.js';

const baseProject = {
  title: 'Book', pages: 48, trimW: 9601200, trimH: 13578840, caliperUm: 100,
  grainAxis: 'height', allowedSizes: [4, 8, 16, 32], foreEdgeTrimUm: 3000
};
const basePaper = { name: 'Paper', gsm: 90, caliperUm: 120, grainAxis: 'height', sheetW: 640 * 45720, sheetH: 900 * 45720 };

let db;
beforeEach(async () => {
  db = await openDatabase('qf-limits-' + Math.random().toString(36).slice(2));
});

function bulkAdd(db, store, rows) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const os = tx.objectStore(store);
    for (const r of rows) os.add(r);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

describe('database limits', () => {
  it('caps projects at 1000', async () => {
    const rows = [];
    for (let i = 0; i < LIMITS.projects; i += 1) {
      rows.push({ id: 'p' + i, title: 'P' + i, titleLower: 'p' + i, pages: 4, trimW: 1, trimH: 1, caliperUm: 100, grainAxis: 'height', allowedSizes: [4], foreEdgeTrimUm: 3000, rev: 1, createdAt: i, updatedAt: i });
    }
    await bulkAdd(db, 'projects', rows);
    await expect(projects.createProject(db, baseProject)).rejects.toMatchObject({ code: 'PROJECT_LIMIT' });
  });

  it('caps papers at 1000', async () => {
    const rows = [];
    for (let i = 0; i < LIMITS.papers; i += 1) {
      rows.push({ id: 'q' + i, name: 'Q' + i, nameLower: 'q' + i, gsm: 90, caliperUm: 120, grainAxis: 'height', sheetW: 1, sheetH: 1, rev: 1, createdAt: i, updatedAt: i });
    }
    await bulkAdd(db, 'papers', rows);
    await expect(papers.createPaper(db, basePaper)).rejects.toMatchObject({ code: 'PAPER_LIMIT' });
  });

  it('caps signatures at 20000 and allowed sizes at 12', async () => {
    const rows = [];
    for (let i = 0; i < LIMITS.signatures; i += 1) {
      rows.push({ id: 's' + i, projectId: 'proj', order: i, pages: 4, startPage: 1, blankPages: [], locked: false, rev: 1, createdAt: i, updatedAt: i });
    }
    await bulkAdd(db, 'signatures', rows);
    await expect(signatures.createSignature(db, { projectId: 'proj', order: 0, pages: 4, startPage: 1 })).rejects.toMatchObject({ code: 'SIGNATURE_LIMIT' });
    await expect(projects.createProject(db, { ...baseProject, allowedSizes: [4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52] })).rejects.toMatchObject({ code: 'ALLOWED_SIZES_INVALID' });
  });

  it('caps revisions at 5000 and prunes to 60 per resource', async () => {
    const rows = [];
    for (let i = 0; i < LIMITS.revisions; i += 1) {
      rows.push({ id: 'r' + i, resource: 'project', resourceId: 'shared', label: 'r', snapshot: '{}', byteSize: 2, createdAt: i });
    }
    await bulkAdd(db, 'revisions', rows);
    await expect(revisions.createRevision(db, { resource: 'project', resourceId: 'x', snapshot: '{}' })).rejects.toMatchObject({ code: 'REVISION_LIMIT' });
    await revisions.pruneForResource(db, 'project', 'shared');
    expect(await revisions.listRevisions(db, 'project', 'shared')).toHaveLength(60);
  });

  it('caps vaultState keys at 5000', async () => {
    const rows = [];
    for (let i = 0; i < LIMITS.vaultKeys; i += 1) rows.push({ key: 'pref:k' + i, value: i, updatedAt: i });
    await bulkAdd(db, 'vaultState', rows);
    await expect(state.setPref(db, 'overflow', 1)).rejects.toMatchObject({ code: 'STATE_LIMIT' });
  });

  it('caps signatures per project at 64', async () => {
    const sigs = [];
    for (let i = 0; i < 65; i += 1) sigs.push({ id: 'sig' + i, order: i, pages: 4, startPage: 1 + i * 4 });
    await expect(projects.saveProjectWithSignatures(db, baseProject, sigs)).rejects.toMatchObject({ code: 'SIGNATURE_LIMIT' });
  });
});
