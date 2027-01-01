import { describe, it, expect } from 'vitest';
import { buildHubManifest, verifyHubManifest, validateHubManifest, HUB_FORMAT, HUB_SCHEMA_VERSION } from '../src/apk/hub-runtime.js';
import { detectNative, isDeepLink, parseDeepLink, createNativeBridge } from '../src/native/bridge.js';

describe('APK hub runtime', () => {
  const files = [
    { path: 'public/index.html', bytes: new TextEncoder().encode('<!doctype html><title>QF</title>') },
    { path: 'public/assets/app.js', bytes: new TextEncoder().encode('console.log(\"quire-forge\")') }
  ];

  it('builds a deterministic validated manifest', async () => {
    const manifest = await buildHubManifest({ appId: 'com.quireforge.app', appName: 'QUIRE-FORGE', assets: files });
    expect(manifest.format).toBe(HUB_FORMAT);
    expect(manifest.schemaVersion).toBe(HUB_SCHEMA_VERSION);
    expect(manifest.generatedAt).toBeNull();
    expect(manifest.assets).toHaveLength(2);
    expect(manifest.assets[0].path).toBe('public/assets/app.js');
    expect(manifest.assets[1].path).toBe('public/index.html');
    expect(manifest.assets[0].sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(validateHubManifest(manifest)).toEqual([]);
  });

  it('sorts assets by path for determinism', async () => {
    const shuffled = [
      { path: 'public/z.js', bytes: new TextEncoder().encode('z') },
      { path: 'public/a.js', bytes: new TextEncoder().encode('a') }
    ];
    const m1 = await buildHubManifest({ assets: shuffled });
    expect(m1.assets.map((a) => a.path)).toEqual(['public/a.js', 'public/z.js']);
  });

  it('rejects empty assets and invalid manifests', async () => {
    await expect(buildHubManifest({ assets: [{ path: 'public/x.js', bytes: new Uint8Array(0) }] }))
      .rejects.toThrow('HUB_ASSET_EMPTY');
    expect(validateHubManifest(null)).not.toEqual([]);
    expect(validateHubManifest({ format: 'nope', schemaVersion: 99 })).not.toEqual([]);
  });

  it('verifies intact files and flags tampering', async () => {
    const manifest = await buildHubManifest({ assets: files });
    expect((await verifyHubManifest(manifest, files)).ok).toBe(true);
    const tampered = files.map((f) => f.path.endsWith('.js') ? { ...f, bytes: new TextEncoder().encode('changed') } : f);
    const result = await verifyHubManifest(manifest, tampered);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('sha256-mismatch'))).toBe(true);
    expect((await verifyHubManifest(manifest, [])).ok).toBe(false); // missing files
  });
});

describe('native runtime bridge', () => {
  it('no-ops on web', () => {
    expect(detectNative()).toBe(false);
    const bridge = createNativeBridge();
    expect(bridge.isNative).toBe(false);
    expect(bridge.back()).toBe(false);
  });

  it('parses deep links and only propagates workspace targets', () => {
    expect(isDeepLink('/sheets/sig-1')).toBe(true);
    expect(isDeepLink('/nope')).toBe(false);
    expect(parseDeepLink('/bind/proj-9')).toEqual({ workspace: 'bind', resourceId: 'proj-9' });
    expect(parseDeepLink('/garbage')).toBeNull();
  });

  it('emits deep links to registered handlers', () => {
    const bridge = createNativeBridge();
    const seen = [];
    const off = bridge.on('deep-link', (t) => seen.push(t));
    const ok = bridge.handleDeepLink('/inspector');
    expect(ok).toBe(true);
    expect(seen).toEqual([{ workspace: 'inspector', resourceId: null }]);
    expect(bridge.handleDeepLink('/unknown')).toBe(false);
    expect(bridge.lastDeepLink).toBe('/unknown');
    off();
    bridge.handleDeepLink('/paper/p-3');
    expect(seen).toHaveLength(1); // handler was removed
  });
});
