<template>
  <section class="qf-workspace" aria-label="Inspector workspace">
    <header class="qf-workspace-head">
      <div>
        <h1 class="qf-workspace-title">Inspector</h1>
        <p class="qf-workspace-sub">Admin-gated compute tables</p>
      </div>
      <span v-if="!canInspect" class="qf-tag qf-tag-warn">Admin only</span>
    </header>

    <div v-if="!canInspect" class="qf-empty">
      <p>Inspector tables are restricted to the admin role. Change your role in Settings to view them.</p>
    </div>

    <template v-else>
      <div class="qf-kpi-grid">
        <div class="qf-kpi"><div class="qf-kpi-value">{{ counts.projects }}</div><div class="qf-kpi-label">Projects</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ counts.papers }}</div><div class="qf-kpi-label">Papers</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ counts.signatures }}</div><div class="qf-kpi-label">Signatures</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ appdata.queueLength }}</div><div class="qf-kpi-label">Sync queue</div></div>
      </div>

      <div class="qf-two-pane">
        <div class="qf-side-panel">
          <div class="qf-card">
            <h2 class="qf-card-title">Unit tables</h2>
            <table class="qf-table">
              <thead><tr><th>Input</th><th>Ticks</th></tr></thead>
              <tbody>
                <tr v-for="row in unitRows" :key="row.label"><td>{{ row.label }}</td><td>{{ row.ticks }}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="qf-card">
            <h2 class="qf-card-title">Creep table</h2>
            <table class="qf-table">
              <thead><tr><th>Depth</th><th>Shift (um)</th></tr></thead>
              <tbody>
                <tr v-for="row in creepRows" :key="row.depth"><td>{{ row.depth }}</td><td>{{ row.shift }}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="qf-side-panel">
          <div class="qf-card">
            <h2 class="qf-card-title">Grain allowance</h2>
            <p class="qf-caption">Checked against the current project's allowed fore-edge trim.</p>
            <div v-if="grainTable" class="qf-kv">
              <span class="qf-field-label">Max creep</span><strong>{{ grainTable.maxCreepUm }} um</strong>
              <span class="qf-field-label">Trim</span><strong>{{ grainTable.trim }} um</strong>
              <span class="qf-field-label">Fits</span><strong>{{ grainTable.fits ? 'YES' : 'NO' }}</strong>
            </div>
            <div v-else class="qf-empty">Select a project to check creep.</div>
          </div>
          <div class="qf-card">
            <h2 class="qf-card-title">Preset</h2>
            <p class="qf-caption">{{ presetLabel }} · {{ layoutSummary }}</p>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script>
import { computed, inject } from 'vue';
import { roleCan } from '../state/role.js';
import { layoutFor, presetLabel } from '../state/presets.js';
import { toTicksMm, sheetShiftUm } from '../engine/index.js';

export default {
  name: 'InspectorWorkspace',
  setup() {
    const appdata = inject('appdata');

    const role = computed(() => appdata.prefs.role || 'standard');
    const canInspect = computed(() => roleCan(role.value, 'inspector'));

    const counts = computed(() => ({
      projects: appdata.projectsList.length,
      papers: appdata.papersList.length,
      signatures: appdata.currentSignatures ? appdata.currentSignatures.length : 0
    }));

    const unitRows = computed(() => [
      { label: 'mm', ticks: toTicksMm(210) },
      { label: 'mm (148)', ticks: toTicksMm(148) },
      { label: 'mm (105)', ticks: toTicksMm(105) }
    ]);

    const creepRows = computed(() => {
      const p = appdata.currentProject;
      if (!p) return [];
      const rows = [];
      const sheets = planSheetCount(p);
      for (let d = 0; d < sheets; d += 1) {
        rows.push({ depth: d, shift: sheetShiftUm(d, p.caliperUm) });
      }
      return rows;
    });

    const grainTable = computed(() => {
      const p = appdata.currentProject;
      if (!p) return null;
      const max = (p.pages / 4 - 1) * p.caliperUm;
      return { maxCreepUm: Math.max(0, max), trim: p.foreEdgeTrimUm, fits: Math.max(0, max) <= p.foreEdgeTrimUm };
    });

    const presetName = computed(() => appdata.prefs.preset || 'professional');
    const layoutSummary = computed(() => {
      const layout = layoutFor(presetName.value);
      return 'preview ' + Math.round(layout.previewRatio * 100) + '% · ' + (layout.sidePanel ? 'side panel' : 'no side panel') + ' · ' + (layout.paperRail ? 'paper rail' : 'no rail');
    });

    function planSheetCount(p) {
      return Math.ceil(p.pages / 4);
    }

    return {
      appdata, role, canInspect, counts, unitRows, creepRows, grainTable,
      presetLabel: computed(() => presetLabel(presetName.value)), layoutSummary
    };
  }
};
</script>
