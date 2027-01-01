import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { openDatabase, closeDatabase, promisifyRequest, txComplete } from '../src/db/open.js';
import * as projects from '../src/db/projects.js';
import * as papers from '../src/db/papers.js';
import * as signatures from '../src/db/signatures.js';
import * as revisions from '../src/db/revisions.js';
import * as state from '../src/db/state.js';
import * as queue from '../src/db/queue.js';

const projectInput = {
  title: 'Test Book',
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
  tags: ['demo']
};

let db;

beforeEach(async () => {
  db = await openDatabase('qf-crud-' + Math.random().toString(36).slice(2));
});

describe('project CRUD', () => {
  it('creates, reads, updates and deletes a project', async () => {
    const p = await projects.createProject(db, projectInput);
    expect(p.rev).toBe(1);
    expect(p.titleLower).toBe('test book');
    const got = await projects.getProject(db, p.id);
    expect(got.title).toBe('Test Book');
    const upd = await projects.updateProject(db, p.id, { pages: 64, notes: 'changed' });
    expect(upd.rev).toBe(2);
    expect(upd.pages).toBe(64);
    const list = await projects.listProjects(db);
    expect(list).toHaveLength(1);
    await projects.deleteProject(db, p.id);
    expect(await projects.getProject(db, p.id)).toBeUndefined();
  });

  it('rejects out-of-range ticks', async () => {
    await expect(projects.createProject(db, { ...projectInput, trimW: 0 })).rejects.toMatchObject({ code: 'TICKS_RANGE' });
    await expect(projects.createProject(db, { ...projectInput, trimW: 100000000001 })).rejects.toMatchObject({ code: 'TICKS_RANGE' });
  });

  it('saves project, signatures and a revision in one transaction', async () => {
    const { project } = await projects.saveProjectWithSignatures(db, projectInput, [
      { id: 'sig-1', order: 0, pages: 32, startPage: 1, blankPages: [] },
      { id: 'sig-2', order: 1, pages: 16, startPage: 33, blankPages: [] }
    ], 'plan');
    const sigs = await signatures.listSignatures(db, project.id);
    expect(sigs).toHaveLength(2);
    expect(sigs[0].order).toBe(0);
    expect(sigs[1].startPage).toBe(33);
    const revs = await revisions.listRevisions(db, 'project', project.id);
    expect(revs).toHaveLength(1);
    expect(revs[0].label).toBe('plan');
    expect(revs[0].byteSize).toBe(revs[0].snapshot.length);
  });

  it('deleting a project removes its signatures', async () => {
    const { project } = await projects.saveProjectWithSignatures(db, projectInput, [
      { id: 'sig-1', order: 0, pages: 32, startPage: 1, blankPages: [] }
    ]);
    await projects.deleteProject(db, project.id);
    expect(await signatures.listSignatures(db, project.id)).toHaveLength(0);
  });
});

describe('paper CRUD', () => {
  it('creates and lists papers', async () => {
    const a = await papers.createPaper(db, { name: 'Munken', gsm: 90, caliperUm: 120, grainAxis: 'height', sheetW: 640 * 45720, sheetH: 900 * 45720 });
    await papers.createPaper(db, { name: 'Arena', gsm: 80, caliperUm: 100, grainAxis: 'width', sheetW: 900 * 45720, sheetH: 640 * 45720 });
    const list = await papers.listPapers(db);
    expect(list.map((p) => p.name)).toEqual(['Arena', 'Munken']);
    const upd = await papers.updatePaper(db, a.id, { gsm: 95 });
    expect(upd.rev).toBe(2);
  });
});

describe('vault state and queue', () => {
  it('stores prefs and queue entries', async () => {
    await state.setPref(db, 'zoom', 120);
    expect(await state.getPref(db, 'zoom', 40)).toBe(120);
    const entry = await queue.enqueue(db, { resource: 'projects', resourceId: 'abc', kind: 'update', payload: { rev: 2 } });
    expect(entry.operationId).toMatch(/^[a-f0-9-]{36}$/);
    expect(await queue.queueLength(db)).toBe(1);
    const list = await queue.listQueue(db);
    expect(list[0].resource).toBe('projects');
    await queue.dequeue(db, entry.operationId);
    expect(await queue.queueLength(db)).toBe(0);
  });

  it('prunes revisions per resource to 60', async () => {
    const { project } = await projects.saveProjectWithSignatures(db, projectInput, []);
    for (let i = 0; i < 70; i += 1) {
      await revisions.createRevision(db, { resource: 'project', resourceId: project.id, label: 'r' + i, snapshot: JSON.stringify({ i }) });
    }
    await revisions.pruneForResource(db, 'project', project.id);
    const rows = await revisions.listRevisions(db, 'project', project.id);
    expect(rows).toHaveLength(60);
  });

  it('runs multi-store writes atomically', async () => {
    const tx = db.transaction(['projects', 'papers'], 'readwrite');
    tx.objectStore('projects').add({ id: 'p1', title: 'A', titleLower: 'a', updatedAt: 1 });
    tx.objectStore('papers').add({ id: 'q1', name: 'B', nameLower: 'b', updatedAt: 1 });
    await txComplete(tx);
    expect(await projects.getProject(db, 'p1')).toBeTruthy();
    expect(await papers.getPaper(db, 'q1')).toBeTruthy();
  });
});

describe('close and reopen', () => {
  it('persists records across reopen', async () => {
    const name = 'qf-crud-persist';
    const first = await openDatabase(name);
    const p = await projects.createProject(first, projectInput);
    closeDatabase(first);
    const second = await openDatabase(name);
    expect(await projects.getProject(second, p.id)).toBeTruthy();
    closeDatabase(second);
  });
});
