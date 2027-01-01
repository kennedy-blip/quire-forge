<template>
  <form class="qf-card-body" @submit.prevent="submit">
    <div class="qf-field">
      <label class="qf-field-label" for="paper-name">Paper name</label>
      <input id="paper-name" class="qf-input" v-model="form.name" placeholder="Munken" required />
    </div>
    <div class="qf-grid-3">
      <div class="qf-field">
        <label class="qf-field-label" for="paper-gsm">GSM</label>
        <input id="paper-gsm" class="qf-input" type="number" min="40" max="400" v-model.number="form.gsm" required />
      </div>
      <div class="qf-field">
        <label class="qf-field-label" for="paper-caliper">Caliper (µm)</label>
        <input id="paper-caliper" class="qf-input" type="number" min="40" max="400" v-model.number="form.caliperUm" required />
      </div>
      <div class="qf-field">
        <label class="qf-field-label" for="paper-grain">Grain axis</label>
        <select id="paper-grain" class="qf-select" v-model="form.grainAxis">
          <option value="height">height</option>
          <option value="width">width</option>
        </select>
      </div>
    </div>
    <div class="qf-grid-2">
      <div class="qf-field">
        <label class="qf-field-label" for="paper-sheet-w">Sheet width (mm)</label>
        <input id="paper-sheet-w" class="qf-input" type="number" min="1" v-model.number="form.sheetWidthMm" required />
      </div>
      <div class="qf-field">
        <label class="qf-field-label" for="paper-sheet-h">Sheet height (mm)</label>
        <input id="paper-sheet-h" class="qf-input" type="number" min="1" v-model.number="form.sheetHeightMm" required />
      </div>
    </div>
    <div v-if="editing" class="qf-hint">Editing paper: {{ editingId }}</div>
    <div class="qf-row qf-row-end">
      <button class="qf-btn" type="button" @click="reset">Clear</button>
      <button class="qf-btn qf-btn-primary" type="submit">{{ editing ? 'Save paper' : 'Add paper' }}</button>
    </div>
  </form>
</template>

<script>
import { ref, computed, inject } from 'vue';
import { toTicksMm } from '../engine/index.js';

export default {
  name: 'PaperEditor',
  props: {
    paper: { type: Object, default: null }
  },
  emits: ['saved'],
  setup(props, { emit }) {
    const appdata = inject('appdata');
    const editing = computed(() => Boolean(props.paper));
    const editingId = computed(() => (props.paper ? props.paper.id : null));

    const form = ref({
      name: props.paper ? props.paper.name : '',
      gsm: props.paper ? props.paper.gsm : 90,
      caliperUm: props.paper ? props.paper.caliperUm : 100,
      grainAxis: props.paper ? props.paper.grainAxis : 'height',
      sheetWidthMm: props.paper ? Math.round(props.paper.sheetW / 45720) : 900,
      sheetHeightMm: props.paper ? Math.round(props.paper.sheetH / 45720) : 640
    });

    function reset() {
      form.value = { name: '', gsm: 90, caliperUm: 100, grainAxis: 'height', sheetWidthMm: 900, sheetHeightMm: 640 };
    }

    async function submit() {
      const sheetW = toTicksMm(Math.round(form.value.sheetWidthMm));
      const sheetH = toTicksMm(Math.round(form.value.sheetHeightMm));
      const input = {
        name: form.value.name,
        gsm: form.value.gsm,
        caliperUm: form.value.caliperUm,
        grainAxis: form.value.grainAxis,
        sheetW,
        sheetH
      };
      if (editing.value) {
        const record = await appdata.updatePaper(props.paper.id, input);
        emit('saved', record);
      } else {
        const record = await appdata.createPaper(input);
        emit('saved', record);
        reset();
      }
    }

    return { form, editing, editingId, reset, submit };
  }
};
</script>
