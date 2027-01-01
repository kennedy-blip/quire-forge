// Hardware Gatekeeper. Reports only ACTIVE, SIMULATOR ACTIVE or RESTRICTED,
// from real capability probes.
export const GATE_ACTIVE = 'ACTIVE';
export const GATE_SIMULATOR = 'SIMULATOR ACTIVE';
export const GATE_RESTRICTED = 'RESTRICTED';

export function probeWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('webgl2');
    return ctx !== null;
  } catch (e) {
    return false;
  }
}

export function probeCryptoSubtle() {
  try {
    return !!(typeof crypto !== 'undefined' && crypto && crypto.subtle && typeof crypto.subtle.digest === 'function');
  } catch (e) {
    return false;
  }
}

export function probeIndexedDB() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB && typeof indexedDB.open === 'function';
  } catch (e) {
    return false;
  }
}

export function probeOffscreenCanvas() {
  try {
    return typeof OffscreenCanvas !== 'undefined';
  } catch (e) {
    return false;
  }
}

export function probeCapacitor() {
  try {
    return !!(window && window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() !== 'web');
  } catch (e) {
    return false;
  }
}

export function runGate(options = {}) {
  const webgl2 = options.webgl2 === undefined ? probeWebGL2() : !!options.webgl2;
  const cryptoSubtle = options.cryptoSubtle === undefined ? probeCryptoSubtle() : !!options.cryptoSubtle;
  const indexedDB = options.indexedDB === undefined ? probeIndexedDB() : !!options.indexedDB;
  const offscreen = options.offscreenCanvas === undefined ? probeOffscreenCanvas() : !!options.offscreenCanvas;
  const capacitor = options.capacitor === undefined ? probeCapacitor() : !!options.capacitor;
  const renderer = options.renderer;
  if (!indexedDB || !cryptoSubtle) {
    return { state: GATE_RESTRICTED, webgl2, cryptoSubtle, indexedDB, offscreenCanvas: offscreen, capacitor };
  }
  if (!webgl2) {
    return { state: GATE_SIMULATOR, webgl2, cryptoSubtle, indexedDB, offscreenCanvas: offscreen, capacitor, renderer: renderer || null };
  }
  return { state: GATE_ACTIVE, webgl2, cryptoSubtle, indexedDB, offscreenCanvas: offscreen, capacitor, renderer: renderer || null };
}
