<template>
  <section class="qf-workspace" aria-label="Paper workspace">
    <header class="qf-workspace-head">
      <div>
        <h1 class="qf-workspace-title">Paper</h1>
        <p class="qf-workspace-sub">{{ appdata.papersList.length }} papers</p>
      </div>
    </header>

    <div class="qf-two-pane">
      <aside class="qf-paper-rail">
        <div class="qf-card">
          <h2 class="qf-card-title">Papers</h2>
          <div v-if="appdata.papersList.length === 0" class="qf-empty">No papers yet.</div>
          <button v-for="p in appdata.papersList" :key="p.id" type="button" class="qf-paper-list-item"
            :class="{ 'is-active': p.id === appdata.currentPaperId }"
            @click="selectPaper(p.id)">
            <strong>{{ p.name }}</strong>
            <span class="qf-caption"> · {{ p.gsm }} gsm · {{ p.caliperUm }} um</span>
          </button>
        </div>
        <PaperEditor :paper="editingPaper" @saved="onPaperSaved" />
      </aside>

      <div class="qf-side-panel">
        <div class="qf-card">
          <h2 class="qf-card-title">Grain fit</h2>
          <div v-if="paper" class="qf-kv">
            <span class="qf-field-label">Sheet</span><strong>{{ mm(paper.sheetW) }} x {{ mm(paper.sheetH) }} mm</strong>
            <span class="qf-field-label">Sheet grain</span><strong>{{ paper.grainAxis }}</strong>
            <span class="qf-field-label">Caliper</span><strong>{{ paper.caliperUm }} um</strong>
          </div>
          <div v-else class="qf-empty">Select a paper to check grain fit.</div>
          <div v-if="paper" class="qf-card-body qf-grain-body">
            <p class="qf-caption">Grain fit vs piece size (the imposition's front/back):</p>
            <div v-if="grainFit" class="qf-kv">
              <span class="qf-field-label">Piece (mm)</span><strong>{{ mm(piece.w) }} x {{ mm(piece.h) }}</strong>
              <span class="qf-field-label">Result</span><strong>{{ grainFit.code }} ({{ grainFit.cols }} x {{ grainFit.rows }}, yield {{ grainFit.yield }})</strong>
              <span class="qf-field-label">Rotated</span><strong>{{ grainFit.rotated ? 'YES' : 'NO' }}</strong>
            </div>
            <div v-else class="qf-empty">Could not compute grain fit for this piece.</div>
          </div>
        </div>
        <div class="qf-card">
          <h2 class="qf-card-title">Caliper -> PPI</h2>
          <div class="qf-kv" v-if="paper">
            <span class="qf-field-label">Caliper</span><strong>{{ paper.caliperUm }} um</strong>
            <span class="qf-field-label">Density</span><strong>{{ ppiFromCaliper(paper.caliperUm) }} ppi</strong>
          </div>
          <div v-else class="qf-empty">Select a paper.</div>
        </div>
      </div>
    </div>
  </section>
</template>

<script>
import { computed, inject, ref } from 'vue';
import { grainFit, ppiFromCaliper, toTicksMm } from '../engine/index.js';
import PaperEditor from './PaperEditor.vue';

export default {
  name: 'PaperWorkspace',
  components: { PaperEditor },
  setup() {
    const appdata = inject('appdata');

    const paper = computed(() => appdata.currentPaper);
    const editingPaper = computed(() => appdata.currentPaper);

    const piece = ref({ w: toTicksMm(148), h: toTicksMm(210) });

    const grainFitResult = computed(() => {
      const p = paper.value;
      if (!p) return null;
      try {
        return grainFit(p.sheetW, p.sheetH, piece.value.w, piece.value.h, p.grainAxis);
      } catch (e) {
        return null;
      }
    });

    const grainFit = computed(() => grainFitResult.value);

    const ppiFromCaliperValue = ppiFromCaliper;

    function mm(ticks) { return Math.round(ticks / 45720); }

    function selectPaper(id) {
      appdata.currentPaperId = id;
    }

    function onPaperSaved() {
      // PaperEditor emits 'saved' after create/update; nothing else needed.
    }

    return {
      appdata, paper, editingPaper, piece, grainFit, ppiFromCaliper: ppiFromCaliperValue,
      mm, selectPaper, onPaperSaved
    };
  }
};
</script>
