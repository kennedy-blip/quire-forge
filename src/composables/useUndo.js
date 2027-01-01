// Undo stack for project field edits and signature size edits. 200 steps.
export const UNDO_LIMIT = 200;

export function createUndoStack() {
  let undo = [];
  let redo = [];

  function push(entry) {
    if (!entry) return;
    undo.push(entry);
    if (undo.length > UNDO_LIMIT) undo.shift();
    redo = [];
  }

  function pop(lastKnown) {
    if (undo.length === 0) return null;
    const entry = undo.pop();
    redo.push(entry);
    return entry;
  }

  function nextRedo() {
    if (redo.length === 0) return null;
    const entry = redo.pop();
    undo.push(entry);
    return entry;
  }

  function canUndo() { return undo.length > 0; }
  function canRedo() { return redo.length > 0; }
  function size() { return undo.length; }
  function clear() { undo = []; redo = []; }

  return { push, pop, nextRedo, canUndo, canRedo, size, clear };
}
