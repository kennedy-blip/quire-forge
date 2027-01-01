# QUIRE-FORGE architecture

## Layers

The app is organized as layered pure functions with a thin reactive shell on
top. No layer may reach forward past its boundary.

1. `engine/` - pure formulas (no I/O, no DOM). Fixtures in `fixtures/` are the
   contract; `scripts/parity.mjs` enforces it against the Rust mirror.
2. `db/` - persistence via IndexedDB. One transaction per write path.
3. `state/` - the app store (workspaces, drawer, preview mode) and prefs.
4. `composables/` - app data wiring (projects, papers, signatures), gate
   probes, toasts, shortcuts.
5. `components/` (Vue) - workspaces and shell. No business formulas; everything
   computed comes from `engine/`.
6. `export/`, `backup/`, `sync/` - deterministic output and explicit-opt-in
   sync. Exports are byte-for-byte reproducible (no timestamps, no random ids).
7. `apk/`, `native/` - the APK hub (deterministic manifest + verification) and
   the native runtime bridge (deep links, native capability detection).

## Determinism rules

- Byte-stable output: no timestamps, no random identifiers, no locale-dependent
  formatting in export/backup/QR paths. QR and export paths are parity-verified
  against the Rust mirror.
- Caps wherever possible: 20k signatures, 12 allowed sizes, 1 MB payloads,
  10 MB backup entries, 25 MB backup total, 256 KiB payloads - all enforced in
  `db/` and `sync/`.

## Gate

The hardware gatekeeper in `composables/useGate.js` reports only ACTIVE,
SIMULATOR ACTIVE or RESTRICTED from real probes (WebGL2, crypto.subtle,
IndexedDB, OffscreenCanvas, Capacitor). Nothing is guessed; nothing is
"expected to work".

## Native

`android/` carries the Capacitor scaffold (Java). `relay-go/` carries the Go
sync relay (stdlib only). Both are source-level scaffolds: they build and run
with their toolchains (`npx cap sync android`, `go build ./...`), which are
not exercised in this workspace.
