<template>
  <div class="qf-app" :class="{ 'qf-app-surface-blur': modalOpen }">
    <Underlay />

    <transition name="qf-fade">
      <div v-if="splashActive" class="qf-splash" @click="dismissSplash">
        <div class="qf-splash-text">
          <div class="qf-splash-mark">QF</div>
          <div class="qf-splash-sub">QUIRE-FORGE</div>
          <div class="qf-splash-bar"><span></span></div>
        </div>
      </div>
    </transition>

    <div class="qf-app-surface" :class="surfaceClass">
      <TopBar @open-gate="openGateModal" />
      <main class="qf-worksurface">
        <ProjectsWorkspace v-if="store.workspace === 'projects'" />
        <SheetsWorkspace v-else-if="store.workspace === 'sheets'" />
        <BindWorkspace v-else-if="store.workspace === 'bind'" />
        <PaperWorkspace v-else-if="store.workspace === 'paper'" />
        <InspectorWorkspace v-else-if="store.workspace === 'inspector'" />
      </main>
      <Dock />
    </div>

    <div v-if="store.drawer" class="qf-drawer-backdrop" @click="closeDrawer"></div>
    <SheetDrawer v-if="store.drawer" @close="closeDrawer" />

    <GateModal v-if="gateModalOpen" @close="closeGateModal" />
    <SetupWizard v-if="wizardOpen" @complete="onWizardComplete" />
    <SetupComplete v-if="completeOpen" :record="createdProject" @open-sheets="closeComplete" @stay="closeComplete" />

    <Toast />
  </div>
</template>

<script>
import { ref, computed, onMounted, onBeforeUnmount, provide } from 'vue';
import Underlay from './components/Underlay.vue';
import TopBar from './components/TopBar.vue';
import Dock from './components/Dock.vue';
import ProjectsWorkspace from './components/ProjectsWorkspace.vue';
import SheetsWorkspace from './components/SheetsWorkspace.vue';
import BindWorkspace from './components/BindWorkspace.vue';
import PaperWorkspace from './components/PaperWorkspace.vue';
import InspectorWorkspace from './components/InspectorWorkspace.vue';
import SheetDrawer from './components/SheetDrawer.vue';
import GateModal from './components/GateModal.vue';
import SetupWizard from './components/SetupWizard.vue';
import SetupComplete from './components/SetupComplete.vue';
import Toast from './components/Toast.vue';
import { createAppStore } from './state/store.js';
import { useAppData } from './composables/useAppData.js';
import { useToast } from './composables/useToast.js';
import { createShortcuts } from './composables/useShortcuts.js';
import { createUndoStack } from './composables/useUndo.js';
import { createNativeBridge } from './native/bridge.js';

