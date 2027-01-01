// projects store CRUD with limit enforcement and transactional saves.
import { promisifyRequest, txComplete } from './open.js';
import { LIMITS, DEFAULTS } from './schema.js';
import { requireTicks, QfError } from '../engine/index.js';

export function newId() {
  return crypto.randomUUID();
}

export function now() {
  return Date.now();
}

function fail(code) {
  throw new QfError(code, code);
}

export function validateProject(input) {
  if (!input || typeof input !== 'object') fail('PROJECT_INVALID');
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length === 0) fail('PROJECT_TITLE_REQUIRED');
  const pages = input.pages;
  if (!Number.isInteger(pages) || pages < LIMITS.pagesMin || pages > LIMITS.pagesMax) fail('PAGES_RANGE');
  requireTicks(input.trimW);
  requireTicks(input.trimH);
  if (!Number.isInteger(input.caliperUm) || input.caliperUm < LIMITS.caliperMin || input.caliperUm > LIMITS.caliperMax) fail('PAPER_CALIPER_RANGE');
  if (input.grainAxis !== 'width' && input.grainAxis !== 'height') fail('GRAIN_AXIS_INVALID');
  if (!Array.isArray(input.allowedSizes) || input.allowedSizes.length < 1 || input.allowedSizes.length > LIMITS.allowedSizes) fail('ALLOWED_SIZES_INVALID');
  const seen = new Set();
  for (const s of input.allowedSizes) {
    if (!Number.isInteger(s) || s < 4 || s > 64 || s % 4 !== 0 || seen.has(s)) fail('ALLOWED_SIZES_INVALID');
    seen.add(s);
  }
  if (!Number.isInteger(input.foreEdgeTrimUm) || input.foreEdgeTrimUm < LIMITS.foreEdgeTrimMin || input.foreEdgeTrimUm > LIMITS.foreEdgeTrimMax) fail('TRIM_ALLOWANCE_RANGE');
  requireTicks(input.hingeTicks === undefined ? DEFAULTS.hingeTicks : input.hingeTicks);
  requireTicks(input.squareTicks === undefined ? DEFAULTS.squareTicks : input.squareTicks);
  requireTicks(input.turnInTicks === undefined ? DEFAULTS.turnInTicks : input.turnInTicks);
  return {
    title,
    titleLower: title.toLowerCase(),
    author: typeof input.author === 'string' ? input.author : '',
    pages,
    trimW: input.trimW,
    trimH: input.trimH,
    caliperUm: input.caliperUm,
    grainAxis: input.grainAxis,
    paperId: typeof input.paperId === 'string' && input.paperId ? input.paperId : null,
    allowedSizes: input.allowedSizes.slice(),
    hingeTicks: input.hingeTicks === undefined ? DEFAULTS.hingeTicks : input.hingeTicks,
    squareTicks: input.squareTicks === undefined ? DEFAULTS.squareTicks : input.squareTicks,
    turnInTicks: input.turnInTicks === undefined ? DEFAULTS.turnInTicks : input.turnInTicks,
    foreEdgeTrimUm: input.foreEdgeTrimUm,
    notes: typeof input.notes === 'string' ? input.notes : '',
    tags: Array.isArray(input.tags) ? input.tags.filter((t) => typeof t === 'string') : []
  };
}

export function applyDefaults(input) {
  return Object.assign({}, input, {
    author: input.author || '',
    paperId: input.paperId || null,
    allowedSizes: input.allowedSizes || DEFAULTS.allowedSizes.slice(),
    hingeTicks: input.hingeTicks === undefined ? DEFAULTS.hingeTicks : input.hingeTicks,
    squareTicks: input.squareTicks === undefined ? DEFAULTS.squareTicks : input.squareTicks,
    turnInTicks: input.turnInTicks === undefined ? DEFAULTS.turnInTicks : input.turnInTicks,
    foreEdgeTrimUm: input.foreEdgeTrimUm === undefined ? DEFAULTS.foreEdgeTrimUm : input.foreEdgeTrimUm,
    notes: input.notes || '',
    tags: input.tags || []
  });
}

export async function countProjects(db) {
  const tx = db.transaction('projects', 'readonly');
  return promisifyRequest(tx.objectStore('projects').count());
}

export async function createProject(db, input) {
  if (await countProjects(db) >= LIMITS.projects) fail('PROJECT_LIMIT');
  const base = validateProject(applyDefaults(input));
  const ts = now();
  const record = Object.assign({}, base, {
    id: newId(),
    rev: 1,
    createdAt: ts,
    updatedAt: ts
  });
  const tx = db.transaction('projects', 'readwrite');
  tx.objectStore('projects').add(record);
  await txComplete(tx);
  return record;
}

