<template>
  <header class="qf-topbar" role="banner">
    <div class="qf-topbar-logo">
      <span class="qf-topbar-mark">QF</span>
      <span>QUIRE-FORGE</span>
    </div>
    <span class="qf-topbar-meta">{{ workspaceLabel }}</span>
    <span class="qf-spacer" aria-hidden="true"></span>
    <button class="qf-btn qf-gate-pill" :class="gateClass" type="button" @click="onOpenGate" :aria-label="'Gate status: ' + gateLabel">
      <span class="qf-gate-dot" :data-state="gateState" aria-hidden="true"></span>
      {{ gateLabel }}
    </button>
    <button class="qf-btn" type="button" @click="togglePreview" :aria-pressed="preview">
      {{ preview ? 'Exit Preview' : 'Preview' }}
    </button>
    <button class="qf-btn" type="button" @click="cycleTheme">{{ themeLabel }}</button>
    <button class="qf-btn" type="button" @click="openHelp" title="Keyboard shortcuts">?</button>
  </header>
</template>

<script>
import { inject, computed } from 'vue';

export default {
  name: 'TopBar',
  emits: ['open-gate'],
  setup(_, { emit }) {
    const store = inject('store');
    const appdata = inject('appdata');

    const gateState = computed(() => appdata.gate.state || 'RESTRICTED');
    const gateClass = computed(() => ({
      'is-active': gateState.value === 'ACTIVE',
      'is-simulator': gateState.value === 'SIMULATOR ACTIVE',
      'is-restricted': gateState.value === 'RESTRICTED'
    }));
    const gateLabel = computed(() => gateState.value);

    const WORKSPACE_LABELS = {
      projects: 'Projects',
      sheets: 'Sheets',
      bind: 'Bind',
      paper: 'Paper',
      inspector: 'Inspector'
    };
    const workspaceLabel = computed(() => WORKSPACE_LABELS[store.workspace] || 'Projects');

    const preview = computed(() => store.previewMode);

    const THEMES = ['dark-obsidian', 'daylight-frost', 'darkroom-amber', 'paper-light'];
    const themeLabel = computed(() => (appdata.prefs.theme || 'dark-obsidian').replace(/-/g, ' '));

    function togglePreview() {
      store.previewMode = !store.previewMode;
    }

    function cycleTheme() {
      const current = appdata.prefs.theme || 'dark-obsidian';
      const idx = THEMES.indexOf(current);
      const next = THEMES[(idx + 1) % THEMES.length];
      appdata.savePref('theme', next);
      appdata.prefs.theme = next;
      document.body.setAttribute('data-theme', next);
    }

    function onOpenGate() {
      emit('open-gate');
    }

    function openHelp() {
      store.drawer = 'help';
    }

    return { store, appdata, gateState, gateClass, gateLabel, workspaceLabel, preview, THEMES, themeLabel, togglePreview, cycleTheme, onOpenGate, openHelp };
  }
};
</script>
