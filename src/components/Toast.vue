<template>
  <div v-if="message" class="qf-toast" role="status" :class="'qf-toast-' + kind">{{ message }}</div>
</template>

<script>
import { computed } from 'vue';
import { useToast } from '../composables/useToast.js';

export default {
  name: 'Toast',
  setup() {
    const { message, kind } = useToast();
    return { message, kind };
  }
};
</script>
