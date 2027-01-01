// signatures store CRUD.
import { promisifyRequest, txComplete } from './open.js';
import { LIMITS } from './schema.js';
import { QfError } from '../engine/index.js';
import { newId, now } from './projects.js';

function fail(code) {
  throw new QfError(code, code);
}

export function validateSignature(input) {
  if (!input || typeof input !== 'object') fail('SIGNATURE_INVALID');
  if (!Number.isInteger(input.pages) || input.pages < 4 || input.pages > 64 || input.pages % 4 !== 0) fail('SIGNATURE_PAGES_INVALID');
  if (!Number.isInteger(input.startPage) || input.startPage < 1) fail('SIGNATURE_PAGES_INVALID');
  if (!Number.isInteger(input.order) || input.order < 0) fail('SIGNATURE_ORDER_INVALID');
  return {
    projectId: input.projectId,
    order: input.order,
    pages: input.pages,
    startPage: input.startPage,
    blankPages: Array.isArray(input.blankPages) ? input.blankPages.slice() : [],
    locked: Boolean(input.locked)
  };
}

export async function countSignatures(db) {
  const tx = db.transaction('signatures', 'readonly');
  return promisifyRequest(tx.objectStore('signatures').count());
}

export async function createSignature(db, input) {
  if (await countSignatures(db) >= LIMITS.signatures) fail('SIGNATURE_LIMIT');
  const base = validateSignature(input);
  const ts = now();
  const record = Object.assign({}, base, { id: newId(), rev: 1, createdAt: ts, updatedAt: ts });
  const tx = db.transaction('signatures', 'readwrite');
  tx.objectStore('signatures').add(record);
  await txComplete(tx);
  return record;
}

export async function getSignature(db, id) {
  const tx = db.transaction('signatures', 'readonly');
  return promisifyRequest(tx.objectStore('signatures').get(id));
}

export async function listSignatures(db, projectId) {
  const tx = db.transaction('signatures', 'readonly');
  const rows = await promisifyRequest(tx.objectStore('signatures').index('by_projectId').getAll(projectId));
  rows.sort((a, b) => a.order - b.order);
  return rows;
}

export async function updateSignature(db, id, patch) {
  const existing = await getSignature(db, id);
  if (!existing) fail('SIGNATURE_NOT_FOUND');
  const base = validateSignature(Object.assign({}, existing, patch, { id, projectId: existing.projectId }));
  const record = Object.assign({}, base, {
    id,
    rev: existing.rev + 1,
    createdAt: existing.createdAt,
    updatedAt: now()
  });
  const tx = db.transaction('signatures', 'readwrite');
  tx.objectStore('signatures').put(record);
  await txComplete(tx);
  return record;
}

export async function deleteSignature(db, id) {
  const tx = db.transaction('signatures', 'readwrite');
  tx.objectStore('signatures').delete(id);
  await txComplete(tx);
}
