// Sync queue entries live in vaultState as queue:<operationId>.
import { promisifyRequest, txComplete } from './open.js';
import { QfError } from '../engine/index.js';
import { newId, now } from './projects.js';
import { setState, getState, deleteState, listKeys } from './state.js';

function fail(code) {
  throw new QfError(code, code);
}

export const QUEUE_PREFIX = 'queue:';

export async function enqueue(db, operation) {
  const operationId = operation.operationId || newId();
  if (!/^[a-f0-9-]{36}$/.test(operationId)) fail('QUEUE_ID_INVALID');
  const entry = {
    operationId,
    resource: operation.resource,
    resourceId: operation.resourceId,
    kind: operation.kind,
    payload: operation.payload,
    attempt: Number.isInteger(operation.attempt) ? operation.attempt : 0,
    createdAt: Number.isInteger(operation.createdAt) ? operation.createdAt : now()
  };
  await setState(db, QUEUE_PREFIX + operationId, entry);
  return entry;
}

export async function getQueued(db, operationId) {
  return getState(db, QUEUE_PREFIX + operationId);
}

export async function listQueue(db) {
  const keys = await listKeys(db, QUEUE_PREFIX);
  const out = [];
  for (const key of keys) {
    const value = await getState(db, key);
    if (value !== undefined) out.push(value);
  }
  out.sort((a, b) => a.createdAt - b.createdAt);
  return out;
}

export async function queueLength(db) {
  const keys = await listKeys(db, QUEUE_PREFIX);
  return keys.length;
}

export async function updateQueueEntry(db, entry) {
  await setState(db, QUEUE_PREFIX + entry.operationId, entry);
  return entry;
}

export async function dequeue(db, operationId) {
  await deleteState(db, QUEUE_PREFIX + operationId);
}
