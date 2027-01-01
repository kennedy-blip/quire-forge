<template>
  <section class="qf-workspace" aria-label="Sheets workspace">
    <header class="qf-workspace-head">
      <div>
        <h1 class="qf-workspace-title">Sheets</h1>
        <p class="qf-workspace-sub" v-if="project">{{ project.title }} · {{ project.pages }} pages · {{ sheets.length }} sheets</p>
        <p class="qf-workspace-sub" v-else>No project selected</p>
      </div>
      <button v-if="project" class="qf-btn" type="button" @click="syncSignatures">Sync signatures to plan</button>
    </header>

    <div v-if="!project" class="qf-empty">Select a project in the Projects workspace to plan sheets.</div>

    <template v-else>
      <div class="qf-kpi-grid">
        <div class="qf-kpi"><div class="qf-kpi-value">{{ plan ? plan.sizes.length : 0 }}</div><div class="qf-kpi-label">Signatures</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ sheets.length }}</div><div class="qf-kpi-label">Sheets</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ plan ? plan.paddedPages : 0 }}</div><div class="qf-kpi-label">Padded pages</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ creep?.maxCreepUm || 0 }}</div><div class="qf-kpi-label">Max creep (um)</div></div>
      </div>

      <div class="qf-card">
        <h2 class="qf-card-title">Sheet plan (text)</h2>
        <pre class="qf-plan-text" aria-label="Sheet plan text">{{ planText }}</pre>
      </div>

      <div class="qf-two-pane">
        <aside class="qf-side-panel">
          <div class="qf-card">
            <h2 class="qf-card-title">Imposition</h2>
            <ul class="qf-steps">
              <li v-for="(sh, idx) in sheets" :key="idx">
                <button type="button" class="qf-list-item" :class="{ 'is-active': idx === currentSheetIndex }" @click="selectSheet(idx)">
                  <span>Sheet {{ idx + 1 }} · sig {{ sh.signatureIndex + 1 }}</span>
                  <span class="qf-kpi">{{ sh.front.length }}</span>
                </button>
              </li>
            </ul>
          </div>
          <SignaturePlanPanel :pages="project.pages" :allowed-sizes="project.allowedSizes" />
        </aside>

        <div class="qf-preview-pane">
          <SheetPreview :sheet="currentSheet" :caliper-um="project.caliperUm" />
          <div v-if="currentSheet" class="qf-caption">front [{{ currentSheet.front.join(', ') }}] · back [{{ currentSheet.back.join(', ') }}]</div>
        </div>
      </div>
    </template>
  </section>
</template>

<script>
import { computed, inject } from 'vue';
import { signaturePlan, planSheets, creepGuard } from '../engine/index.js';
import { buildPlanText } from '../export/text.js';
import SheetPreview from './SheetPreview.vue';
import SignaturePlanPanel from './SignaturePlanPanel.vue';

export default {
  name: 'SheetsWorkspace',
  components: { SheetPreview, SignaturePlanPanel },
  setup() {
    const store = inject('store');
    const appdata = inject('appdata');

    const project = computed(() => appdata.currentProject);
    const plan = computed(() => {
      if (!project.value) return null;
      try {
        return signaturePlan(project.value.pages, project.value.allowedSizes);
      } catch (e) {
        return null;
      }
    });
    const sheets = computed(() => {
      if (!project.value || !plan.value) return [];
      try {
        return planSheets(plan.value.sizes, project.value.pages).sheets;
      } catch (e) {
        return [];
      }
    });
    const creep = computed(() => {
      if (!project.value || !plan.value) return null;
      try {
        return creepGuard(plan.value.paddedPages, project.value.caliperUm, project.value.foreEdgeTrimUm);
      } catch (e) {
        return null;
      }
    });

    const currentSheetIndex = computed({
      get: () => Math.min(store.selectedSheetIndex || 0, Math.max(0, sheets.value.length - 1)),
      set: (idx) => { store.selectedSheetIndex = idx; }
    });
    const currentSheet = computed(() => sheets.value[currentSheetIndex.value] || null);

    function selectSheet(idx) {
      store.selectedSheetIndex = idx;
    }

    async function syncSignatures() {
      if (!project.value) return;
      await appdata.syncSignaturesForCurrent();
    }

    const planText = computed(() => {
      const p = project.value;
      if (!p) return '';
      try {
        return buildPlanText({ project: p, signatures: appdata.currentSignatures || [] });
      } catch (e) {
        return 'Plan not computable for this configuration.';
      }
    });

    return {
      store, appdata, project, plan, sheets, creep, currentSheetIndex, currentSheet,
      planText, selectSheet, syncSignatures
    };
  }
};
</script>
