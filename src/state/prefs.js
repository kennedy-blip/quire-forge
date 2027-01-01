// Prefs: persisted UI state keys, stored in vaultState as pref:<name>.
import { getPref, setPref } from '../db/state.js';

export const PREF_NAMES = [
  'zoom', 'underlay-intensity', 'dock-glass-blur', 'fore-edge-trim', 'signature-max-size',
  'underlay-fps-cap', 'show-blanks', 'show-creep', 'sheet-focus', 'role', 'preset', 'theme',
  'last-backup', 'project-side'
];

const DEFAULTS = {
  zoom: 100,
  'underlay-intensity': 60,
  'dock-glass-blur': 18,
  'fore-edge-trim': 3000,
  'signature-max-size': 32,
  'underlay-fps-cap': 30,
  'show-blanks': true,
  'show-creep': true,
  'sheet-focus': 'front',
  role: 'standard',
  preset: 'professional',
  theme: 'dark-obsidian',
  'last-backup': null,
  'project-side': true
};

export function readAllPrefs(db) {
  const out = {};
  return Promise.all(PREF_NAMES.map(async (name) => {
    const v = await getPref(db, name, DEFAULTS[name]);
    out[name] = v === undefined ? DEFAULTS[name] : v;
  })).then(() => out);
}

export function writePref(db, name, value) {
  if (name === 'last-backup' && value === null) value = null;
  return setPref(db, name, value);
}

export function defaultPrefs() {
  return Object.assign({}, DEFAULTS);
}

export function prefDefault(name) {
  return DEFAULTS[name];
}
