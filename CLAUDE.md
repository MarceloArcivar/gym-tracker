# CLAUDE.md — Personal Gym Tracker

> **Placement:** this file must live at the **repo root** — Claude Code only auto-loads project instructions from the root. Keep it there. (If you also want a browsable copy in `/docs`, keep the two in sync.)

## Who I am (read this first)

I'm the builder and owner. I understand logic but I do **not** write code — treat me as a smart non-coder. Because of that:

- **Explain every change in plain language BEFORE you make it.** No jargon. Say what you're about to do and why, then wait.
- **One logical step at a time.** One file or one step, then stop and let me confirm.
- **After any change, tell me exactly how to test it** — the precise steps and what I should expect to see.
- If I seem to misunderstand, re-explain in plainer terms before proceeding.

## What this project is

A personal-use, local-first, offline-capable gym tracker for one user (me). It manages a training Program, logs workouts live in the gym (must work offline), and gives explained, rule-based **progression nudges** — with first-class support for calisthenics/skill work, not just weighted lifts. The progression engine is the whole point.

## Source of truth

Everything lives in `/docs`. Read in this order:
1. **`docs/BUILD-SPEC.md`** — what to build, the phased build order, and how to verify each phase. **Start here.**
2. **`docs/progression-engine.md`** — the exact engine ruleset. Build it exactly as written.
3. `docs/requirements.md` — prioritized features + acceptance criteria.
4. `docs/user-flows.md` — step-by-step screen behaviour.
5. `docs/data-model.md` — schema, entities, glossary.
6. `docs/architecture.md` — code shape (ES modules), state, where data lives.
7. `docs/open-questions.md` — all build-affecting questions are **resolved**; check before assuming.

Any old planning files (`Specs.md`, `Milestones.md`, `keyfeatures.md`) are historical only — `BUILD-SPEC.md` + `requirements.md` win on priority.

## How we work

- **Follow the phases in `BUILD-SPEC.md` §4.** Stop at each phase boundary, tell me how to test, wait for my "yes," then continue. Do **not** build everything in one silent pass.
- `git init` before Phase 0; commit at every phase boundary with a clear message.
- Small confirmed steps over big leaps. Simplest thing that works — this is a personal app, not enterprise software.
- If a change affects the data model or requirements, say so out loud first.

## Hard rules (do not break)

- **NEVER** read aloud, print, or commit `.env` or any secret. If code needs a secret, tell me to add it myself.
- **NEVER** commit secrets to git.
- **WARN me and get an explicit "yes" BEFORE deleting or overwriting any file or data.** Show me what will be lost first.
- When unsure what I want, **ask** — do not guess and build.
- If a task seems to need a server/backend/sync, **stop and ask** — it means we're overcomplicating.

## Tech stack (readability over cleverness)

