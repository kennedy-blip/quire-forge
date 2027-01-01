# QUIRE-FORGE

Book imposition and binding studio. Every page in its place before the first cut.

QUIRE-FORGE is a single-page application (Vue 3, plain JavaScript) plus a small
native shell. It computes signature plans, sheet fits, cover layouts and creep
allowances for book imposition, and layouts imposition sheets on a canvas.
Every value shown is labeled COMPUTED and derived from a documented formula.

## Layout

- `src/engine/` - the pure calculation layer. Units, grain fit, imposition,
  signatures, cover, creep, paper. No DOM, no I/O.
- `src/render/` - canvas and SVG rendering of sheets.
- `src/components/` - the Vue workspaces and shell.
- `src/db/` - IndexedDB persistence (projects, papers, signatures, revisions,
  vault state, sync queue).
- `src/state/` - app store, prefs, presets, role gates.
- `src/export/` - deterministic exports (plain text, JSON, SVG).
- `src/backup/` - encrypted backup writer and reader.
- `src/sync/` - explicit-opt-in sync client, envelope, crypto, backoff.
- `src/apk/`, `src/native/` - APK hub runtime and native runtime bridge.
- `relay-go/` - the relay server the sync client talks to (read-only JSON store).
- `android/` - the Capacitor Android scaffold (Java).
- `src/gl/` - the underlay (WebGL2, with 2D canvas fallback).

## Commands

- `npm run dev` - start the dev server (Vite).
- `npm run build` - production build + service worker precache.
- `npm run test:unit` - Vitest with jsdom.
- `npm run test:e2e` - Playwright (needs browsers installed).
- `npm run parity` - JS engine vs golden fixtures.
- `npm run parity:rust` - JS vs Rust vs golden fixtures (needs cargo).
- `npm run audit` - language composition audit (source-audit.json).
- `npm run check:ts` - TypeScript hygiene check (must stay green).
- `npm run apk:hub` - prepare the APK hub manifest from a built dist/.

The source composition target (Vue 55 / JS 14 / Rust 12 / Java 8 / Go 6 /
GLSL 2.5 / CSS 2.5) is aspirational; `npm run audit` reports the current
reality and is expected to fail until the remaining composition targets are
reached. Do not disable or widen it.
