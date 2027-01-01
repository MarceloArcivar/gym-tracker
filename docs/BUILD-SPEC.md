# BUILD SPEC — Personal Gym Tracker

> **Status (2026-12-28): the app is built.** Every phase below is done. This file now records **how the app was built**, the technical decisions that are **settled**, and **how a change is made and verified from here on**. What to build next is in `backlog.md`.

---

## 1. What this app is

A personal-use, local-first, offline-capable gym tracker for **one user**. It:
- manages a training **Program** made of named **Workout** days,
- logs **Sessions** live in the gym (works with no signal),
- gives **explained, rule-based progression nudges**, with first-class support for calisthenics / skill work, not just weighted lifts.

The progression engine is the whole point of the app — "not a rep counter."

**One user, no accounts, no server, no sync.** The phone's IndexedDB is the only source of truth.

**The owner is a smart non-coder.** Every rule in `CLAUDE.md` about working with them applies to every change: explain before you change, one logical step at a time, exact test steps, a recommendation with every decision.

---

## 2. Settled technical decisions (do not re-litigate)

| Decision | Choice |
|---|---|
| Language | Plain HTML + CSS + JavaScript. No framework. |
| Modules | **Native ES modules**, no bundler, no build step. Every dependency is an explicit `import`, so a broken one is a loud error. |
| Storage | IndexedDB via **Dexie** — the only third-party code (`lib/dexie.mjs`). |
| Hosting | A hosted `https://` URL (GitHub Pages), opened in the browser or **added to the Home Screen** (encouraged on first run, since 2026-12-31). Never `file://` (it blocks service workers). |
| Offline | A minimal service worker caches the app shell (`sw.js`). Isolated from app logic. |
| Data records | Every record carries a UUID `id` and an epoch-ms `modifiedAt`, so sync stays *possible*; **sync is not built.** |
| Security | A strict Content-Security-Policy in `index.html`: only this site's own scripts, never inline, no outside connections. |
| Fonts | Self-hosted (Fraunces, Inter). No CDN at runtime. |

---

## 3. How it was built

**Original rebuild (2026-07-08 → 2026-08-18)** — a clean rewrite of an older app that had gone in circles (implicit globals, no engine). Built in checkpointed phases:

| Phase | Delivered |
|---|---|
| 0 — Foundation | Shell, styles, ES-module layout, Dexie schema |
| 1 — Core data | Exercise library (3 modes), Program → Workout structure, onboarding + samples |
| 2 — Live logging | All three modes, pre-fill, rest timer, stopwatch, swap, skip/undo |
| 3 — Progression engine | Four states, per-day streaks, skip and swap rules |
| 4 — Level-up + edits | Celebration takeover; editable past sets |
| 5 — Offline | Service worker + manifest |
| Fixes | Measurements tab, CSV export, erase-all, CSP, iOS numeric keyboards, skill-hold auto-cycle, quick timer, sound cues |

**Improvement round v2 (2026-12-21), phases A → H** — UX/UI/motion: finishable workouts and the new session layout, 3-session threshold, history grouped by session with trend, Settings behind a gear, bottom sheets and in-app confirms, motion system, library conversion, carry-forward, day preview.

**Plan import (2026-12-27)** — import a program from text, rep ranges, per-exercise rest, main-block rule for an exercise listed twice in a day.

**Docs alignment (2026-12-28)** — every doc rewritten to match the code; `backlog.md` created; engine fixed so heavier or harder sets count.

The full decision log is in `CLAUDE.md` → *Decisions made*.

---

## 4. How a change is made now

1. **Pick it from `backlog.md`.** Nothing is built without the owner's explicit "yes". "Needs a decision" items wait for the owner, and every decision comes with a recommendation.
2. **Explain first** in plain language: what will change, why, and whether it touches the data model or requirements (say so out loud if it does).
3. **One logical step at a time.** After each step: exact test steps + what the owner should see, then wait for "yes".
4. **Keep the docs true.** In the same commit as the code, update every doc that describes the changed behaviour (see the table below), remove the item from `backlog.md`, and record any new decision in `CLAUDE.md`.
5. **Commit** after each confirmed step with a clear message.

| If the change touches… | Also update |
|---|---|
| a screen's behaviour | `user-flows.md`, `requirements.md`, `design-spec.md` (layout) |
| a record's fields or a rule about stored data | `data-model.md` (+ say so before building) |
| progression rules | `progression-engine.md` first, including a §7 scenario; add the same scenario to `engine-test-scenarios.js` |
| files, modules, imports, offline cache | `architecture.md`, `sw.js` `SHELL_FILES` + `CACHE_VERSION` in `version.js` |
| a new question or decision | `open-questions.md` / `CLAUDE.md` decision log |

**With the AI team:** `/build-feature <name>` runs these same five rules through four agents (architect → ux-designer → builder → qa), with hand-off files in `features/<feature-name>/`. How it works and when it stops for the owner: `CLAUDE.md` → *AI team workflow*.

---

## 5. How to verify a change

- **Serve the folder** (`python3 -m http.server`) and open it in a browser; no console errors.
- **The owner tests by hand** on the phone, using the exact steps given. Remember the offline cache: a deployed change appears on the **second** reload.
- **Engine changes:** open `engine-test.html` (dev check page, e.g. http://localhost:8000/engine-test.html), reload it **twice** (the offline cache serves the previous engine code on the first reload), tap **Run all scenarios**: every scenario in `progression-engine.md` §7 must show PASS and the summary must read "N / N passed". A new §7 scenario is added to `engine-test-scenarios.js` in the same commit. To see that the page really shows a failure, open `engine-test.html?show-fail`: it adds one deliberate FAIL row, not counted in the summary. The page works on made-up data in memory and never touches the app's data. It checks the judging code (`progression-rules.js`), not the short Dexie loader in `progression.js`; if that loader changes, also check progression results in the app by hand.
- **Plan parser changes:** open `plan-import-test.html` (dev check page).
- **Logging changes:** log a full session in all three modes, close the app mid-workout, reopen: nothing lost; logging a pre-filled weighted set still takes ≤ 2 taps.
- **Offline:** with the device offline and the tab closed, the hosted URL (or the Home Screen app) still loads and runs.

---

## 6. Hard rules (from CLAUDE.md — never break)

- Never read, print or commit `.env` or any secret.
- Warn and get an explicit "yes" before deleting or overwriting any file or data; show what will be lost first.
- If a task seems to need a server/backend/sync, **stop and ask**.
- When unsure what the owner wants, ask; don't guess and build.
- If a change affects the data model or requirements, say so out loud before doing it.
