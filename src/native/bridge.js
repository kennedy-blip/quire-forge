// Native runtime bridge. Deliberately small and honest: on web it reports web
// and no-ops; in the APK it wires real hooks the app can rely on. The
// platform-detection here is the same kind of live probe the gate uses -
// never a label.

export function detectNative() {
  if (typeof window === 'undefined') return false;
  const caps = window.Capacitor;
  if (!caps) return false;
  try {
    if (typeof caps.isNativePlatform === 'function') return Boolean(caps.isNativePlatform());
    if (typeof caps.getPlatform === 'function') return caps.getPlatform() !== 'web';
    return false;
  } catch (e) {
    return false;
  }
}

export function isDeepLink(path) {
  return typeof path === 'string' && /^\/(projects|sheets|bind|paper|inspector)(?:\/[\w-]+)?$/.test(path);
}

export function parseDeepLink(path) {
  if (!isDeepLink(path)) return null;
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  const workspace = parts[0];
  const resourceId = parts[1] || null;
  return { workspace, resourceId };
}

export function createNativeBridge({ windowImpl } = {}) {
  const win = windowImpl === undefined ? (typeof window !== 'undefined' ? window : null) : windowImpl;
  const isNative = detectNative();
  const handlers = new Map();
  let lastDeepLink = null;

  function on(key, handler) {
    if (!handler || typeof handler !== 'function') return () => {};
    const list = handlers.get(key) || [];
    list.push(handler);
    handlers.set(key, list);
    return () => {
      handlers.set(key, (handlers.get(key) || []).filter((h) => h !== handler));
    };
  }

  function emit(key, payload) {
    const list = handlers.get(key) || [];
    for (const h of list.slice()) {
      try { h(payload); } catch (e) { /* listener errors never crash the bridge */ }
    }
  }

  function handleDeepLink(path) {
    lastDeepLink = path;
    if (!isDeepLink(path)) return false;
    const target = parseDeepLink(path);
    emit('deep-link', target);
    emit('workspace', target);
    return true;
  }

  return {
    isNative,
    get lastDeepLink() { return lastDeepLink; },
    on,
    handleDeepLink,
    back() {
      if (!isNative) return false;
      try {
        if (win && typeof win.history !== 'undefined') { win.history.back(); return true; }
      } catch (e) { /* ignore */ }
      return false;
    },
    canNotify() {
      try { return typeof typeof window !== 'undefined' && 'Notification' in window; } catch (e) { return false; }
    }
  };
}
