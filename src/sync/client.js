// Sync client. Explicit opt-in only. Encrypts with the documented AAD and
// sends only in Authorization: Bearer over HTTPS (loopback exempt). Success is
// recorded only on a real remote confirmation of stored or duplicate.
import { encryptEnvelope } from './crypto.js';
import { computeBackoffMs } from './backoff.js';
import * as queue from '../db/queue.js';
import * as state from '../db/state.js';
import { QfError } from '../engine/index.js';

export const MIN_TOKEN_LENGTH = 32;
const UUID_RE = /^[a-f0-9-]{36}$/;
const LOOPBACK = /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/;

export function validateSyncConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object') return ['config is not an object'];
  if (typeof config.relayUrl !== 'string') return ['relay URL missing'];
  let url;
  try {
    url = new URL(config.relayUrl);
  } catch (e) {
    return ['relay URL is not valid'];
  }
  const isLoopback = LOOPBACK.test(config.relayUrl);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) errors.push('relay URL must be https:// (loopback over http is allowed)');
  if (!UUID_RE.test(config.workspaceId || '')) errors.push('workspaceId must be a UUID');
  if (typeof config.bearerToken !== 'string' || config.bearerToken.length < MIN_TOKEN_LENGTH) errors.push('bearer token must be at least 32 characters');
  if (typeof config.passphrase !== 'string' || config.passphrase.length < 8) errors.push('passphrase must be at least 8 characters');
  return errors;
}

export async function persistSyncConfig(db, config) {
  const errors = validateSyncConfig(config);
  if (errors.length > 0) throw new QfError('SYNC_CONFIG_INVALID', errors.join('; '));
  const safe = {
    relayUrl: config.relayUrl,
    workspaceId: config.workspaceId,
    kdfVersion: 1,
    iterations: 600000,
    enabled: Boolean(config.enabled),
    savedAt: Date.now()
  };
  // Token and passphrase never go into sync:config; the token lives in sync:token
  // (read only at the point of use) and the passphrase is kept in memory only.
  await state.setState(db, 'sync:config', safe);
  if (config.bearerToken) await state.setState(db, 'sync:token', config.bearerToken);
  return safe;
}

export async function readSyncConfig(db) {
  const cfg = await state.getState(db, 'sync:config');
  if (!cfg) return null;
  const token = await state.getState(db, 'sync:token');
  return Object.assign({}, cfg, { bearerToken: token || null });
}

export async function clearSyncToken(db) {
  await state.deleteState(db, 'sync:token');
}

function buildOperationEnvelope(operation) {
  return {
    workspaceId: operation.workspaceId,
    operationId: operation.operationId,
    resource: operation.resource,
    resourceId: operation.resourceId,
    kind: operation.kind,
    payload: operation.payload
  };
}

export async function queueOperation(db, { workspaceId, resource, resourceId, kind, payload }) {
  if (!resource || !['projects', 'papers', 'signatures', 'revisions'].includes(resource)) throw new QfError('SYNC_RESOURCE_INVALID', 'SYNC_RESOURCE_INVALID');
  const operationId = crypto.randomUUID();
  const entry = await queue.enqueue(db, { operationId, workspaceId, resource, resourceId, kind, payload });
  return entry;
}

export async function syncOnce(db, config, { fetchImpl = globalThis.fetch, passphrase, sleepFn = sleep } = {}) {
  if (!config || !config.enabled) return { ok: false, reason: 'sync disabled' };
  const cfg = config;
  if (!passphrase) return { ok: false, reason: 'passphrase missing' };
  const queueEntries = await queue.listQueue(db);
  const results = [];
  for (const entry of queueEntries) {
    try {
      const envelope = await encryptEnvelope(JSON.stringify(entry.payload), {
        workspaceId: cfg.workspaceId,
        operationId: entry.operationId,
        passphrase,
        kdfVersion: 1
      });
      const body = {
        operationId: entry.operationId,
        resource: entry.resource,
        docId: entry.resourceId,
        kind: entry.kind,
        saltB64: envelope.saltB64,
        ivB64: envelope.ivB64,
        ciphertextB64: envelope.ciphertextB64,
        kdfVersion: 1
      };
      const url = cfg.relayUrl.replace(/\/$/, '') + '/v1/' + entry.resource + '/' + entry.resourceId + '/operations';
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + cfg.bearerToken, 'content-type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.status === 201 || res.status === 200) {
        const json = await res.json().catch(() => ({}));
        if (json.accepted && (json.result === 'stored' || json.result === 'duplicate')) {
          await queue.dequeue(db, entry.operationId);
          results.push({ operationId: entry.operationId, status: 'accepted', result: json.result });
          continue;
        }
        throw new QfError('SYNC_REJECTED', 'SYNC_REJECTED');
      }
      if (res.status === 401) {
        // Auth failure: do not retry forever. Leave the entry queued.
        results.push({ operationId: entry.operationId, status: 'auth-failure' });
        continue;
      }
      // Retry after the documented backoff; keep the entry queued.
      const retryAfter = res.headers && res.headers.get ? res.headers.get('retry-after') : null;
      await sleepFn(computeBackoffMs(entry.attempt, { retryAfter }));
      await queue.updateQueueEntry(db, Object.assign({}, entry, { attempt: (entry.attempt || 0) + 1 }));
      results.push({ operationId: entry.operationId, status: 'retry' });
    } catch (err) {
      await queue.updateQueueEntry(db, Object.assign({}, entry, { attempt: (entry.attempt || 0) + 1 }));
      results.push({ operationId: entry.operationId, status: 'failed', error: err.code || err.message || 'SYNC_ERROR' });
    }
  }
  return { ok: results.every((r) => r.status === 'accepted'), results };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