export default {
  name: 'App',
  components: {
    Underlay, TopBar, Dock, ProjectsWorkspace, SheetsWorkspace, BindWorkspace,
    PaperWorkspace, InspectorWorkspace, SheetDrawer, GateModal, SetupWizard,
    SetupComplete, Toast
  },
  setup() {
    const store = createAppStore();
    const appdata = useAppData();
    provide('store', store);
    provide('appdata', appdata);

    const toast = useToast();
    const undoStack = createUndoStack();
    const nativeBridge = createNativeBridge();

    const splashActive = ref(true);
    const gateModalOpen = ref(false);
    const wizardOpen = ref(false);
    const completeOpen = ref(false);
    const createdProject = ref(null);

    // Splash: at most 1.5 seconds, skippable.
    let splashTimer = null;

    const surfaceClass = computed(() => {
      if (store.previewMode) return 'qf-preview-frame';
      if (store.drawer) return 'qf-blur-surface';
      return '';
    });

    const modalOpen = computed(() => gateModalOpen.value || wizardOpen.value || completeOpen.value);

    function dismissSplash() {
      if (!splashActive.value) return;
      splashActive.value = false;
      if (splashTimer) { clearTimeout(splashTimer); splashTimer = null; }
    }

    function openWizard() { wizardOpen.value = true; }
    function closeWizard() { wizardOpen.value = false; }
    function onWizardComplete(record) {
      createdProject.value = record;
      wizardOpen.value = false;
      completeOpen.value = true;
      toast.show('Project created', 'success');
    }
    function closeComplete() { completeOpen.value = false; }
    function openGateModal() { gateModalOpen.value = true; }
    function closeGateModal() { gateModalOpen.value = false; }
    function closeDrawer() { store.drawer = null; }

    function goWorkspace(id) {
      store.workspace = id;
      store.drawer = null;
    }

    const shortcuts = createShortcuts({
      enabled: () => !splashActive.value && !wizardOpen.value && !completeOpen.value && !gateModalOpen.value,
      actions: {
        projects: () => goWorkspace('projects'),
        sheets: () => goWorkspace('sheets'),
        bind: () => goWorkspace('bind'),
        paper: () => goWorkspace('paper'),
        inspector: () => goWorkspace('inspector'),
        'toggle-preview': () => { store.previewMode = !store.previewMode; },
        save: () => { appdata.refreshProjects().then(() => toast.show('Saved', 'success')); },
        undo: () => { toast.show('Nothing to undo yet.', 'info'); },
        redo: () => { toast.show('Nothing to redo yet.', 'info'); },
        escape: () => closeDrawer(),
        'sheet-prev': () => { store.selectedSheetIndex = Math.max(0, (store.selectedSheetIndex || 0) - 1); },
        'sheet-next': () => { store.selectedSheetIndex = (store.selectedSheetIndex || 0) + 1; },
        'sig-prev': () => { store.selectedSignatureIndex = Math.max(0, (store.selectedSignatureIndex || 0) - 1); },
        'sig-next': () => { store.selectedSignatureIndex = (store.selectedSignatureIndex || 0) + 1; },
        'focus-front': () => { store.focus = 'front'; },
        'toggle-blanks': () => { store.showBlanks = !store.showBlanks; },
        'toggle-creep': () => { store.showCreep = !store.showCreep; },
        'open-signature': () => { store.workspace = 'sheets'; }
      }
    });

    function onKeydown(event) {
      shortcuts.handle(event);
    }

    // Wire deep links into the workspace router. On web this is a no-op unless
    // a path was provided (e.g. APK launch while the app is closed), in which
    // case the app opens the matching workspace.
    const unbindDeepLink = nativeBridge.on('deep-link', (target) => {
      if (!target) return;
      const workspace = target.workspace;
      const allowed = ['projects', 'sheets', 'bind', 'paper', 'inspector'];
      if (allowed.includes(workspace)) goWorkspace(workspace);
      if (workspace === 'projects' && target.resourceId) appdata.selectProject(target.resourceId).catch(() => {});
    });

    onMounted(async () => {
      document.addEventListener('keydown', onKeydown);
      // Splash: show at most 1.5s; skippable on click or after load.
      splashTimer = setTimeout(dismissSplash, 1400);
      // Apply stored theme
      if (appdata.prefs.theme) document.body.setAttribute('data-theme', appdata.prefs.theme);
      await appdata.loadAll();
      if (document.body.getAttribute('data-theme') !== appdata.prefs.theme) {
        document.body.setAttribute('data-theme', appdata.prefs.theme);
      }
      // Splash resolves once data is in (or at cap) and then the wizard can open
      dismissSplash();
      if (!appdata.hasProjects) openWizard();
    });

    onBeforeUnmount(() => {
      document.removeEventListener('keydown', onKeydown);
      if (unbindDeepLink) unbindDeepLink();
      if (splashTimer) clearTimeout(splashTimer);
      appdata.destroy();
    });

    return {
      store, appdata, surfaceClass, modalOpen,
      splashActive, gateModalOpen, wizardOpen, completeOpen, createdProject,
      dismissSplash, openGateModal, closeGateModal, openWizard, closeWizard,
      onWizardComplete, closeComplete, closeDrawer, goWorkspace, undoStack,
      nativeBridge
    };
  }
};
</script>
