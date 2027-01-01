import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import 'fake-indexeddb/auto';
import { createAppStore } from '../src/state/store.js';
import { useAppData } from '../src/composables/useAppData.js';
import { roleCan } from '../src/state/role.js';
import { layoutFor, presetLabel } from '../src/state/presets.js';

describe('app shell', () => {
  it('creates a store and derives workspace labels', () => {
    const store = createAppStore();
    expect(store.workspace).toBe('projects');
    expect(store.previewMode).toBe(false);
    expect(store.drawer).toBeNull();
    store.workspace = 'sheets';
    expect(store.workspace).toBe('sheets');
  });

  it('appdata wires projects to a fresh database', async () => {
    const appdata = useAppData();
    await appdata.loadAll();
    expect(appdata.ready.value).toBe(true);
    expect(appdata.projectsList.value).toEqual([]);
    expect(appdata.error.value).toBe('');
  });

  it('role gate matrix gates the inspector', () => {
    expect(roleCan('admin', 'inspector')).toBe(true);
    expect(roleCan('standard', 'inspector')).toBe(false);
    expect(roleCan('pro', 'inspector')).toBe(false);
    expect(roleCan('standard', 'edit')).toBe(true);
  });

  it('preset layouts differ', () => {
    const guided = layoutFor('guided');
    const professional = layoutFor('professional');
    const pressroom = layoutFor('pressroom');
    expect(guided.singleColumn).toBe(true);
    expect(professional.sidePanel).toBe(true);
    expect(pressroom.paperRail).toBe(true);
    expect(guided.previewRatio).toBeLessThan(professional.previewRatio);
    expect(professional.previewRatio).toBeLessThan(pressroom.previewRatio);
    expect(presetLabel('guided')).toBe('Guided');
    expect(presetLabel('none')).toBe('none');
  });

  it('gate probes run and report a state', async () => {
    const appdata = useAppData();
    await appdata.loadAll();
    const gate = appdata.gate;
    expect(['ACTIVE', 'SIMULATOR ACTIVE', 'RESTRICTED']).toContain(gate.state);
    expect(typeof gate.indexedDB).toBe('boolean');
  });
});
