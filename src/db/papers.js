// papers store CRUD.
import { promisifyRequest, txComplete } from './open.js';
import { LIMITS } from './schema.js';
import { requireTicks, QfError } from '../engine/index.js';
import { newId, now } from './projects.js';

function fail(code) {
  throw new QfError(code, code);
}

export function validatePaper(input) {
  if (!input || typeof input !== 'object') fail('PAPER_INVALID');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length === 0) fail('PAPER_NAME_REQUIRED');
  if (!Number.isInteger(input.gsm) || input.gsm < LIMITS.gsmMin || input.gsm > LIMITS.gsmMax) fail('PAPER_GSM_RANGE');
  if (!Number.isInteger(input.caliperUm) || input.caliperUm < LIMITS.caliperMin || input.caliperUm > LIMITS.caliperMax) fail('PAPER_CALIPER_RANGE');
  if (input.grainAxis !== 'width' && input.grainAxis !== 'height') fail('GRAIN_AXIS_INVALID');
  requireTicks(input.sheetW);
  requireTicks(input.sheetH);
  return {
    name,
    nameLower: name.toLowerCase(),
    gsm: input.gsm,
    caliperUm: input.caliperUm,
    grainAxis: input.grainAxis,
    sheetW: input.sheetW,
    sheetH: input.sheetH,
    notes: typeof input.notes === 'string' ? input.notes : ''
  };
}

export async function countPapers(db) {
  const tx = db.transaction('papers', 'readonly');
  return promisifyRequest(tx.objectStore('papers').count());
}

export async function createPaper(db, input) {
  if (await countPapers(db) >= LIMITS.papers) fail('PAPER_LIMIT');
  const base = validatePaper(input);
  const ts = now();
  const record = Object.assign({}, base, { id: newId(), rev: 1, createdAt: ts, updatedAt: ts });
  const tx = db.transaction('papers', 'readwrite');
  tx.objectStore('papers').add(record);
  await txComplete(tx);
  return record;
}

export async function getPaper(db, id) {
  const tx = db.transaction('papers', 'readonly');
  return promisifyRequest(tx.objectStore('papers').get(id));
}

export async function listPapers(db) {
  const tx = db.transaction('papers', 'readonly');
  const all = await promisifyRequest(tx.objectStore('papers').getAll());
  all.sort((a, b) => a.nameLower.localeCompare(b.nameLower));
  return all;
}

export async function updatePaper(db, id, patch) {
  const existing = await getPaper(db, id);
  if (!existing) fail('PAPER_NOT_FOUND');
  const base = validatePaper(Object.assign({}, existing, patch, { id }));
  const record = Object.assign({}, base, {
    id,
    rev: existing.rev + 1,
    createdAt: existing.createdAt,
    updatedAt: now()
  });
  const tx = db.transaction('papers', 'readwrite');
  tx.objectStore('papers').put(record);
  await txComplete(tx);
  return record;
}

export async function deletePaper(db, id) {
  const tx = db.transaction('papers', 'readwrite');
  tx.objectStore('papers').delete(id);
  await txComplete(tx);
}
