<template>
  <div class="qf-modal-overlay" role="dialog" aria-modal="true" aria-label="Setup complete">
    <div class="qf-modal qf-complete">
      <div class="qf-step-counter">Setup complete</div>
      <h2 class="qf-step-title">Project created</h2>
      <p v-if="record" class="qf-caption">{{ record.title }} · {{ record.pages }} pages · caliper {{ record.caliperUm }} um</p>
      <div class="qf-empty qf-empty-ok">
        <strong>Gate:</strong> {{ gateLabel }}.
        <span class="qf-caption">The sheet plan, cover spine, creep guard and sheet list are computed on demand, not stored as guesses.</span>
      </div>
      <div class="qf-row qf-row-end qf-modal-actions">
        <button class="qf-btn" type="button" @click="stay">Stay here</button>
        <button class="qf-btn qf-btn-primary" type="button" @click="openSheets">Open Sheets</button>
      </div>
    </div>
  </div>
</template>

<script>
import { inject, computed } from 'vue';

export default {
  name: 'SetupComplete',
  emits: ['open-sheets', 'stay'],
  setup(props, { emit }) {
    const appdata = inject('appdata');
    const store = inject('store');
    const gateLabel = computed(() => (appdata.gate && appdata.gate.state) || 'RESTRICTED');
    const record = computed(() => props.record || null);

    function stay() { emit('stay'); }
    function openSheets() {
      store.workspace = 'sheets';
      store.drawer = null;
      emit('open-sheets');
    }

    return { record, gateLabel, stay, openSheets };
  }
};
</script>