export async function getProject(db, id) {
  const tx = db.transaction('projects', 'readonly');
  return promisifyRequest(tx.objectStore('projects').get(id));
}

export async function listProjects(db) {
  const tx = db.transaction('projects', 'readonly');
  const all = await promisifyRequest(tx.objectStore('projects').getAll());
  all.sort((a, b) => b.updatedAt - a.updatedAt);
  return all;
}

export async function updateProject(db, id, patch) {
  const existing = await getProject(db, id);
  if (!existing) fail('PROJECT_NOT_FOUND');
  const merged = applyDefaults(Object.assign({}, existing, patch, { id, title: patch.title === undefined ? existing.title : patch.title }));
  const base = validateProject(merged);
  const record = Object.assign({}, base, {
    id,
    rev: existing.rev + 1,
    createdAt: existing.createdAt,
    updatedAt: now()
  });
  const tx = db.transaction('projects', 'readwrite');
  tx.objectStore('projects').put(record);
  await txComplete(tx);
  return record;
}

export async function deleteProject(db, id) {
  const tx = db.transaction(['projects', 'signatures'], 'readwrite');
  tx.objectStore('projects').delete(id);
  const index = tx.objectStore('signatures').index('by_projectId');
  const keys = await promisifyRequest(index.getAllKeys(id));
  for (const key of keys) tx.objectStore('signatures').delete(key);
  await txComplete(tx);
}

// T2: project, its signature records and one revision snapshot in one transaction.
export async function saveProjectWithSignatures(db, projectInput, signatures, revisionLabel) {
  if (!Array.isArray(signatures) || signatures.length > LIMITS.signaturesPerProject) fail('SIGNATURE_LIMIT');
  const existing = projectInput.id ? await getProject(db, projectInput.id) : null;
  const ts = now();
  let record;
  if (existing) {
    const merged = applyDefaults(Object.assign({}, existing, projectInput, { id: existing.id }));
    const base = validateProject(merged);
    record = Object.assign({}, base, {
      id: existing.id,
      rev: existing.rev + 1,
      createdAt: existing.createdAt,
      updatedAt: ts
    });
  } else {
    if (await countProjects(db) >= LIMITS.projects) fail('PROJECT_LIMIT');
    const base = validateProject(applyDefaults(projectInput));
    record = Object.assign({}, base, { id: newId(), rev: 1, createdAt: ts, updatedAt: ts });
  }
  const tx = db.transaction(['projects', 'signatures', 'revisions'], 'readwrite');
  tx.objectStore('projects').put(record);
  const sigStore = tx.objectStore('signatures');
  const projectId = record.id;
  const kept = new Set(signatures.map((s) => s.id));
  const idx = sigStore.index('by_projectId');
  const oldKeys = await promisifyRequest(idx.getAllKeys(projectId));
  for (const key of oldKeys) {
    if (!kept.has(key)) sigStore.delete(key);
  }
  for (const s of signatures) {
    const prev = await promisifyRequest(sigStore.get(s.id));
    const rec = Object.assign({}, s, {
      id: s.id || newId(),
      projectId,
      order: Number.isInteger(s.order) ? s.order : 0,
      pages: s.pages,
      startPage: s.startPage,
      blankPages: Array.isArray(s.blankPages) ? s.blankPages : [],
      locked: Boolean(s.locked),
      rev: prev ? prev.rev + 1 : 1,
      createdAt: prev ? prev.createdAt : ts,
      updatedAt: ts
    });
    sigStore.put(rec);
  }
  const snapshot = JSON.stringify({ project: record, signatures });
  const rev = {
    id: newId(),
    resource: 'project',
    resourceId: projectId,
    label: revisionLabel || 'save',
    snapshot,
    byteSize: snapshot.length,
    createdAt: ts
  };
  tx.objectStore('revisions').add(rev);
  await txComplete(tx);
  await pruneRevisions(db, 'project', projectId);
  return { project: record, revision: rev };
}

export async function pruneRevisions(db, resource, resourceId) {
  const tx = db.transaction('revisions', 'readwrite');
  const idx = tx.objectStore('revisions').index('by_resource');
  const rows = await promisifyRequest(idx.getAll(resourceId === undefined ? resource : [resource, resourceId]));
  const list = Array.isArray(rows) ? rows : [];
  list.sort((a, b) => b.createdAt - a.createdAt);
  let removed = 0;
  for (let i = LIMITS.revisionsPerResource; i < list.length; i += 1) {
    tx.objectStore('revisions').delete(list[i].id);
    removed += 1;
  }
  await txComplete(tx);
  return removed;
}