- Plain **HTML + CSS + JavaScript**, **native ES modules** (`import`/`export`). **No framework, no bundler, no build step.** Every cross-file dependency is an explicit import so a broken one is a loud error, not a silent bug.
- **Dexie / IndexedDB** is the only datastore and the one dependency. The phone is the source of truth.
- Every record carries a UUID `id` + `modifiedAt` (keeps future sync *possible*; **don't build sync**).
- **Hosted at a URL** (Cloudflare/Netlify/GitHub Pages), bookmarked — **not installed**, **not run from `file://`**.
- **No server, no backend, no server-side DB.**

## Coding standards

- Default to **no comments**; add one only when the *why* isn't obvious (a workaround, an ordering dependency, a deliberate trade-off).
- One exported `render<Screen>Screen()` per screen module; it owns its `<section>`.
- UI state (open row, selected tab) lives in **module-scoped `let`** in that screen's file — not a shared store.
- **Every write goes straight to Dexie, then re-render by re-reading.** Never hold edits in memory for a later "save all" — that's how mid-workout data loss happens.
- Reuse helpers from `util.js` (`newId()`, `now()`, `todayString()`); don't invent parallels.

## Build / test / run

No build step. Because ES modules and the service worker need `http://`, **serve the folder** (e.g. `python3 -m http.server`) rather than opening `index.html` as a `file://`. There is no test suite — I test by hand using the steps you give me. Ask before adding any command or dependency.

## Current focus

Work the phases in `docs/BUILD-SPEC.md` in order. The **progression engine (Phase 3)** is the priority feature. Don't jump ahead. If something in `docs/open-questions.md` is genuinely blocking, ask me — but note almost everything is already resolved.

## Decisions made (keep updated — must survive between sessions)

- 2026-07-08 — Clean **rewrite** from the new `/docs`, not a migration. Reuse old logic where it already fits.
- 2026-07-08 — Switched to **native ES modules** (no build step) to kill silent load-order bugs — the likely cause of the old "going in circles."
- 2026-07-08 — **Progression engine** is the priority; built exactly per `progression-engine.md`. Streaks are **per workout day**; skipped sets are **ignored (don't count, don't reset)**; swapped-in sets **count** for the new exercise on that day.
- 2026-07-08 — **Level-up** = loud one-time celebration; plateau/regression = quiet, history-view only.
- 2026-07-08 — **Editable past sets** in scope (Phase 4). **CSV export** and **program revision** deferred.
- 2026-07-08 — **Offline** kept but **Phase 5, isolated, droppable**; hosted URL, bookmark-not-install.
- 2026-07-08 — **Friction target adopted:** ≤ 2 taps to log a weighted set; verify in Phase 2.
- 2026-07-08 — Kept as final scope: mid-session swap, body metrics, onboarding + samples, rest timer, stopwatch, exercise merge, ladder presets.
- 2026-12-21 — Improvement round v2 (UX/UI/motion) approved; phases A→H. Bottom-sheet component built in A3 and reused; human dates (H4) moved into Phase E; inline styles migrated gradually.
- 2026-12-21 — **Finishing a workout:** "Finish workout" marks leftover sets skipped (explicit tap only). Sessions with no logged activity for **12 h** (measured from last set write) are treated as finished at read time — nothing written, no schema change. Starting that day afterwards creates a fresh session dated today.
- 2026-12-21 — **Progression threshold → 3 clean sessions** (plateau at 5); regression only fires when the last session also missed target. Update progression-engine.md before code (Phase F).
- 2026-12-21 — Set-row right-hand circle removed; tapping a done row edits it. Settings = gear icon top-right of Today (no 5th tab). Level-up = ~1.2 s takeover (ring draw, from→to slide, 8–12 forest/gold particles, once; reduced-motion = fade).
- 2026-12-21 — An exercise's **mode is locked once it has logged sets** (protects history). Rest timer keeps running across exercise changes. Export/Erase live in Settings. Measurement renames are **labels only** (stored keys unchanged). Existing-library re-tagging (Weighted @ 0 kg calisthenics → ladders) is **not done** — needs a data migration and an explicit yes.
- 2026-12-21 — **Library conversion (C1) approved and built**, user-triggered from Settings → Check my library: full JSON backup download required first, then confirm, then convert. Only *adds* data (mode + rungs on the exercise, targetRung/targetReps on program items and session snapshots, `rung` on sets that lack one); never removes reps/weight, never bumps set `modifiedAt` (would revive stale sessions). Re-running is a no-op. No schema change. Restore-from-backup is not built — the JSON file is the safety net.
- 2026-12-21 — Test-round fixes: logging a set **carries its values forward** to later unlogged sets of the same exercise block (weight+reps / rung+reps / hold rung only). "Or pick another day" opens a **preview sheet** before starting. A session counts toward the weekly goal and "Last workout" only with **≥ 3 logged sets** (or all, if fewer planned) — Today screen only; progression unchanged.
- 2026-12-21 — Errors use an in-app **notice sheet** (no `alert()`; detail in console only). Samples filled out: Body-part Split 5/day, PPL + Skill 5–6/day (muscle-up second on Pull A, handstand first on Push A). Existing loaded programs are not changed.
- 2026-12-27 — **Import a plan from text** built (Program tab + onboarding "Paste my own plan"). Rule-based parser `plan-import.js` (pure; dev check page `plan-import-test.html`), review screen in `plan-import-screen.js` holds a draft in memory and writes nothing until Save (deliberate exception — no workout data involved). Save creates a new active program; the old one is kept inactive; library matches are by case/punctuation-insensitive name, the library's mode wins, existing exercises are never changed. New optional WorkoutItem fields `restSeconds`, `repsMax`, `perSide`, `loadNote`, `note` — no Dexie bump.
- 2026-12-27 — **Rep range:** on target = every set reaches the **top** of the range (engine and session). **Same exercise twice in a day:** engine judges the **main block** (most sets, tie → later); other blocks are like warm-ups and level-up moves only the main block. "+10 kg" volume counts the added kg only (shown "+10 kg"). Next (not built): "Copy my plan as text", "Convert with AI" prompt helper.
