<template>
  <canvas ref="canvas" class="qf-underlay-canvas" aria-hidden="true"></canvas>
</template>

<script>
import { ref, onMounted, onBeforeUnmount, inject } from 'vue';
import { createUnderlay } from '../gl/underlay-engine.js';

export default {
  name: 'Underlay',
  setup() {
    const canvas = ref(null);
    const store = inject('store');
    let engine = null;

    function syncIntensity() {
      if (!engine) return;
      engine.setIntensity(60);
      engine.setFpsCap(30);
    }

    function handleResize() {
      if (engine) engine.resize();
    }

    onMounted(() => {
      engine = createUnderlay(canvas.value, { fpsCap: 30, intensity: 60 });
      engine.start();
      syncIntensity();
      window.addEventListener('resize', handleResize);
    });

    onBeforeUnmount(() => {
      window.removeEventListener('resize', handleResize);
      if (engine) engine.stop();
    });

    return { canvas, store };
  }
};
</script>
