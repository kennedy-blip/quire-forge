// revisions store CRUD with per-resource pruning.
import { promisifyRequest, txComplete } from './open.js';
import { LIMITS } from './schema.js';
import { QfError } from '../engine/index.js';
import { newId, now } from './projects.js';

function fail(code) {
  throw new QfError(code, code);
}

export function validateRevision(input) {
  if (!input || typeof input !== 'object') fail('REVISION_INVALID');
  if (!['project', 'paper', 'signature'].includes(input.resource)) fail('REVISION_RESOURCE_INVALID');
  if (typeof input.resourceId !== 'string' || input.resourceId.length === 0) fail('REVISION_RESOURCE_INVALID');
  if (typeof input.snapshot !== 'string') fail('REVISION_SNAPSHOT_INVALID');
  return {
    resource: input.resource,
    resourceId: input.resourceId,
    label: typeof input.label === 'string' ? input.label : 'revision',
    snapshot: input.snapshot,
    byteSize: typeof input.byteSize === 'number' ? input.byteSize : input.snapshot.length,
    createdAt: Number.isInteger(input.createdAt) ? input.createdAt : now()
  };
}

export async function countRevisions(db) {
  const tx = db.transaction('revisions', 'readonly');
  return promisifyRequest(tx.objectStore('revisions').count());
}

export async function createRevision(db, input) {
  if (await countRevisions(db) >= LIMITS.revisions) fail('REVISION_LIMIT');
  const base = validateRevision(input);
  const record = Object.assign({}, base, { id: newId() });
  const tx = db.transaction('revisions', 'readwrite');
  tx.objectStore('revisions').add(record);
  await txComplete(tx);
  return record;
}

export async function listRevisions(db, resource, resourceId) {
  const tx = db.transaction('revisions', 'readonly');
  const rows = await promisifyRequest(tx.objectStore('revisions').index('by_resource').getAll([resource, resourceId]));
  rows.sort((a, b) => b.createdAt - a.createdAt);
  return rows;
}

export async function pruneForResource(db, resource, resourceId) {
  const rows = await listRevisions(db, resource, resourceId);
  const tx = db.transaction('revisions', 'readwrite');
  let removed = 0;
  for (let i = LIMITS.revisionsPerResource; i < rows.length; i += 1) {
    tx.objectStore('revisions').delete(rows[i].id);
    removed += 1;
  }
  await txComplete(tx);
  return removed;
}
