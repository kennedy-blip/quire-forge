// vaultState key/value helpers. Pref keys, sync config and queue entries live here.
import { promisifyRequest, txComplete } from './open.js';
import { LIMITS } from './schema.js';
import { QfError } from '../engine/index.js';
import { now } from './projects.js';

function fail(code) {
  throw new QfError(code, code);
}

export const VAULT_KEYS = ['vault:meta', 'sync:config', 'sync:token', 'sync:cursor:projects', 'sync:cursor:papers', 'sync:cursor:signatures', 'sync:cursor:revisions'];

export async function getState(db, key) {
  const tx = db.transaction('vaultState', 'readonly');
  const row = await promisifyRequest(tx.objectStore('vaultState').get(key));
  return row ? row.value : undefined;
}

export async function getStateRecord(db, key) {
  const tx = db.transaction('vaultState', 'readonly');
  return promisifyRequest(tx.objectStore('vaultState').get(key));
}

export async function countVaultKeys(db) {
  const tx = db.transaction('vaultState', 'readonly');
  return promisifyRequest(tx.objectStore('vaultState').count());
}

export async function setState(db, key, value) {
  if (typeof key !== 'string' || key.length === 0) fail('STATE_KEY_INVALID');
  if ((await countVaultKeys(db)) >= LIMITS.vaultKeys) fail('STATE_LIMIT');
  const ts = now();
  const tx = db.transaction('vaultState', 'readwrite');
  const prev = await promisifyRequest(tx.objectStore('vaultState').get(key));
  tx.objectStore('vaultState').put({ key, value, updatedAt: prev ? ts : ts });
  await txComplete(tx);
  return { key, value, updatedAt: ts };
}

export async function deleteState(db, key) {
  const tx = db.transaction('vaultState', 'readwrite');
  tx.objectStore('vaultState').delete(key);
  await txComplete(tx);
}

export async function listKeys(db, prefix) {
  const tx = db.transaction('vaultState', 'readonly');
  const all = await promisifyRequest(tx.objectStore('vaultState').getAll());
  return all.map((r) => r.key).filter((k) => !prefix || k.startsWith(prefix)).sort();
}

export async function getPref(db, name, fallback) {
  const key = 'pref:' + name;
  const value = await getState(db, key);
  return value === undefined ? fallback : value;
}

export async function setPref(db, name, value) {
  return setState(db, 'pref:' + name, value);
}
