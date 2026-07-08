# BUILD SPEC — Personal Gym Tracker (clean rebuild)

> **This is the single source of truth for the rebuild.** Read this file top to bottom before writing any code. It tells you *what* to build, *in what order*, and *how to know each phase is done*. The other files in `/docs` are reference detail: `data-model.md` (schema), `user-flows.md` (screen-by-screen behaviour), `architecture.md` (how the code is shaped), `progression-engine.md` (the exact ruleset — read this one carefully), `open-questions.md` (nothing here should block you; all build-affecting questions are resolved).

---

## 0. What you are doing and how

You are doing a **clean rewrite** of an existing personal gym tracker. A previous version exists with ~13 working screens; it went in circles because dependencies were implicit and the progression engine was never built. **Do not migrate the old code file-by-file.** Build fresh from these docs. You may reuse logic/markup from the old files where it already matches this spec — but the new app's shape (ES modules, the schema in `data-model.md`, the engine in `progression-engine.md`) is defined *here*, and this wins over anything in the old code.

**The owner is a smart non-coder.** Every rule in `CLAUDE.md` about how to work with them applies to this whole build: explain before you change, one logical step at a time, tell them exactly how to test each step and what they should see. **Build in the phases in section 4 below. Stop at the end of each phase, tell the owner how to verify it, and wait for their confirmation before starting the next phase.** Do not build all phases in one silent pass.

**Before Phase 1, `git init` and make an initial commit** so there is always a fallback. Commit at the end of each phase with a clear message.

---

## 1. What this app is

A personal-use, local-first, offline-capable gym tracker for **one user**. It:
- manages a training **Program** made of named **Workout** days,
- logs **Sessions** live in the gym (must work with no signal),
- gives **explained, rule-based progression nudges** — with first-class support for calisthenics / skill work, not just weighted lifts.

The progression engine is the whole point of the app — "not a rep counter." It is the north-star feature and the reason this rebuild exists.

**One user, no accounts, no server, no sync.** The phone's IndexedDB is the only source of truth.

---

## 2. Settled technical decisions (do not re-litigate these)

| Decision | Choice |
|---|---|
| Language | Plain HTML + CSS + JavaScript. No framework. |
| Modules | **Native ES modules** (`import`/`export`). No bundler, no build step — browsers load modules directly. This replaces the old "everything is a global, load order matters" approach. Dependencies must be explicit imports so a broken one is a loud error, not a silent bug. |
| Storage | IndexedDB via **Dexie** (the one third-party dependency). |
| Hosting | A hosted URL (Cloudflare Pages / Netlify / GitHub Pages). **Not** `file://` — it blocks service workers. The owner bookmarks the URL; they do **not** install anything. |
| Offline | **Included, but built last and kept isolated** (Phase 5). A minimal service worker caches the app shell so a fresh load works with no signal. If it proves fiddly it can be dropped without touching any app logic. |
| Data records | Every record carries a UUID `id` and an epoch-ms `modifiedAt`. Keeps future sync *possible*; **do not build sync.** |
| CSV export | **Out of scope for this build.** Documented, not built. The set-record shape must stay export-friendly (universal columns) so it's a later add, not a rebuild. |

---

## 3. Scope of this build

### In scope (build these)
1. Exercise library — 3 modes (weighted / bodyweight-progression / skill-hold).
2. Program → Workout → Session structure with target snapshots.
3. Live offline logging session, all three modes, pre-fill / "never a blank set."
4. **Progression engine** — the four states, computed lazily. See `progression-engine.md`. *This is the priority.*
5. **Level-up UX** — loud celebratory moment on "ready to progress"; quiet plateau/regression nudges.
6. **Editable past sets** — from Exercise History, edits feed the engine.
7. Body measurement logging (bodyweight + 5 measurements, trends).
8. Weekly streak / consistency widget on the home screen.
9. Mid-session exercise substitution (swap), this-session-only.
10. Onboarding wizard + 3 sample programs (first-run).
11. Rest timer, skill-hold stopwatch, exercise merge, ladder presets — carried over as accepted scope.
12. Offline service worker (Phase 5, isolated).

