# CLAUDE.md — Personal Gym Tracker

> **Placement:** this file must live at the **repo root** — Claude Code only auto-loads project instructions from the root. Keep it there. (If you also want a browsable copy in `/docs`, keep the two in sync.)

## Who I am (read this first)

I'm the builder and owner. I understand logic but I do **not** write code — treat me as a smart non-coder. Because of that:

- **Explain every change in plain language BEFORE you make it.** No jargon. Say what you're about to do and why, then wait.
- **One logical step at a time.** One file or one step, then stop and let me confirm.
- **After any change, tell me exactly how to test it** — the precise steps and what I should expect to see.
- If I seem to misunderstand, re-explain in plainer terms before proceeding.
- **Every decision you put to me comes with your recommendation and the reason** — what you would do, why, and what changes if I pick it. I then accept it or choose differently. Never hand me bare options.

## What this project is

A personal-use, local-first, offline-capable gym tracker for one user (me). It manages a training Program, logs workouts live in the gym (must work offline), and gives explained, rule-based **progression nudges** — with first-class support for calisthenics/skill work, not just weighted lifts. The progression engine is the whole point.

## Source of truth

The docs in `/docs` describe **what the code does today**. Anything wanted but not built lives only in **`docs/backlog.md`**. If code and docs disagree, that's a bug in one of them: tell me, don't silently pick one.

Read in this order:
1. **`docs/backlog.md`** — what's next: bugs, owner stories (with acceptance criteria and decisions), ready items, ideas. **Start here for any new work.**
2. **`docs/progression-engine.md`** — the exact engine ruleset, with test scenarios (§7). Engine code must match it exactly.
3. `docs/requirements.md` — built features + acceptance criteria.
4. `docs/user-flows.md` — step-by-step screen behaviour.
5. `docs/data-model.md` — schema, entities, glossary.
6. `docs/architecture.md` — file layout, code shape (ES modules), state, where data lives, rules every change must follow.
7. `docs/design-spec.md` + `mockups.html` — the design system and per-screen layout; the mockup is the original visual reference.
8. `docs/BUILD-SPEC.md` — how the app was built (all phases done) and how a change is now made and verified.
9. `docs/open-questions.md` — resolved and still-open questions; check before assuming.

`docs/architecture-explainer.html` is a plain-language explainer for me, not a spec.

## How we work

- **New work comes from `docs/backlog.md`.** Nothing is built without my explicit "yes". Items marked "Needs a decision" are blocked until I decide.
- **One logical step at a time:** explain, wait, make the change, tell me how to test, wait for my "yes". Do **not** build everything in one silent pass.
- **Docs move with the code.** When something is built or changed, update the docs that describe it **in the same commit**, and remove the item from the backlog. Record new decisions in the log below.
- **Commit after each confirmed step**, with a clear message, so every step has its own fallback. (Inside `/build-feature` the two-gate flow applies instead: see *AI team workflow*.)
- Small confirmed steps over big leaps. Simplest thing that works — this is a personal app, not enterprise software.
- If a change affects the data model or requirements, say so out loud first.

## AI team workflow

Features and bug fixes can be built with **`/build-feature <name>`** (script: `.claude/commands/build-feature.md`). The main session is the **lead**: it is the only one that talks to me, runs the agents, checks their work, and commits; it never pushes without my yes. Agents in `.claude/agents/` start with no memory and hand work over through files in `features/<feature-name>/`:

| Agent | Writes | Can't |
|---|---|---|
| `architect` | `plan.md` (data-model line, app-file count, mid-build check, screen changes, numbered steps by quoted text, test data needed) | edit any other file; write final on-screen wording |
| `ux-designer` | `ux-review.md` (required vs optional changes, exact wording) | edit any other file |
| `builder` | app code + docs, **one plan step per run**, only files the plan lists | change the plan, use the terminal, commit or push |
| `qa` | `qa-report-round<n>.md`, one per round, never overwritten (the record for retros) | edit any other file |

