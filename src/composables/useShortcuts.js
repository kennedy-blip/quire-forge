// Keyboard shortcuts. Ignored while a text input has focus.
export const SHORTCUTS = {
  COMPOSE: ['ctrl', 'meta'],
  PROJECTS: '1',
  SHEETS: '2',
  BIND: '3',
  PAPER: '4',
  INSPECTOR: '5',
  PREVIEW: '.',
  SAVE: 's',
  UNDO: 'z',
  REDO: 'z'
};

export function isInputFocused(target) {
  if (!target) return false;
  const tag = (target.tagName || '').toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

export function matchShortcut(event, actions) {
  if (isInputFocused(event.target)) return null;
  const mod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (mod && ['1', '2', '3', '4', '5'].includes(key)) {
    return { action: ['projects', 'sheets', 'bind', 'paper', 'inspector'][Number(key) - 1] };
  }
  if (mod && key === '.') return { action: 'toggle-preview' };
  if (mod && key === 's') return { action: 'save' };
  if (mod && key === 'z' && event.shiftKey) return { action: 'redo' };
  if (mod && key === 'z') return { action: 'undo' };
  if (key === 'Escape') return { action: 'escape' };
  // Sheets workspace arrows and function keys, only when not a text input
  if (event.ctrlKey || event.metaKey) return null;
  if (key === 'ArrowLeft') return { action: 'sheet-prev' };
  if (key === 'ArrowRight') return { action: 'sheet-next' };
  if (key === 'ArrowUp') return { action: 'sig-prev' };
  if (key === 'ArrowDown') return { action: 'sig-next' };
  if (key === 'f') return { action: 'focus-front' };
  if (key === 'b') return { action: 'toggle-blanks' };
  if (key === 'c') return { action: 'toggle-creep' };
  if (key === 'Enter') return { action: 'open-signature' };
  return null;
}

export function createShortcuts({ actions, enabled = () => true } = {}) {
  function handle(event) {
    if (!enabled()) return false;
    const match = matchShortcut(event, actions);
    if (!match) return false;
    const fn = actions ? actions[match.action] : null;
    if (typeof fn === 'function') {
      event.preventDefault();
      fn(event);
      return true;
    }
    return false;
  }

  return { handle, matchShortcut };
}