### Out of scope (do not build; documented as future)
- CSV export (later phase).
- Program revision / version history (schema carries `version`/`previousVersionId`; UI stays a disabled "coming later" stub).
- Analytics beyond the weekly streak (overload trends, weekly volume, 1RM, etc.).
- Sync / conflict resolution, multi-user, accounts, social, video library, AI form-check, wearables, nutrition, auto-generated programming, a general goals system.

---

## 4. Build phases (execute in order; checkpoint between each)

Each phase ends with: a git commit, a plain-language summary of what changed, and **exact test steps + expected result** for the owner. Then stop and wait.

### Phase 0 — Foundation
- `git init`, first commit of the empty/scaffold state.
- Create `index.html` shell, `style.css`, the ES-module file structure per `architecture.md`, Dexie loaded as a module, and `db.js` with the **full schema from `data-model.md`** (all tables, correct indexes). No screens yet beyond an empty shell + bottom tab bar.
- **Done when:** app loads without console errors; Dexie opens the database; the tab bar renders.

### Phase 1 — Core data + library + program structure
- Exercise library (3 modes, add/edit/delete with the deletion guards in `requirements.md`).
- Program → Workout → Session model and the screens to build a program and its workout days.
- Onboarding wizard + 3 sample programs (first-run when zero programs exist).
- **Done when:** owner can create/load a program with multiple named days holding a mix of exercise modes, each with targets.

### Phase 2 — Live logging session
- The live logging screen: one exercise at a time, all three mode shapes, pre-fill / never-blank, mark done/skip, auto-advance, rest timer, skill-hold stopwatch, per-set note, mid-session swap.
- Every write commits to IndexedDB immediately (no in-memory "save later").
- **Done when:** owner can log a full session across all three modes fully offline; closing the app mid-session loses nothing.

### Phase 3 — Progression engine  ← the priority
- Implement the engine **exactly** per `progression-engine.md`: the four states, per-workout-day streak counting, the skipped-set and swapped-in rules, computed lazily from the set log with no precomputed/stored progression state.
- Surface state on the Exercise History screen and (as nudges) where flows specify.
- **Done when:** the four states reproduce on demand using the test scenarios in `progression-engine.md`, and recompute correctly after data changes.

### Phase 4 — Level-up UX + editable past sets
- **Level-up moment:** on the set that pushes an exercise to "ready to progress," a celebratory card animates in over the session screen with the specific justification and the suggested next weight/rung. Weighted = same beat, quieter. Fires **once** per crossing, never repeats until the streak is re-earned at the new level.
- **Plateau / regression:** quiet, non-interruptive — shown on the exercise/history view only, never as a mid-workout interrupt.
- **Editable past sets:** from Exercise History (or a session-detail view), edit any field of any past set; the change shows immediately and re-feeds the engine.
- **Done when:** a real level-up triggers the celebration once; editing a past set both updates history and changes the relevant nudge.

### Phase 5 — Offline (isolated, droppable)
- Add `manifest.json` (basic metadata for a nicer bookmark; installability is *not* a goal) and a minimal **service worker** that caches the app shell (HTML/CSS/JS/Dexie/fonts) so a fresh load works with zero network. No app logic changes in this phase.
- **Done when:** with the tab fully closed and the device offline, reopening the bookmarked URL still loads and runs.

---

## 5. Definition of done (whole app)

- Log a full workout offline across all three modes; nothing lost on close/reopen.
- The four progression states each reproduce correctly and match `progression-engine.md` exactly, including the skipped-set, per-day, and swapped-in rules.
- A genuine "ready to progress" fires the celebratory moment once; plateau/regression stay quiet.
- Any past set is editable and the edit flows through to history *and* nudges.
- Body metrics, weekly streak, swap, onboarding, timers, merge, presets all work per `user-flows.md`.
- Fresh offline load works (Phase 5) — or, if Phase 5 was dropped by owner decision, the app still runs offline once loaded.
- No console errors. Every cross-file dependency is an explicit `import`.

---

## 6. Hard rules (from CLAUDE.md — never break)

- Never read, print, or commit `.env` or any secret.
- Warn and get an explicit "yes" before deleting or overwriting any file or data; show what will be lost first.
- If a task seems to need a server/backend/sync, **stop and ask** — it means something is being overcomplicated.
- When unsure what the owner wants, ask — do not guess and build.
- If a change affects the data model or these requirements, say so out loud before doing it.
