// Explicit schema migrations. v1 -> v2 adds the signatures store and converts
// millimetre trim fields to exact ticks. Runs inside the versionchange
// transaction passed by the browser during openDatabase's onupgradeneeded.
import { STORES } from './schema.js';

export function migrate(db, oldVersion, transaction) {
  if (oldVersion < 1) {
    const projects = db.createObjectStore('projects', { keyPath: 'id' });
    projects.createIndex('by_updatedAt', 'updatedAt');
    projects.createIndex('by_title', 'titleLower');
    const papers = db.createObjectStore('papers', { keyPath: 'id' });
    papers.createIndex('by_updatedAt', 'updatedAt');
    papers.createIndex('by_name', 'nameLower');
    const revisions = db.createObjectStore('revisions', { keyPath: 'id' });
    revisions.createIndex('by_resource', ['resource', 'resourceId']);
    revisions.createIndex('by_createdAt', 'createdAt');
    db.createObjectStore('vaultState', { keyPath: 'key' });
  }
  if (oldVersion < 2) {
    if (!db.objectStoreNames.contains('signatures')) {
      const signatures = db.createObjectStore('signatures', { keyPath: 'id' });
      signatures.createIndex('by_projectId', 'projectId');
      signatures.createIndex('by_updatedAt', 'updatedAt');
    }
    if (db.objectStoreNames.contains('projects')) {
      const projects = transaction.objectStore('projects');
      if (!projects.indexNames.contains('by_title')) {
        projects.createIndex('by_title', 'titleLower');
      }
      const cursorRequest = projects.openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) return;
        const record = cursor.value;
        if (record && Object.prototype.hasOwnProperty.call(record, 'trimWmm')) {
          const next = Object.assign({}, record, {
            trimW: Math.round(record.trimWmm * 45720),
            trimH: Math.round(record.trimHmm * 45720),
            grainAxis: record.grainAxis || 'height',
            foreEdgeTrimUm: record.foreEdgeTrimUm || 3000,
            allowedSizes: Array.isArray(record.allowedSizes) ? record.allowedSizes : [4, 8, 16, 32],
            hingeTicks: record.hingeTicks || 365760,
            squareTicks: record.squareTicks || 137160,
            turnInTicks: record.turnInTicks || 685800
          });
          delete next.trimWmm;
          delete next.trimHmm;
          cursor.update(next);
        }
        cursor.continue();
      };
    }
  }
}

export function storeNames() {
  return STORES.slice();
}
