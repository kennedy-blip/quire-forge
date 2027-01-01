// Toast queue with a single most-recent message and automatic dismissal.
import { ref } from 'vue';

const message = ref('');
const kind = ref('info');
let timer = null;
const listeners = new Set();

export function useToast() {
  function show(text, type = 'info') {
    if (typeof text !== 'string') text = String(text || '');
    message.value = text;
    kind.value = type;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      message.value = '';
      kind.value = 'info';
    }, 2600);
    for (const listener of listeners) listener(text, type);
    return text;
  }

  function onShow(listener) { listeners.add(listener); return () => listeners.delete(listener); }

  return { message, kind, show, onShow };
}
