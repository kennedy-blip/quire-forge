<template>
  <div class="qf-canvas-wrap">
    <canvas ref="canvas" aria-label="Sheet preview"></canvas>
    <div class="qf-canvas-controls">
      <label class="qf-chip qf-chip-toggle">
        <input class="qf-toggle" type="checkbox" v-model="localBlanks" />
        <span>Blanks</span>
      </label>
      <label class="qf-chip qf-chip-toggle">
        <input class="qf-toggle" type="checkbox" v-model="localCreep" />
        <span>Creep</span>
      </label>
      <div class="qf-chip qf-chip-zoom">
        <span class="qf-caption">Zoom</span>
        <input class="qf-range" type="range" min="60" max="160" :value="zoom" @input="onZoom" />
        <span class="qf-kpi">{{ zoom }}%</span>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted, onBeforeUnmount, inject, watch } from 'vue';
import { renderSheet } from '../render/sheet-renderer.js';

export default {
  name: 'SheetPreview',
  props: {
    sheet: { type: Object, default: null },
    caliperUm: { type: Number, default: 100 }
  },
  setup(props) {
    const canvas = ref(null);
    const store = inject('store');
    const zoom = ref(store.sheetZoom || 100);
    const localBlanks = ref(store.showBlanks !== false);
    const localCreep = ref(store.showCreep !== false);

    function render() {
      const canvasEl = canvas.value;
      if (!canvasEl) return;
      const sheet = props.sheet;
      if (!sheet) {
        const ctx = canvasEl.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#10141d';
          ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
        }
        return;
      }
      renderSheet(canvasEl, sheet, {
        zoom: zoom.value,
        caliperUm: props.caliperUm,
        showBlanks: localBlanks.value,
        showCreep: localCreep.value
      });
    }

    function onZoom(event) {
      zoom.value = Number(event.target.value);
      store.sheetZoom = zoom.value;
      render();
    }

    let raf = null;
    function schedule() {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { raf = null; render(); });
    }

    watch(() => props.sheet, () => schedule(), { immediate: true });
    watch(() => [localBlanks.value, localCreep.value, zoom.value], () => schedule());

    onMounted(() => {
      schedule();
      window.addEventListener('resize', schedule);
    });

    onBeforeUnmount(() => {
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
    });

    return { canvas, zoom, localBlanks, localCreep, onZoom };
  }
};
</script>
