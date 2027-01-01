<template>
  <nav class="qf-dock" role="navigation" aria-label="Workspaces">
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      class="qf-dock-item"
      :class="{ 'is-active': store.workspace === item.id }"
      :aria-pressed="store.workspace === item.id"
      @click="go(item.id)"
    >{{ item.label }}</button>
  </nav>
</template>

<script>
import { inject } from 'vue';
import { WORKSPACE_LIST } from '../state/store.js';

export default {
  name: 'Dock',
  setup() {
    const store = inject('store');
    const items = WORKSPACE_LIST;

    function go(id) {
      store.workspace = id;
      store.drawer = null;
    }

    return { store, items, go };
  }
};
</script>
