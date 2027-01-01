<template>
  <section class="qf-card" aria-label="Signature plan">
    <h3 class="qf-card-title">Signature plan</h3>
    <div v-if="plan" class="qf-card-body">
      <div class="qf-kv">
        <span class="qf-field-label">Padded pages</span><strong>{{ plan.paddedPages }} (padding {{ plan.padding }})</strong>
        <span class="qf-field-label">Signatures</span><strong>{{ plan.sizes.length }}</strong>
        <span class="qf-field-label">Plan</span><strong>{{ plan.sizes.join(', ') }}</strong>
        <span class="qf-field-label">Sheets</span><strong>{{ sheets.length }}</strong>
      </div>
      <ol class="qf-steps">
        <li v-for="(sig, idx) in plan.sizes" :key="idx" class="qf-list-item">
          <span>Signature {{ idx + 1 }}</span>
          <strong>{{ sig }} pages · {{ sig / 4 }} sheets</strong>
        </li>
      </ol>
    </div>
    <div v-else class="qf-empty">Enter pages to plan signatures.</div>
  </section>
</template>

<script>
import { computed, inject } from 'vue';
import { signaturePlan, planSheets } from '../engine/index.js';

export default {
  name: 'SignaturePlanPanel',
  props: {
    pages: { type: Number, default: 0 },
    allowedSizes: { type: Array, default: () => [4, 8, 16, 32] }
  },
  setup(props) {
    const appdata = inject('appdata');
    const plan = computed(() => {
      if (!props.pages || props.pages <= 0) return null;
      try {
        return signaturePlan(props.pages, props.allowedSizes);
      } catch (e) {
        return null;
      }
    });
    const sheets = computed(() => {
      if (!plan.value) return [];
      try {
        return planSheets(plan.value.sizes, props.pages).sheets;
      } catch (e) {
        return [];
      }
    });

    function syncSignatures() {
      appdata.syncSignaturesForCurrent();
    }

    return { plan, sheets, syncSignatures, appdata: appdata };
  }
};
</script>
