// App-level state. Views are workspaces, not routes.
import { reactive } from 'vue';

export const WORKSPACES = {
  PROJECTS: 'projects',
  SHEETS: 'sheets',
  BIND: 'bind',
  PAPER: 'paper',
  INSPECTOR: 'inspector'
};

export const WORKSPACE_LIST = [
  { id: WORKSPACES.PROJECTS, label: 'Projects' },
  { id: WORKSPACES.SHEETS, label: 'Sheets' },
  { id: WORKSPACES.BIND, label: 'Bind' },
  { id: WORKSPACES.PAPER, label: 'Paper' },
  { id: WORKSPACES.INSPECTOR, label: 'Inspector' }
];

export const PREVIEW_LABEL = 'Desktop | Mobile APK Frame Preview';

export function createAppStore() {
  return reactive({
    workspace: WORKSPACES.PROJECTS,
    previewMode: false,
    splashDone: false,
    drawer: null, // 'projects' | 'settings' | 'backup' | 'sync' | 'help'
    selectedProjectId: null,
    selectedPaperId: null,
    selectedSheetIndex: 0,
    selectedSignatureIndex: 0,
    focus: 'front',
    sheetZoom: 100,
    showBlanks: true,
    showCreep: true,
    preset: 'professional',
    role: 'standard',
    theme: 'dark-obsidian',
    gate: 'RESTRICTED',
    underlayMode: 'pending',
    syncConfigured: false,
    syncState: 'off',
    queueLength: 0,
    statusMessage: '',
    undoStackAvailable: false,
    toast: '',
    toastKind: 'info'
  });
}
