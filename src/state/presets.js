// Preset helpers. Guided / Professional / Pressroom change real layout and behaviour.
export const PRESETS = {
  GUIDED: 'guided',
  PROFESSIONAL: 'professional',
  PRESSROOM: 'pressroom'
};

export const PRESET_LABELS = {
  guided: 'Guided',
  professional: 'Professional',
  pressroom: 'Pressroom'
};

export function presetLabel(preset) {
  return PRESET_LABELS[preset] || preset;
}

// What each preset controls. Guided: single-column stacked flow, numbered steps,
// collapsed imposition grid. Professional: two-pane split with sheet preview and
// grid side by side. Pressroom: project side panel removed, paper list rail,
// sheet preview taking 90% of the viewport.
export const PRESET_LAYOUT = {
  guided: {
    singleColumn: true,
    collapseGrid: true,
    sidePanel: false,
    paperRail: false,
    previewRatio: 0.5,
    steps: true
  },
  professional: {
    singleColumn: false,
    collapseGrid: false,
    sidePanel: true,
    paperRail: false,
    previewRatio: 0.62,
    steps: false
  },
  pressroom: {
    singleColumn: false,
    collapseGrid: false,
    sidePanel: false,
    paperRail: true,
    previewRatio: 0.92,
    steps: false
  }
};

export function layoutFor(preset) {
  return PRESET_LAYOUT[preset] || PRESET_LAYOUT.professional;
}
