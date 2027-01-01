<template>
  <aside class="qf-drawer" aria-label="Drawer">
    <div class="qf-drawer-head">
      <h3 class="qf-card-title">{{ sectionTitle }}</h3>
      <button class="qf-btn" type="button" @click="close" aria-label="Close drawer">x</button>
    </div>
    <div v-if="store.drawer === 'help'" class="qf-drawer-section">
      <div class="qf-shortcuts">
        <div class="qf-shortcut-row"><span><span class="qf-kbd">Ctrl</span>+1..5</span><span>Switch workspace</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">Ctrl</span>+S</span><span>Save project</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">Ctrl</span>+Z</span><span>Undo</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">Ctrl</span>+<span class="qf-kbd">Shift</span>+<span class="qf-kbd">Z</span></span><span>Redo</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">&larr;</span> <span class="qf-kbd">&rarr;</span></span><span>Sheet prev / next</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">F</span></span><span>Focus front</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">B</span></span><span>Toggle blanks</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">C</span></span><span>Toggle creep</span></div>
        <div class="qf-shortcut-row"><span><span class="qf-kbd">Esc</span></span><span>Close drawer</span></div>
      </div>
      <div class="qf-empty">All values on screen are COMPUTED from the formulas shown. Nothing here is a guarantee about any particular press or paper supplier.</div>
    </div>
    <div v-else-if="store.drawer === 'projects'" class="qf-drawer-section">
      <ProjectsWorkspace :embedded="true" @close="close" />
    </div>
    <div v-else-if="store.drawer === 'backup'" class="qf-drawer-section">
      <div class="qf-empty">Backup / export lives in the Projects workspace (Export).</div>
      <button class="qf-btn qf-btn-primary" type="button" @click="exportZip">Export backup (zip)</button>
      <p class="qf-caption">Encrypted backups use a passphrase and stay local.</p>
    </div>
    <div v-else-if="store.drawer === 'sync'" class="qf-drawer-section">
      <div v-if="!isAdmin" class="qf-empty">Sync configuration is limited to admin role.</div>
      <div v-else>
        <p class="qf-caption">Sync is opt-in and never automatic. Queue entries are encrypted; the token lives only in the vault.</p>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ appdata.queueLength }}</div><div class="qf-kpi-label">Queued operations</div></div>
        <button class="qf-btn" type="button" @click="syncNow">Sync now</button>
      </div>
    </div>
    <div v-else-if="store.drawer === 'settings'" class="qf-drawer-section">
      <div class="qf-field">
        <label class="qf-field-label" for="settings-preset">Preset</label>
        <select id="settings-preset" class="qf-select" v-model="preset" @change="savePreset">
          <option value="guided">Guided</option>
          <option value="professional">Professional</option>
          <option value="pressroom">Pressroom</option>
        </select>
      </div>
      <div class="qf-field">
        <label class="qf-field-label" for="settings-role">Role</label>
        <select id="settings-role" class="qf-select" v-model="role" @change="saveRole">
          <option value="standard">Standard</option>
          <option value="pro">Pro</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <div class="qf-field">
        <label class="qf-field-label" for="settings-blur">Dock glass blur</label>
        <input id="settings-blur" class="qf-range" type="range" min="0" max="40" v-model.number="blur" @change="saveBlur" />
      </div>
    </div>
    <div v-else class="qf-empty">No drawer section selected.</div>
  </aside>
</template>

<script>
import { inject, computed, ref } from 'vue';
import ProjectsWorkspace from './ProjectsWorkspace.vue';
import { useToast } from '../composables/useToast.js';
import { roleCan } from '../state/role.js';
import { exportBackup, getBackupValues } from '../backup/export.js';
import { setProp } from '../styles/inline.js';

export default {
  name: 'SheetDrawer',
  emits: ['close'],
  components: {
    ProjectsWorkspace
  },
  setup(_, { emit }) {
    const store = inject('store');
    const appdata = inject('appdata');
    const toast = useToast();

    const preset = ref(appdata.prefs.preset || 'professional');
    const role = ref(appdata.prefs.role || 'standard');
    const blur = ref(appdata.prefs['dock-glass-blur'] || 18);

    const isAdmin = computed(() => roleCan(appdata.prefs.role || 'standard', 'sync-config'));
    const sectionTitle = computed(() => ({
      help: 'Help',
      projects: 'Projects',
      backup: 'Backup',
      sync: 'Sync',
      settings: 'Settings'
    }[store.drawer] || 'Drawer'));

    function close() {
      emit('close');
      store.drawer = null;
    }

    async function saveBlur() {
      await appdata.savePref('dock-glass-blur', blur.value);
      setProp(document.body, '--glass-blur', blur.value + 'px');
      toast.show('Glass blur updated', 'success');
    }

    async function savePreset() {
      await appdata.savePref('preset', preset.value);
      toast.show('Preset saved', 'success');
    }

    async function saveRole() {
      await appdata.savePref('role', role.value);
      toast.show('Role saved', 'success');
    }

    async function exportZip() {
      try {
        const values = await getBackupValues(appdata.db);
        const { bytes } = await exportBackup(appdata.db, values, null);
        downloadBlob('quire-forge-backup.zip', bytes);
        toast.show('Backup exported', 'success');
      } catch (err) {
        toast.show('Backup export failed: ' + (err.code || err.message || 'unknown'), 'danger');
      }
    }

    async function syncNow() {
      try {
        const values = await getBackupValues(appdata.db);
        void values;
        toast.show('Sync is opt-in and queued from the sync workspace.', 'info');
      } catch (err) {
        toast.show('Sync failed: ' + (err.code || err.message || 'unknown'), 'danger');
      }
    }

    function downloadBlob(filename, bytes) {
      const blob = new Blob([bytes], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return {
      store, appdata, preset, role, blur, isAdmin, sectionTitle,
      close, saveBlur, savePreset, saveRole, exportZip, syncNow
    };
  }
};
</script>
