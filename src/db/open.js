// IndexedDB open helper for the single quire-forge database.
export const DB_NAME = 'quire-forge';
export const DB_VERSION = 2;

import { migrate } from './migrate.js';

export function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function txComplete(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('TX_ABORTED'));
    tx.onerror = () => reject(tx.error || new Error('TX_ERROR'));
  });
}

export function openDatabase(name = DB_NAME, version = DB_VERSION) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    request.onupgradeneeded = (event) => {
      migrate(request.result, event.oldVersion, event.target.transaction);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('DB_BLOCKED'));
  });
}

export function closeDatabase(db) {
  if (db && typeof db.close === 'function') db.close();
}

export function deleteDatabase(name = DB_NAME) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}
