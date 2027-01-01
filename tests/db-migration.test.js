import { describe, it, expect } from 'vitest';
import 'fake-indexeddb/auto';
import { openDatabase, closeDatabase, promisifyRequest, txComplete } from '../src/db/open.js';

const DB_NAME = 'qf-migration-test';

function openV1() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('projects', { keyPath: 'id' }).createIndex('by_updatedAt', 'updatedAt');
      db.createObjectStore('papers', { keyPath: 'id' });
      db.createObjectStore('revisions', { keyPath: 'id' });
      db.createObjectStore('vaultState', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function seedV1() {
  const db = await openV1();
  const tx = db.transaction(['projects', 'papers'], 'readwrite');
  tx.objectStore('projects').add({ id: 'p1', title: 'Old A', titleLower: 'old a', trimWmm: 210, trimHmm: 297, pages: 96, updatedAt: 1 });
  tx.objectStore('projects').add({ id: 'p2', title: 'Old B', titleLower: 'old b', trimWmm: 148, trimHmm: 210, pages: 320, updatedAt: 2 });
  tx.objectStore('papers').add({ id: 'paper1', name: 'Old paper', nameLower: 'old paper' });
  await txComplete(tx);
  closeDatabase(db);
}

async function openV2() {
  const db = await openDatabase(DB_NAME, 2);
  return db;
}

describe('v1 to v2 migration', () => {
  it('converts millimetre trim to ticks and adds the new fields and store', async () => {
    await seedV1();
    const db = await openV2();
    const tx = db.transaction(['projects', 'signatures'], 'readonly');
    const store = tx.objectStore('projects');
    const p1 = await promisifyRequest(store.get('p1'));
    expect(p1.trimW).toBe(9601200);
    expect(p1.trimH).toBe(13578840);
    expect(p1.grainAxis).toBe('height');
    expect(p1.foreEdgeTrimUm).toBe(3000);
    expect(p1.allowedSizes).toEqual([4, 8, 16, 32]);
    expect(p1.hingeTicks).toBe(365760);
    expect(p1.squareTicks).toBe(137160);
    expect(p1.turnInTicks).toBe(685800);
    expect(p1.trimWmm).toBeUndefined();
    expect(p1.trimHmm).toBeUndefined();
    const p2 = await promisifyRequest(store.get('p2'));
    expect(p2.trimW).toBe(6766560);
    expect(p2.trimH).toBe(9601200);
    const indexNames = Array.from(store.indexNames).sort();
    expect(indexNames).toContain('by_title');
    expect(indexNames).toContain('by_updatedAt');
    const sigStore = tx.objectStore('signatures');
    expect(Array.from(sigStore.indexNames).sort()).toEqual(['by_projectId', 'by_updatedAt']);
    expect(db.version).toBe(2);
    closeDatabase(db);
  });
});
