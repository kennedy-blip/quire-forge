<template>
  <section class="qf-workspace" aria-label="Projects workspace">
    <header class="qf-workspace-head">
      <div>
        <h1 class="qf-workspace-title">Projects</h1>
        <p class="qf-workspace-sub">{{ appdata.projectsList.length }} projects · 1000 max</p>
      </div>
      <button class="qf-btn qf-btn-primary" type="button" @click="newProject">New project</button>
    </header>

    <form v-if="showForm" class="qf-card qf-card-body" @submit.prevent="saveProject">
      <h2 class="qf-card-title">{{ editing ? 'Edit project' : 'New project' }}</h2>
      <div class="qf-grid-2">
        <div class="qf-field">
          <label class="qf-field-label" for="p-title">Title</label>
          <input id="p-title" class="qf-input" v-model="form.title" required />
        </div>
        <div class="qf-field">
          <label class="qf-field-label" for="p-author">Author</label>
          <input id="p-author" class="qf-input" v-model="form.author" />
        </div>
      </div>
      <div class="qf-grid-3">
        <div class="qf-field">
          <label class="qf-field-label" for="p-pages">Pages</label>
          <input id="p-pages" class="qf-input" type="number" min="1" max="4000" v-model.number="form.pages" required />
        </div>
        <div class="qf-field">
          <label class="qf-field-label" for="p-caliper">Caliper (µm)</label>
          <input id="p-caliper" class="qf-input" type="number" min="40" max="400" v-model.number="form.caliperUm" required />
        </div>
        <div class="qf-field">
          <label class="qf-field-label" for="p-grain">Grain</label>
          <select id="p-grain" class="qf-select" v-model="form.grainAxis">
            <option value="height">height</option>
            <option value="width">width</option>
          </select>
        </div>
      </div>
      <div class="qf-grid-2">
        <div class="qf-field">
          <label class="qf-field-label" for="p-trimW">Trim width (mm)</label>
          <input id="p-trimW" class="qf-input" type="number" min="1" v-model.number="form.trimWidthMm" required />
        </div>
        <div class="qf-field">
          <label class="qf-field-label" for="p-trimH">Trim height (mm)</label>
          <input id="p-trimH" class="qf-input" type="number" min="1" v-model.number="form.trimHeightMm" required />
        </div>
      </div>
      <div class="qf-field">
        <label class="qf-field-label" for="p-notes">Notes</label>
        <textarea id="p-notes" class="qf-textarea" v-model="form.notes" rows="2"></textarea>
      </div>
      <div class="qf-row qf-row-end">
        <button class="qf-btn" type="button" @click="cancelForm">Cancel</button>
        <button class="qf-btn qf-btn-primary" type="submit" :disabled="appdata.busy">{{ editing ? 'Save changes' : 'Create project' }}</button>
      </div>
    </form>

    <div v-if="appdata.projectsList.length === 0" class="qf-empty">
      <p>No projects yet. Create your first project or finish the setup wizard.</p>
      <button class="qf-btn qf-btn-primary" type="button" @click="newProject">New project</button>
    </div>

    <div v-else class="qf-list" role="list">
      <button v-for="p in appdata.projectsList" :key="p.id" type="button" role="listitem"
        class="qf-list-item" :class="{ 'is-active': p.id === appdata.currentProjectId }"
        @click="select(p.id)">
        <span>
          <strong>{{ p.title }}</strong>
          <span class="qf-caption"> · {{ p.pages }} pages · {{ mm(p.trimW) }} x {{ mm(p.trimH) }} mm · {{ p.caliperUm }} um</span>
        </span>
        <span class="qf-kpi">rev {{ p.rev }}</span>
      </button>
    </div>

    <footer v-if="appdata.currentProject" class="qf-card">
      <h2 class="qf-card-title">Current project</h2>
      <div class="qf-kv">
        <span class="qf-field-label">Title</span><strong>{{ appdata.currentProject.title }}</strong>
        <span class="qf-field-label">Pages</span><strong>{{ appdata.currentProject.pages }}</strong>
        <span class="qf-field-label">Grain</span><strong>{{ appdata.currentProject.grainAxis }}</strong>
        <span class="qf-field-label">Revision</span><strong>{{ appdata.currentProject.rev }}</strong>
      </div>
      <div class="qf-row qf-current-actions">
        <button class="qf-btn" type="button" @click="editCurrent">Edit</button>
        <button class="qf-btn" type="button" @click="goSheets">Open Sheets</button>
      </div>
    </footer>
  </section>
</template>

<script>
import { ref, inject, computed } from 'vue';
import { toTicksMm } from '../engine/index.js';

export default {
  name: 'ProjectsWorkspace',
  props: {
    embedded: { type: Boolean, default: false }
  },
  emits: ['close'],
  setup(props, { emit }) {
    const store = inject('store');
    const appdata = inject('appdata');

    const showForm = ref(false);
    const editing = ref(false);
    const editingId = ref(null);
    const form = ref({ title: '', author: '', pages: 48, caliperUm: 100, grainAxis: 'height', trimWidthMm: 148, trimHeightMm: 210, notes: '' });

    const emptyForm = () => ({ title: '', author: '', pages: 48, caliperUm: 100, grainAxis: 'height', trimWidthMm: 148, trimHeightMm: 210, notes: '' });

    const currentTitle = computed(() => (appdata.currentProject ? appdata.currentProject.title : ''));

    function newProject() {
      showForm.value = true;
      editing.value = false;
      editingId.value = null;
      form.value = emptyForm();
    }

    function editCurrent() {
      const p = appdata.currentProject;
      if (!p) return;
      showForm.value = true;
      editing.value = true;
      editingId.value = p.id;
      form.value = {
        title: p.title, author: p.author, pages: p.pages, caliperUm: p.caliperUm,
        grainAxis: p.grainAxis, trimWidthMm: Math.round(p.trimW / 45720),
        trimHeightMm: Math.round(p.trimH / 45720), notes: p.notes || ''
      };
    }

    function cancelForm() {
      showForm.value = false;
      editing.value = false;
      editingId.value = null;
      form.value = emptyForm();
    }

    async function saveProject() {
      const input = {
        title: form.value.title,
        author: form.value.author,
        pages: form.value.pages,
        caliperUm: form.value.caliperUm,
        grainAxis: form.value.grainAxis,
        trimW: toTicksMm(Math.round(form.value.trimWidthMm)),
        trimH: toTicksMm(Math.round(form.value.trimHeightMm)),
        notes: form.value.notes
      };
      if (editing.value && editingId.value) {
        await appdata.updateProject(editingId.value, input);
      } else {
        await appdata.createProject(input);
      }
      cancelForm();
    }

    function select(id) {
      appdata.selectProject(id);
      store.workspace = 'projects';
      if (props.embedded) emit('close');
    }

    function goSheets() {
      store.workspace = 'sheets';
      store.drawer = null;
      if (props.embedded) emit('close');
    }

    function mm(ticks) {
      return Math.round(ticks / 45720);
    }

    return {
      store, appdata, showForm, editing, editingId, form, currentTitle, mm,
      newProject, editCurrent, cancelForm, saveProject, select, goSheets
    };
  }
};
</script>