**Two gates, because I'm often busy with something else** (decided 2026-12-28):
- **Gate 1, the start packet:** story (draft criteria if missing), plan, UX review and every question with a recommendation, in one message. I answer once.
- **Between the gates the team works without waiting for me.** The lead checks the files and diff after every agent, commits each plan step on its own (so every step keeps its own fallback), runs QA and up to 2 fix rounds. Small questions with a safe, reversible default get the lead's recommendation and are logged in `features/<feature-name>/decisions.md`.
- **Gate 2, the review packet:** what was built, QA per criterion, every logged decision with how to reverse it, one test checklist (starting with how to create test data on the local copy), and the push question.
- **Hard stops between the gates:** a data change or deletion Gate 1 didn't approve, a real change to the plan, an agent touching a file it shouldn't, the same criterion failing twice or still failing after round 3, an unclear requirement with no safe default, anything with secrets. A plan can also mark one **mid-build check** for a risky step (engine, data migration).
- **Light path:** no UX review when nothing I see on screen changes.

QA reads code only; a feature is done when **I** have tested it. The "one step at a time, wait for my yes" and "commit after each confirmed step" rules above still apply to everything done **outside** `/build-feature`.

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
- Reuse helpers from `util.js` (`newId()`, `now()`, `todayString()`, `targetText()`, `compareSets()`, `buildChunks()`, `mainItemIndex()`, …) and the shared UI in `ui.js` (`openSheet`, `confirmSheet`, `noticeSheet`, `icon`); don't invent parallels.
- **No `alert()` / `confirm()`.** Errors use `noticeSheet` (detail goes to the console only); confirmations use `confirmSheet`.
- **Main tabs never import each other.** `router.js` owns moving between tabs and full-screen views (onboarding, session, settings, quick timer, past workouts). A sub-view is nested in its parent: the day editor (`workouts.js`) in Program, and Exercise History in Exercises. Progress opens Exercise History and Past workouts through `router.js` (`openExerciseHistory` in `exercises.js` + `showScreen('exercises')`; `openPastWorkouts('progress')`), never by importing another tab.
- **Never delete a Set row from a session.** A session's sets are matched to its plan by **counting** them in order (`buildChunks`), so a missing row shifts every later set into the wrong exercise. To "remove" a set, blank it and mark it skipped. (The shared edit page's "Clear set", in Exercise History and Past workouts, does exactly this.) **One exception:** `deleteEmptySession` in `db.js` removes a whole session with all its set rows, only when none of its sets is logged; nothing can shift because the whole session goes.
- **Deliberate exception to "write straight to Dexie":** the plan-import review (`plan-import-screen.js`) holds a draft in memory and writes nothing until Save. No workout data is involved, so a lost draft costs only a re-paste.
- **Security rule (Content-Security-Policy in `index.html`):** scripts load only from this site and never inline — no `<script>` blocks, no `onclick=""`, no CDNs. New scripts go in their own `.js` file.
- **Offline cache:** every new file the app loads must be added to `SHELL_FILES` in `sw.js`, and `CACHE_NAME` bumped, or the app breaks when opened offline. The cache is served first and refreshed in the background, so a change shows on the **second** reload.

## Build / test / run

No build step. Because ES modules and the service worker need `http://`, **serve the folder** (e.g. `python3 -m http.server`) rather than opening `index.html` as a `file://`. There is no test suite — I test by hand using the steps you give me. There are two dev check pages, not linked from the app and not in `SHELL_FILES`: `plan-import-test.html` (runs the plan parser against sample text in the browser) and `engine-test.html` (runs every `progression-engine.md` §7 scenario through the engine's judging code, `progression-rules.js`, on made-up data in memory; never touches the app's data). Engine changes are checked by opening `engine-test.html`, reloading it **twice** (the offline cache serves the old engine code on the first reload), tapping **Run all scenarios**: every scenario must PASS ("N / N passed"). A new §7 scenario is added to `engine-test-scenarios.js` in the same commit. `engine-test.html?show-fail` adds one deliberate FAIL row (not counted) to prove the page can show a failure. Ask before adding any command or dependency.

Hosting: **GitHub Pages**, served from the GitHub repo `gym-tracker` (the `origin` remote). Pushing to `main` on GitHub publishes the change: **pushing is going live**, so never push without my explicit yes.

