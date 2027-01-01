<template>
  <div class="qf-modal-overlay" role="dialog" aria-modal="true" aria-label="Setup wizard">
    <div class="qf-modal qf-wizard">
      <div class="qf-step-counter">Step {{ step }} of {{ steps.length }}</div>
      <div class="qf-wizard-progress" aria-hidden="true">
        <span v-for="(s, i) in steps" :key="s.id" :class="i < step ? 'is-done' : i === step - 1 ? 'is-current' : ''"></span>
      </div>

      <!-- Welcome -->
      <template v-if="step === 1">
        <h2 class="qf-step-title">Welcome to QUIRE-FORGE</h2>
        <p>Plan nested-sheet imposition, spine creep, grain yield and covers for a self-contained book.</p>
        <ul class="qf-hint-list">
          <li>Every number computed from the formulas shown — never a guess.</li>
          <li>Nothing is uploaded; everything stays in this browser.</li>
        </ul>
      </template>

      <!-- Project details -->
      <template v-else-if="step === 2">
        <h2 class="qf-step-title">Project details</h2>
        <form class="qf-card-body" @submit.prevent="goNext">
          <div class="qf-grid-2">
            <div class="qf-field">
              <label class="qf-field-label" for="w-title">Title</label>
              <input id="w-title" class="qf-input" v-model="form.title" required />
            </div>
            <div class="qf-field">
              <label class="qf-field-label" for="w-author">Author</label>
              <input id="w-author" class="qf-input" v-model="form.author" />
            </div>
          </div>
          <div class="qf-grid-3">
            <div class="qf-field">
              <label class="qf-field-label" for="w-pages">Pages</label>
              <input id="w-pages" class="qf-input" type="number" min="1" max="4000" v-model.number="form.pages" required />
            </div>
            <div class="qf-field">
              <label class="qf-field-label" for="w-caliper">Caliper (µm)</label>
              <input id="w-caliper" class="qf-input" type="number" min="40" max="400" v-model.number="form.caliperUm" required />
            </div>
            <div class="qf-field">
              <label class="qf-field-label" for="w-grain">Grain axis</label>
              <select id="w-grain" class="qf-select" v-model="form.grainAxis">
                <option value="height">height</option>
                <option value="width">width</option>
              </select>
            </div>
          </div>
          <div class="qf-grid-2">
            <div class="qf-field">
              <label class="qf-field-label" for="w-trimW">Trim width (mm)</label>
              <input id="w-trimW" class="qf-input" type="number" min="1" v-model.number="form.trimWidthMm" required />
            </div>
            <div class="qf-field">
              <label class="qf-field-label" for="w-trimH">Trim height (mm)</label>
              <input id="w-trimH" class="qf-input" type="number" min="1" v-model.number="form.trimHeightMm" required />
            </div>
          </div>
        </form>
      </template>

      <!-- Plan preview -->
      <template v-else-if="step === 3">
        <h2 class="qf-step-title">Signature plan</h2>
        <p class="qf-caption">Deterministic decomposition over your allowed sizes.</p>
        <SignaturePlanPanel :pages="form.pages || 0" :allowed-sizes="form.allowedSizes" />
        <div class="qf-chip-row qf-wizard-size-row">
          <button v-for="size in [4, 8, 16, 32]" :key="size" type="button" class="qf-chip"
            :class="{ 'is-active': form.allowedSizes.includes(size) }"
            @click="toggleSize(size)">{{ size }}pp</button>
        </div>
      </template>

      <!-- Confirm -->
      <template v-else-if="step === 4">
        <h2 class="qf-step-title">Confirm &amp; create</h2>
        <ul class="qf-hint-list">
          <li>Title: <strong>{{ form.title || 'Untitled' }}</strong></li>
          <li>Pages: <strong>{{ form.pages }}</strong> · Trim: <strong>{{ form.trimWidthMm }} x {{ form.trimHeightMm }} mm</strong></li>
          <li>Caliper: <strong>{{ form.caliperUm }} um</strong> · Grain: <strong>{{ form.grainAxis }}</strong></li>
          <li>Allowed sizes: <strong>{{ form.allowedSizes.join(', ') }}</strong></li>
        </ul>
        <p class="qf-caption">A full plan — spine, case, wrap, creep guard and sheet list — is computed at save.</p>
      </template>

      <div class="qf-row qf-row-end qf-wizard-actions">
        <button v-if="step > 1" class="qf-btn" type="button" @click="goBack">Back</button>
        <button v-if="step < steps.length" class="qf-btn qf-btn-primary" type="button" @click="goNext">Next</button>
        <button v-else class="qf-btn qf-btn-primary" type="button" :disabled="creating" @click="createProject">
          {{ creating ? 'Creating...' : 'Create project' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, inject } from 'vue';
import SignaturePlanPanel from './SignaturePlanPanel.vue';
import { toTicksMm } from '../engine/index.js';

export default {
  name: 'SetupWizard',
  components: { SignaturePlanPanel },
  emits: ['complete'],
  setup(_, { emit }) {
    const appdata = inject('appdata');
    const steps = [
      { id: 'welcome' }, { id: 'details' }, { id: 'plan' }, { id: 'confirm' }
    ];
    const step = ref(1);
    const creating = ref(false);
    const form = ref({
      title: '',
      author: '',
      pages: 48,
      caliperUm: 100,
      grainAxis: 'height',
      trimWidthMm: 148,
      trimHeightMm: 210,
      allowedSizes: [4, 8, 16, 32]
    });

    function toggleSize(size) {
      const set = form.value.allowedSizes.slice();
      const idx = set.indexOf(size);
      if (idx === -1) set.push(size);
      else set.splice(idx, 1);
      if (set.length < 1) return;
      form.value.allowedSizes = set.sort((a, b) => a - b);
    }

    function canProceed() {
      if (step.value === 2) {
        return form.value.title.trim().length > 0 && form.value.pages > 0 && form.value.trimWidthMm > 0 && form.value.trimHeightMm > 0 && form.value.caliperUm >= 40 && form.value.caliperUm <= 400;
      }
      return true;
    }

    function goNext() {
      if (!canProceed()) return;
      if (step.value < steps.length) step.value += 1;
    }

    function goBack() {
      if (step.value > 1) step.value -= 1;
    }

    async function createProject() {
      if (creating.value) return;
      creating.value = true;
      try {
        const record = await appdata.createProject({
          title: form.value.title,
          author: form.value.author,
          pages: form.value.pages,
          trimW: toTicksMm(Math.round(form.value.trimWidthMm)),
          trimH: toTicksMm(Math.round(form.value.trimHeightMm)),
          caliperUm: form.value.caliperUm,
          grainAxis: form.value.grainAxis,
          allowedSizes: form.value.allowedSizes
        });
        emit('complete', record);
      } finally {
        creating.value = false;
      }
    }

    return { steps, step, form, creating, canProceed, toggleSize, goNext, goBack, createProject };
  }
};
</script>
