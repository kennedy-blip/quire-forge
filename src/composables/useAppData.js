// App-level data wiring. Owns the IndexedDB handle and the reactive project /
// paper / signature data. Components inject this via provide/inject.
import { ref, computed, reactive } from 'vue';
import { openDatabase, closeDatabase } from '../db/open.js';
import * as projects from '../db/projects.js';
import * as papers from '../db/papers.js';
import * as signatures from '../db/signatures.js';
import * as state from '../db/state.js';
import * as queue from '../db/queue.js';
import { readAllPrefs, writePref, defaultPrefs } from '../state/prefs.js';
import { signaturePlan, planSheets } from '../engine/index.js';
import { runGate, GATE_ACTIVE, GATE_SIMULATOR, GATE_RESTRICTED } from './useGate.js';

export const APPDATA_KEY = Symbol('appdata');

export function useAppData() {
  const db = ref(null);
  const ready = ref(false);
  const error = ref('');
  const projectsList = ref([]);
  const papersList = ref([]);
  const signaturesList = ref([]);
  const currentProjectId = ref(null);
  const currentPaperId = ref(null);
  const selectedSheetIndex = ref(0);
  const selectedSignatureIndex = ref(0);
  const queueLength = ref(0);
  const prefs = reactive(defaultPrefs());
  const gate = reactive({ state: GATE_RESTRICTED, webgl2: false, cryptoSubtle: false, indexedDB: false, offscreenCanvas: false, capacitor: false });
  const status = ref('');
  const busy = ref(false);

  const currentProject = computed(() => projectsList.value.find((p) => p.id === currentProjectId.value) || null);
  const currentPaper = computed(() => papersList.value.find((p) => p.id === currentPaperId.value) || null);
  const currentSignatures = computed(() => signaturesList.value.filter((s) => s.projectId === currentProjectId.value));
  const hasProjects = computed(() => projectsList.value.length > 0);

  async function ensureDb() {
    if (db.value) return db.value;
    db.value = await openDatabase();
    return db.value;
  }

  async function refreshProjects() {
    const d = await ensureDb();
    projectsList.value = await projects.listProjects(d);
    if (!projectsList.value.some((p) => p.id === currentProjectId.value)) {
      currentProjectId.value = projectsList.value.length > 0 ? projectsList.value[0].id : null;
    }
    return projectsList.value;
  }

  async function refreshPapers() {
    const d = await ensureDb();
    papersList.value = await papers.listPapers(d);
    if (!papersList.value.some((p) => p.id === currentPaperId.value)) {
      currentPaperId.value = papersList.value.length > 0 ? papersList.value[0].id : null;
    }
    return papersList.value;
  }

  async function refreshSignatures() {
    if (!currentProjectId.value) {
      signaturesList.value = [];
      return signaturesList.value;
    }
    const d = await ensureDb();
    signaturesList.value = await signatures.listSignatures(d, currentProjectId.value);
    return signaturesList.value;
  }

  async function refreshQueue() {
    const d = await ensureDb();
    queueLength.value = await queue.queueLength(d);
  }

  async function loadAll() {
    ready.value = false;
    error.value = '';
    try {
      const d = await ensureDb();
      const next = await readAllPrefs(d);
      for (const key of Object.keys(next)) prefs[key] = next[key];
      await refreshProjects();
      await refreshPapers();
      await refreshSignatures();
      await refreshQueue();
      const gateResult = runGate();
      Object.assign(gate, gateResult);
      ready.value = true;
    } catch (err) {
      error.value = err && err.message ? err.message : 'LOAD_FAILED';
      ready.value = true;
    }
  }

  async function savePref(name, value) {
    const d = await ensureDb();
    prefs[name] = value;
    return writePref(d, name, value);
  }

  async function createProject(input) {
    busy.value = true;
    try {
      const d = await ensureDb();
      const record = await projects.createProject(d, input);
      currentProjectId.value = record.id;
      await refreshProjects();
      status.value = 'Project created';
      return record;
    } finally {
      busy.value = false;
    }
  }

  async function updateProject(id, patch) {
    if (!id) return null;
    busy.value = true;
    try {
      const d = await ensureDb();
      const record = await projects.updateProject(d, id, patch);
      await refreshProjects();
      status.value = 'Project saved';
      return record;
    } finally {
      busy.value = false;
    }
  }

  async function createPaper(input) {
    busy.value = true;
    try {
      const d = await ensureDb();
      const record = await papers.createPaper(d, input);
      currentPaperId.value = record.id;
      await refreshPapers();
      status.value = 'Paper saved';
      return record;
    } finally {
      busy.value = false;
    }
  }

  async function updatePaper(id, patch) {
    busy.value = true;
    try {
      const d = await ensureDb();
      const record = await papers.updatePaper(d, id, patch);
      await refreshPapers();
      status.value = 'Paper saved';
      return record;
    } finally {
      busy.value = false;
    }
  }

  async function selectProject(id) {
    currentProjectId.value = id;
    selectedSheetIndex.value = 0;
    selectedSignatureIndex.value = 0;
    await refreshSignatures();
  }

  async function syncSignaturesForCurrent() {
    const d = await ensureDb();
    const settings = currentProject.value;
    if (!settings) return;
    const planObj = signaturePlan(settings.pages, settings.allowedSizes);
    // Replace the current signature rows with the computed plan (in one transaction path)
    const existing = await signatures.listSignatures(d, settings.id);
    for (const row of existing) await signatures.deleteSignature(d, row.id);
    let startPage = 1;
    for (let si = 0; si < planObj.sizes.length; si += 1) {
      const pages = planObj.sizes[si];
      await signatures.createSignature(d, {
        projectId: settings.id,
        order: si,
        pages,
        startPage,
        blankPages: []
      });
      startPage += pages;
    }
    await refreshSignatures();
    await refreshProjects();
    status.value = 'Signatures synced to plan';
  }

  async function undo(stack, mutator) {
    const entry = stack.pop();
    if (!entry) return null;
    await mutator(entry);
    return entry;
  }

  async function destroy() {
    if (db.value) await closeDatabase(db.value);
    db.value = null;
  }

  return {
    db, ready, error, status, busy,
    projectsList, papersList, signaturesList,
    currentProjectId, currentPaperId, currentProject, currentPaper, currentSignatures,
    hasProjects, selectedSheetIndex, selectedSignatureIndex, queueLength, prefs, gate,
    loadAll, refreshProjects, refreshPapers, refreshSignatures, refreshQueue,
    savePref, createProject, updateProject, createPaper, updatePaper,
    selectProject, syncSignaturesForCurrent, undo, destroy
  };
}