## Current focus

All build phases (0–5) and the improvement round (A–H) are **done**. Plan import is built. On 2026-12-28 every doc was brought in line with the code, ready for an AI agent team.

Owner stories 1–4 are all built (2026-12-28): muscle groups, calisthenics counts as progress, workout history (Past workouts) and the Progress dashboard.

**Next:** the backlog's Ready items; the owner picks.

## Decisions made (keep updated — must survive between sessions)

- 2026-07-08 — Clean **rewrite** from the new `/docs`, not a migration. Reuse old logic where it already fits.
- 2026-07-08 — Switched to **native ES modules** (no build step) to kill silent load-order bugs — the likely cause of the old "going in circles."
- 2026-07-08 — **Progression engine** is the priority; built exactly per `progression-engine.md`. Streaks are **per workout day**; skipped sets are **ignored (don't count, don't reset)**; swapped-in sets **count** for the new exercise on that day.
- 2026-07-08 — **Level-up** = loud one-time celebration; plateau/regression = quiet, history-view only.
- 2026-07-08 — **Editable past sets** in scope (Phase 4). **CSV export** and **program revision** deferred. *(CSV export was later built, 2026-08-06; it now lives in Settings. Program revision is still deferred.)*
- 2026-07-08 — **Offline** kept but **Phase 5, isolated, droppable**; hosted URL, bookmark-not-install.
- 2026-07-08 — **Friction target adopted:** ≤ 2 taps to log a weighted set; verify in Phase 2.
- 2026-07-08 — Kept as final scope: mid-session swap, body metrics, onboarding + samples, rest timer, stopwatch, exercise merge, ladder presets. *(All built except exercise merge — now a low-priority backlog item.)*
- 2026-12-21 — Improvement round v2 (UX/UI/motion) approved; phases A→H. Bottom-sheet component built in A3 and reused; human dates (H4) moved into Phase E; inline styles migrated gradually.
- 2026-12-21 — **Finishing a workout:** "Finish workout" marks leftover sets skipped (explicit tap only). Sessions with no logged activity for **12 h** (measured from last set write) are treated as finished at read time — nothing written, no schema change. Starting that day afterwards creates a fresh session dated today.
- 2026-12-21 — **Progression threshold → 3 clean sessions** (plateau at 5); regression only fires when the last session also missed target. Update progression-engine.md before code (Phase F).
- 2026-12-21 — Set-row right-hand circle removed; tapping a done row edits it. Settings = gear icon top-right of Today (no 5th tab). Level-up = ~1.2 s takeover (ring draw, from→to slide, 8–12 forest/gold particles, once; reduced-motion = fade).
- 2026-12-21 — An exercise's **mode is locked once it has logged sets** (protects history). Rest timer keeps running across exercise changes. Export/Erase live in Settings. Measurement renames are **labels only** (stored keys unchanged). Existing-library re-tagging (Weighted @ 0 kg calisthenics → ladders) is **not done** — needs a data migration and an explicit yes. *(Superseded: approved and built as the library conversion, next entry.)*
- 2026-12-21 — **Library conversion (C1) approved and built**, user-triggered from Settings → Check my library: full JSON backup download required first, then confirm, then convert. Only *adds* data (mode + rungs on the exercise, targetRung/targetReps on program items and session snapshots, `rung` on sets that lack one); never removes reps/weight, never bumps set `modifiedAt` (would revive stale sessions). Re-running is a no-op. No schema change. Restore-from-backup is not built — the JSON file is the safety net.
- 2026-12-21 — Test-round fixes: logging a set **carries its values forward** to later unlogged sets of the same exercise block (weight+reps / rung+reps / hold rung only). "Or pick another day" opens a **preview sheet** before starting. A session counts toward the weekly goal and "Last workout" only with **≥ 3 logged sets** (or all, if fewer planned) — Today screen only; progression unchanged.
- 2026-12-21 — Errors use an in-app **notice sheet** (no `alert()`; detail in console only). Samples filled out: Body-part Split 5/day, PPL + Skill 5–6/day (muscle-up second on Pull A, handstand first on Push A). Existing loaded programs are not changed.
- 2026-12-27 — **Import a plan from text** built (Program tab + onboarding "Paste my own plan"). Rule-based parser `plan-import.js` (pure; dev check page `plan-import-test.html`), review screen in `plan-import-screen.js` holds a draft in memory and writes nothing until Save (deliberate exception — no workout data involved). Save creates a new active program; the old one is kept inactive; library matches are by case/punctuation-insensitive name, the library's mode wins, existing exercises are never changed. New optional WorkoutItem fields `restSeconds`, `repsMax`, `perSide`, `loadNote`, `note` — no Dexie bump.
- 2026-12-27 — **Rep range:** on target = every set reaches the **top** of the range (engine and session). **Same exercise twice in a day:** engine judges the **main block** (most sets, tie → later); other blocks are like warm-ups and level-up moves only the main block. "+10 kg" volume counts the added kg only (shown "+10 kg"). Next (not built): "Copy my plan as text", "Convert with AI" prompt helper.
- 2026-12-28 — **Docs = what the code does; `docs/backlog.md` = everything not built.** Created the backlog. Every decision put to the owner comes with a recommendation and the reason. Commit after each confirmed step. `.env` / `.env.*` added to `.gitignore`. `design-spec.md` moved into `/docs`.
- 2026-12-28 — **Engine: heavier or harder counts.** Every set is checked: at or above the planned weight or rung **and** the target reps or seconds. One set below the level = a miss. A session entirely below the level (from before a level-up) closes the comparison window. The engine now agrees with the session screen. Test scenarios 14–17 added.
- 2026-12-28 — **Exercise merge** = joining duplicate library exercises (not supersets). Kept as low priority; blocked when the two modes differ. **Supersets** are a separate backlog idea.
- 2026-12-28 — **Samples vs. import matching stays as is:** samples reuse a library exercise only on name **and** mode; import matches on name only. Samples can only load from the welcome screen (zero programs), so duplicates can't happen in practice — don't "fix" it.
- 2026-12-28 — **Owner stories 1–4 added** (Progress dashboard, Calisthenics counts as progress, Workout history, Muscle groups for imports). Their eight decisions are recorded in `docs/backlog.md`. Highlights: Progress becomes a **fifth tab**; an exercise shows as Stalled if any day is stalled; "Delete set" becomes **"Clear set"** (blank + skipped, the row stays).
- 2026-12-28 — **AI dev team set up:** four subagents (architect, ux-designer, builder, qa) and the `/build-feature` lead command; see *AI team workflow* above. Eleven safeguards accepted: Write-only (no Edit) for the non-builder agents plus a lead file check after every run; Questions / blockers in every report; builder does one step per run with my test and a commit in between; QA is a code read plus manual steps for me; builder owns docs + backlog; the 3-file count is app code only; a required data-model line in every plan; builder has no terminal; ux-designer reads design-spec + mockups; agents read only the docs the plan lists; story.md copies the backlog. QA keeps one report per round (`qa-report-round<n>.md`) so the first failures survive for retros.
- 2026-12-28 — **Clear set built** (replaces Delete set in Exercise History): blanks weight/reps/rung/duration/quality to `null` and the note to `''`, sets `done` false and `skipped` true, and keeps the row in place. `modifiedAt` is **not** bumped so old sessions don't revive. A cleared set shows neither "Mark not skipped" nor "Clear set", only Save changes, with a note saying how to log it again. `deleteSet` removed; "Erase all my data" is kept and is now the only thing that removes set rows. `mockups.html` left as is.
- 2026-12-28 — **Two-gate team flow** (after the clear-set retro, `features/clear-set/retro.md`): `/build-feature` asks me only at a start packet and a review packet; between them the lead commits each step without waiting and logs small safe-default decisions in `decisions.md`. Light path skips the UX review when nothing on screen changes. Agents sharpened: architect cites text not line numbers, leaves wording to the ux-designer, lists test data and an optional mid-build check; builder lists anything beyond the plan; QA gets the full diff (`changes.diff`, git-ignored) and starts with test data. No new agents; an engine test page goes in the backlog instead.
- 2026-12-28 — **Muscle groups built** (Story 4; one feature despite 8 app files, each step ≤ 3). One primary muscle per exercise; `[]` = untagged (`isUntagged` in `util.js`). Import suggests a muscle for **new** exercises from a rule-based word list (`suggestMuscle` in `plan-import.js`, first match wins; dip → Chest, muscle-up → Back, deadlift/RDL → Legs, shrug → Shoulders, planche push-up → Shoulders; bare press/pullover/raise/extension → "Pick muscle"). "One tap" = one chip tap in the import row's sheet; "Pick muscle" never blocks Save. Import never tags an existing library exercise. Edit exercise and New exercise start on "Pick muscle" when untagged; an untagged weighted row shows just "Weighted". A Today card and a Check my library line open a shared tagging sheet (`muscle-tagging.js`); tagging writes only the exercise, never sessions or sets. No schema change; `CACHE_NAME` → `gym-tracker-v5`.
- 2026-12-28 — **Calisthenics counts as progress built** (Story 2). Summary shows kg total volume, bodyweight reps and seconds held as separate figures, each only when above 0, read by each set's mode; ▲/▼ only on kg. 0 kg weighted sets count as bodyweight reps (and compare by reps); added-weight sets count only in kg (added kg × reps). "Better than last time" = kg × reps for weighted; ladders/holds = hardest rung first, then total reps or seconds (`compareSessions` in `util.js`). My rule "a higher level is always better" is kept even where the engine may disagree (regression is history-only, so they never clash on screen). **Engine untouched**: `compareSessions` mirrors `sessionPerformance` in `progression.js` — keep the two in step. Level-up = a PR on a harder rung than ever; one gold "Level-up" pill replaces "PR" (summary and Exercise History). "+10 kg" (read from each session's `targetsSnapshot`, `isAddedLoad`) on summary PR rows, all of Exercise History (edit page label "Added weight (kg)") and the "Last time" line; live stepper, Correct set sheet and CSV stay plain. Engine test page not built first — now "before the next engine change". No schema change, no `sw.js` change.
- 2026-12-28 — **Workout history built** (Story 3; one feature despite 9 app files, each step ≤ 3). **Past workouts** is a full-screen view owned by `router.js` (`openPastWorkouts(backTo)`, like Settings), opened from an always-shown row on Today after Last workout (also on the no-program / no-days screens); Story 1's Progress tab gets the same link (moved into Story 1's criteria) and will add a "Progress" back label. Lists every session from every program, newest first; "In progress" shown (never with "doesn't count" while open). An auto-closed workout with ≥ 3 logged sets **still counts** (counting rule unchanged, now shared as `countsAsWorkout` in `progress.js`); only "Doesn't count · under 3 sets" says it doesn't. PR highlight = **best at the time** (`findPrs` in `util.js`, mirrors Exercise History's PR tag, keep in step), split into gold "N PRs" and "Level-up" pills. "Not logged" rows hide their pre-filled values. The edit page moved as is into a shared `set-editor.js` (Exercise History + Past workouts), with error notices on Save changes and Mark skipped. **Resume bug fixed:** editing a past set calls `updateSet(..., { touch: false })`, so it no longer bumps `modifiedAt` or makes an old workout resumable. **Delete a workout** only when 0 sets are logged (`deleteEmptySession`, guarded in `db.js`, confirm first): the second thing after Erase all that removes set rows. No schema change; `CACHE_NAME` → `gym-tracker-v7`.
- 2026-12-28 — **Progress dashboard built** (Story 1; one feature despite 9 app files, 6 steps of ≤ 3). Gate 1 answers: Progress is the **second of five tabs** (Today · Progress · Program · Exercises · Body). "This week" = Monday → today; "Last 4 weeks" = this week plus the 3 full Monday-to-Sunday weeks before it (not a rolling 28 days); goal = weekly goal × 1 or × 4. The figure counts **days trained, not sessions**, with exactly the week strip's rule (`countTrainedDays` on `loggedSessions` in `progress.js`), so "This week" always equals Today's pill. **Sets logged and the muscle bars count every logged set** in the period (short and open workouts too). PRs and level-ups are separate counts, bests at the time (`findPrs`). **Listed:** every exercise in the active program plus anything logged in the period; **judged** on the active program's days that plan it plus any still-existing day it was logged on in the last 4 weeks (same days for both periods). **Grouping:** Stalled if any judged day is plateau/regression, else Progressing if any is Ready or it has a PR/level-up in the period, else Holding; rows use Exercise History's state words ("N of 3 clean sessions", never "Building"). **Group order Progressing → Stalled → Holding** (so a long Holding list never hides Stalled). **Progress may list Stalled exercises, quietly (no clay, no motion, no count, no badge); still never during logging** — an extension of the 2026-07-08 plateau/regression decision. Muscle bars: all 7 muscles even at 0, highest first, Untagged last only when above 0. Empty state only when nothing was ever logged. **Period memory:** resets to This week on a tab tap, kept when coming back from an exercise's history or Past workouts. Tapping an exercise opens its history inside the Exercises tab (back "Progress"); Past workouts from Progress also has back "Progress". **Exercises-tab tap:** tapping the Exercises tab while a Progress-opened history shows goes back to the library list (a history opened from the library stays open), and opening a history from Progress starts on its history list. Engine states computed on each opening, reused while switching periods, no loading step. **Engine untouched** (`getProgressionState` only called). Today's "sessions" pill wording left as is (backlog Housekeeping). No schema change; `CACHE_NAME` → `gym-tracker-v8`.
- 2026-12-29 — **Engine test page built** (backlog item; light path, no UX review). Option B: the engine's judging code moved **verbatim** into a new pure file `progression-rules.js` (`judgeProgression`, `READY_STREAK`, `PLATEAU_SESSIONS`; no database, no DOM); `getProgressionState` in `progression.js` is now a short loader that reads Dexie and calls `judgeProgression`, with the same return shape and identical results; `applyProgression` unchanged. Dev page `engine-test.html` + `engine-test.js` + `engine-test-scenarios.js` runs all 17 §7 scenarios with one tap and shows PASS/FAIL per scenario and "17 / 17 passed"; it never imports `db.js`, Dexie or `progression.js` and works on in-memory data only, so it can't touch real data. `?show-fail` adds one deliberate FAIL row, not counted. Dev files are **not** in `SHELL_FILES`; `progression-rules.js` is, and `CACHE_NAME` → `gym-tracker-v9`. `compareSessions` in `util.js` now mirrors `sessionPerformance` in `progression-rules.js`. Gate 1 answers (all recommendations accepted): option B over a separate test database; a new file rather than a function inside `progression.js`; the `?show-fail` row; only the 17 §7 scenarios (§8 details get a §7 scenario first if wanted); the page loads its own `.js` files (no inline script; `plan-import-test.html` left as is); "real engine" = the same judging code fed made-up data, the loader covered by the in-app mid-build check; `progression-engine.md` §5 corrected: swapped-out rows are re-targeted, not skipped (no behaviour change). My mid-build check after the engine move passed. Engine changes are now verified on `engine-test.html` (reload twice). No schema change.
- 2026-12-29 — **Switch back to an older program built** (backlog Ready item; full path, 1 app file `programs.js`). The Program tab shows **Other programs** (only when an inactive program exists) between the import button and the Revise program card: non-tappable rows "{name}" / "Started {date} · N days", newest start date first (ties: most recently changed), each with **Make active** → `confirmSheet` "Switch to {new}?" → `setActiveProgram` → re-render. Same names → "Your current program". Switching is **never blocked**; when the program being left has an open workout, the sheet says so (Today offers Resume only for the active program's days, so it comes back after switching back, until the 12 h auto-close). Only `isActive` + `modifiedAt` change; the streak and Progress goal are recalculated with the new program's goal (accepted). Not on the "No program yet" screen. No rename/delete of programs. No schema change, no `sw.js` change. `data-model.md` glossary corrected to "at most one" active program.
