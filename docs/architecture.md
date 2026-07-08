# Architecture Overview — Personal Gym Tracker (rebuild)

## App structure

Plain static site, **no build step**. `index.html` is a single shell containing every screen as a hidden `<section class="screen">`, plus a fixed bottom tab bar. Logic lives in **native ES modules** — `<script type="module">` — loaded by explicit `import`, not by global load order.

```
index.html          shell — every screen a hidden <section>, wired by router.js
style.css           all styling
lib/dexie.mjs       the one third-party dependency (ES-module build of Dexie)
lib/fonts/          self-hosted webfonts
db.js               exports the Dexie `db` + schema + core read/write helpers
util.js             exports shared constants (MUSCLES, MODES, WEIGHT_INCREMENTS) + pure helpers (newId, now, todayString)
router.js           exports showScreen(); shows/hides sections, no history/back-stack
progression.js      exports the progression engine (pure functions over the sets log — see progression-engine.md)
One module per screen:
  presets.js, exercises.js, exercise-history.js, programs.js,
  workouts.js, home.js, session.js, body.js, progress.js
seed.js             sample-data + onboarding-loader helpers
onboarding.js       first-run wizard screen
sw.js               service worker (Phase 5 only — app-shell cache)
manifest.json       basic metadata (Phase 5 — for a nicer bookmark, not installability)
docs/               these documents
```

### Why ES modules (the key change from the old build)

The previous version made every top-level `function`/`let` a global and relied on script load order, with `typeof fn === 'function'` guards for forward-references. That made broken dependencies **silent** — a likely cause of the "going in circles" breakdowns. In the rebuild, **every cross-file dependency is an explicit `import`**, so a missing or misordered dependency is a **loud, immediate error** in the console rather than a screen that quietly misbehaves. Same plain-JS simplicity, no bundler, no build step — browsers load ES modules natively.

**Pattern per screen module:** it `export`s one `render<Screen>Screen()` function that owns its `<section>`, does its own Dexie reads/writes (importing helpers from `db.js`), builds its DOM (template strings + a little `createElement` for interactive rows), and re-attaches its listeners. `router.js` imports and calls the right render function on navigation.

## State management

No state library, no central store. Two kinds of state, kept separate:

1. **Persistent — IndexedDB is the only source of truth.** Every meaningful action (log a set, create a program, edit an exercise) writes to Dexie immediately, then the screen re-renders by re-reading. There is no in-memory "save later" copy — this is why closing the app mid-workout loses nothing.
2. **Ephemeral UI state — module-scoped `let` per screen.** "Which edit row is open," "which tab is selected," "is the rest timer running" live as module-level `let`s (now truly module-private, not globals). Not persisted; a reload resets them — correct for a timer, harmless for edit-row selection (the underlying Set data is always safe in Dexie).

**Render pattern:** each screen wipes and rebuilds its section's `innerHTML`, then re-attaches listeners. No diffing — for one person's workout log the data is tiny, so simple-over-performant is deliberate.

## Where data lives

**Entirely local.** IndexedDB (via Dexie) is the only datastore. No server, no API, no network dependency for any core feature. Hard constraint: if a task seems to need a server, stop and ask.

Every record's `id` (UUID) + `modifiedAt` exists only so an optional future sync layer *could* be added without a schema rebuild — **sync is not built**, conflict resolution is out of scope.

## Offline (Phase 5 — isolated, droppable)

Because all data access is IndexedDB with zero network calls, the app already runs offline **once loaded**. The only gap is a **fresh load with no signal**. Phase 5 closes it with:
- `manifest.json` — basic metadata for a cleaner bookmark (installability is explicitly *not* a goal; the owner bookmarks, doesn't install).
- `sw.js` — a minimal service worker that caches the app shell (HTML/CSS/JS/Dexie/fonts) so a cold offline load works.

This phase touches **no app logic** and can be dropped without affecting anything else. It requires a **hosted URL** (Cloudflare Pages / Netlify / GitHub Pages) — `file://` blocks service workers, so the app is not run from a local file.

## Version control

`git init` before Phase 0 and commit at every phase boundary. There must always be a fallback commit to return to.

## .env

If a `.env` exists it is never read, printed, or committed (hard rule). A static ES-module app has no build step to inject env vars anyway; it's irrelevant to runtime. Leave it alone.
