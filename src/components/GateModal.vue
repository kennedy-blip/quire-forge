<template>
  <div class="qf-modal-overlay" role="dialog" aria-modal="true" aria-label="Gate status">
    <div class="qf-modal">
      <div class="qf-step-counter">Hardware Gatekeeper</div>
      <h2 class="qf-step-title">What this install can do</h2>
      <p class="qf-caption">Gate status reflects real capability probes, never a label.</p>
      <div class="qf-card-body qf-card-body-modal">
        <div class="qf-kpi">
          <div class="qf-kpi-value">{{ label }}</div>
          <div class="qf-kpi-label">Detected state</div>
        </div>
        <div class="qf-table">
          <div class="qf-gate-row"><span>WebGL2</span><strong>{{ flags.webgl2 ? 'YES' : 'NO' }}</strong></div>
          <div class="qf-gate-row"><span>Crypto subtle</span><strong>{{ flags.cryptoSubtle ? 'YES' : 'NO' }}</strong></div>
          <div class="qf-gate-row"><span>IndexedDB</span><strong>{{ flags.indexedDB ? 'YES' : 'NO' }}</strong></div>
          <div class="qf-gate-row"><span>OffscreenCanvas</span><strong>{{ flags.offscreenCanvas ? 'YES' : 'NO' }}</strong></div>
          <div class="qf-gate-row"><span>Capacitor</span><strong>{{ flags.capacitor ? 'YES' : 'NO' }}</strong></div>
        </div>
      </div>
      <div class="qf-row qf-row-end qf-modal-actions">
        <button class="qf-btn qf-btn-primary" type="button" @click="close">Continue</button>
      </div>
    </div>
  </div>
</template>

<script>
import { inject, computed } from 'vue';

export default {
  name: 'GateModal',
  emits: ['close'],
  setup(_, { emit }) {
    const appdata = inject('appdata');
    const gate = computed(() => appdata.gate || {});
    const flags = computed(() => ({
      webgl2: !!gate.value.webgl2,
      cryptoSubtle: !!gate.value.cryptoSubtle,
      indexedDB: !!gate.value.indexedDB,
      offscreenCanvas: !!gate.value.offscreenCanvas,
      capacitor: !!gate.value.capacitor
    }));
    const label = computed(() => gate.value.state || 'RESTRICTED');

    function close() { emit('close'); }

    return { gate, flags, label, close };
  }
};
</script>
