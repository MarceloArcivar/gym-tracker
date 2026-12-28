# Plan — progress-dashboard

Data model change: no. No new table or field, no Dexie version bump, no migration, nothing written or deleted. Every figure on the new screen (days trained, sets, PRs, groups, muscle bars) is worked out on reading from data that already exists. The screen writes nothing. The progression engine (`progression.js`, `docs/progression-engine.md`) is not edited, only called.
App code files touched: 9: `progress-screen.js` (new), `router.js`, `index.html`, `ui.js`, `progress.js`, `style.css`, `past-workouts.js`, `exercises.js`, `exercise-history.js`. That's more than 3. **Recommendation: keep it one feature** (as with muscle groups and workout history), built in 6 steps of at most 3 app files each, each committed on its own. Splitting it into stories would leave a Progress tab that you can't tap through to anything, with no gain.
Other files touched: `sw.js` (add `./progress-screen.js` to `SHELL_FILES`, `CACHE_NAME` → `gym-tracker-v8`, in Step 1), `docs/backlog.md`, `docs/requirements.md`, `docs/user-flows.md`, `docs/architecture.md`, `docs/design-spec.md`, `docs/data-model.md` (one line), `CLAUDE.md` (Current focus, one coding-standards line, decisions log).
Mid-build check: none. The engine is only read (no change to `progression.js`), there's no data change, and each step can be tested on its own. The riskiest logic is the grouping in Step 4. Its test uses the same test data as everything else, so it can safely wait for Gate 2.
Screen changes: yes. A fifth tab (Progress) with its icon, the Progress screen itself, the Past workouts back button reading "Progress" when opened from there, and Exercise History's back button reading "Progress" when opened from there.

## What and why (plain language, 3–6 lines)
A new **Progress** tab sums up your training in one screen. It opens on "This week" and can switch to "Last 4 weeks". At the top: how many days you trained against your weekly goal, how many sets you logged, and how many PRs and level-ups you hit. Below that: your exercises in three groups (Progressing, Holding, Stalled), using the same engine states as Exercise History. Then a simple bar list of sets per muscle group, with an "Untagged" bar so no work goes missing. Tapping an exercise opens its history. A link opens Past workouts, and both of their back buttons return to Progress. With nothing logged yet, the screen explains what will appear.

## Answers to the lead's points (checked in the code)
- **Periods.** "This week" = Monday → today, the same Monday rule as `mondayOf` in `progress.js`. "Last 4 weeks" = **this week plus the 3 full Monday-to-Sunday weeks before it**, up to today. It is not a rolling 28 days. That way "This week" is always the last piece of "Last 4 weeks", and both use the same week edges as the week strip and the streak. A session belongs to a period by its `date` (YYYY-MM-DD). The goal for 4 weeks is the weekly goal × 4 (Questions 2).
- **"Sessions done" = days trained, as on Today.** On Today, `getWeekProgress` counts **distinct dates** that have a counting session ("Two sessions on one day count once", requirements → Weekly streak). The pill says "N / goal sessions". To keep Today and Progress agreeing, Progress uses the same set of sessions (`loggedSessions` → `countsAsWorkout`) and counts distinct dates in the period, through a new export in `progress.js`. So "This week" on Progress always equals the "N / goal" pill on Today. The goal is the active program's `sessionsPerWeekGoal || 3`, the same expression `home.js` uses (Questions 3).
- **Total sets and the muscle bars** count **every logged (`done`) set** in the period, from every session, including sessions under 3 sets and a session still in progress. Skipped, cleared and unlogged sets don't count. The criterion says the numbers must never quietly hide work. Total sets always equals the sum of the muscle bars (Questions 4).
- **PRs in the period** reuse `findPrs` (`util.js`): bests **at the time**, fed **all** sessions and all done sets (it needs the full history for the running best). Only the entries from sessions dated in the period are counted. PRs and level-ups are counted separately, exactly like Past workouts' `prCount` / `levelUpCount` (a level-up counts only as a level-up). One entry = one exercise in one session (Questions 5).
- **Which exercises are listed, and on which days the engine judges them** (Questions 6):
  - Listed: every exercise **planned on a day of the active program**, plus every exercise **with a logged set in the selected period** (swapped-in exercises and exercises from an old program included). Exercises missing from the library are skipped.
  - Days judged per exercise: each active-program day that plans it, plus each still-existing day where it was logged in the last 4 weeks (the same for both periods, so switching periods never changes an engine state). Days from old programs that weren't trained recently are not judged, so an old plateau doesn't haunt the screen. Exercise History still shows every day.
  - Grouping, exactly per the owner's decisions: **Stalled** if any judged day is `plateau` or `regression`. Otherwise **Progressing** if any judged day is `ready`, or the exercise has a `findPrs` entry (PR or level-up) in the selected period. Otherwise **Holding**. An exercise that's planned but never logged gets `holding` from the engine, so it lands in Holding.
- **Calling the engine without changing it.** `getProgressionState(exerciseId, workoutId)` once per (exercise, judged day) pair, all started together with `Promise.all`. It reads Dexie itself, the same way Exercise History does for each of its days. The engine states don't depend on the period, so they're computed **once each time the screen is opened** (tab tap, or coming back from an exercise's history or Past workouts) and kept in a module-scoped `let` while you switch periods. The PR part of the grouping is worked out again for each period. Performance: a program of about 25 exercises on 1–2 days each makes about 40 engine calls, each a few small reads. That should be fine, but it can't be measured on the local copy (it's tiny). See Risks and Questions 11.
- **Sets per muscle group.** For each logged set in the period, take **the set's own exercise** (`set.exerciseId`, so a swapped-in set counts under the exercise actually done), then its primary muscle `muscles[0]`. If `isUntagged(exercise)` is true, or the exercise is missing, it counts as "Untagged". The rows are the 7 `MUSCLES`, plus "Untagged" when above 0 (Questions 7 covers zero rows and the order). Each bar's length is its count relative to the largest count.
- **Empty state.** When the database has **no logged set at all**, the screen shows only an explanation of what will appear after the first workout (wording from the ux-review) and the Past workouts link. No figures, no groups, no bars. When there's history but the selected period is empty (e.g. on a Monday), the figures show 0 and the bar section shows a short line instead of empty bars. The groups still show, because engine states are lifelong (Questions 10).
- **Navigation.**
  - Tab position and icon: Progress goes **second**: Today · Progress · Program · Exercises · Body (Questions 1). `router.js` `initTabs` draws each tab with `icon(tab)`, so `ui.js` needs a `progress` entry in `PATHS` (a simple rising-line or bars icon in the same 1.8-stroke style). Five `flex: 1` tabs fit at 375 px; "Exercises" is the longest label, as today.
  - Progress → Past workouts: `openPastWorkouts('progress')`. `renderPastWorkoutsScreen` gets a second parameter `backLabel` (default "Today"), and the router passes `TAB_LABELS[backTo]`. Back returns with `showScreen(backTo, { keepPeriod: true })`.
  - Progress → an exercise's history: Exercise History is a sub-view nested in the Exercises tab and renders into `screen-exercises`. Main tabs never import each other, so the **router** does it. `progress-screen.js` gets an `onOpenExercise(id)` callback. The router calls a new `openExerciseHistory(exerciseId, { backLabel, onBack })` exported by `exercises.js`, which only sets that tab's state, then calls `showScreen('exercises')`. The Exercises tab shows as active (you are in the library), Exercise History's back button reads "Progress", and back returns to Progress with the period kept. `renderExerciseHistoryScreen` gets a fourth parameter `backLabel` (default "Exercises") in place of its hard-coded "Exercises" (Questions 9).
  - Period memory: the period lives in a module `let`. It resets to "This week" every time the Progress tab is opened from the tab bar (criterion 1), and is kept when you come back from an exercise's history or from Past workouts (Questions 8).
- **Code vs docs:** no disagreement found. `architecture.md` already says "Story 1's Progress tab is meant to open it the same way". `design-spec.md` §4 says "Bottom tab bar — 4 tabs" and is updated in the final step.

## Files to change
- `progress-screen.js` (new): `renderProgressScreen(args)` owns `<section id="screen-progress">`. It has the period toggle, summary figures, exercise groups, muscle bars, empty state and Past workouts link. Module `let`s: `period`, `cachedStates`, `lastArgs`.
- `router.js`: `'progress'` in `TABS` (second), `TAB_LABELS.progress`, `RENDERERS.progress` passing `keepPeriod`, `onPastWorkouts`, `onOpenExercise`. `openPastWorkouts` passes a back label and `keepPeriod`. It imports `openExerciseHistory` from `exercises.js`.
- `index.html`: a new hidden `screen-progress` section and a fifth tab button.
- `ui.js`: a `progress` icon in `PATHS`.
- `progress.js`: two new exports: `periodStart(weeks)` (the Monday that starts a 1- or 4-week period) and `countTrainedDays(fromDate)` (distinct dates of counting sessions from that date to today, built on `loggedSessions`, so it can't disagree with the week strip).
- `style.css`: rules for the muscle bar list (row, track, fill). Everything else reuses existing classes (`chips` / `chip on` like Body's `range-chips`, `stat-grid` / `stat` from the summary, `card list-card`, `lrow tap`, `section-label`, `pill`, `empty-state`).
- `past-workouts.js`: `renderPastWorkoutsScreen(onBack, backLabel = 'Today')`. The list's back button shows the label.
- `exercises.js`: new export `openExerciseHistory(exerciseId, { backLabel, onBack })` and a module `let historyReturn`. The history branch of `renderExercisesScreen` uses it.
- `exercise-history.js`: `renderExerciseHistoryScreen(exerciseId, onBack, onEdit, backLabel = 'Exercises')`. The back button shows it, and every internal re-call passes it on.

## Steps

### Step 1 — An empty Progress tab with the period switch
- Files: `progress-screen.js` (new), `router.js`, `index.html` (+ `sw.js`)
- What to do:
  - `index.html`: add `<section id="screen-progress" class="screen" data-screen="progress" hidden></section>` right after the `screen-today` section, and `<button type="button" class="tab" data-tab="progress">Progress</button>` right after the `data-tab="today"` button (per Questions 1).
  - `router.js`: `import { renderProgressScreen } from './progress-screen.js';`. In `TABS`, put `'progress'` right after `'today'`. Add `progress: 'Progress'` to `TAB_LABELS`. Add `progress: (opts) => renderProgressScreen({ keepPeriod: !!opts.keepPeriod })` to `RENDERERS`. Add "progress" to the header comment's list if it lists tabs.
  - `progress-screen.js`: a short header comment (Progress tab: reads only, writes nothing; engine states via `getProgressionState`, never stored). `const section = () => document.getElementById('screen-progress');`. Module `let period = 'week'; // 'week' | '4weeks'` and `let lastArgs = {}`. `export async function renderProgressScreen(args = {})`: store `args` in `lastArgs`; if `!args.keepPeriod`, set `period = 'week'`; then render. For now the render shows the `h-title` "Progress", a two-chip toggle (`<div class="chips range-chips" role="group">`, chips with `data-period`, the selected one `on`), and a placeholder line. Tapping a chip sets `period` and re-renders. Wording (title, chip labels) from the ux-review. Placeholders: "This week" / "Last 4 weeks".
  - `sw.js`: add `'./progress-screen.js'` to `SHELL_FILES` and set `CACHE_NAME` → `'gym-tracker-v8'`.
- How the owner tests it (test data part A only):
  1. Reload twice. The tab bar has five tabs: Today, Progress, Program, Exercises, Body. Progress has no icon yet (it comes in Step 2).
  2. Tap **Progress**. You see the title and the two-choice switch with "This week" selected.
  3. Tap **Last 4 weeks**. It becomes the selected one. Tap **Today**, then **Progress** again: back on "This week".
  4. Every other tab works as before. Today → gear → Settings → back. Today → Past workouts → back.

### Step 2 — Summary figures, empty state, tab icon
- Files: `progress.js`, `progress-screen.js`, `ui.js`
- What to do:
  - `progress.js`:
    - `export function periodStart(weeks)` returns `dateString(addDays(mondayOf(parseDate(todayString())), -7 * (weeks - 1)))`.
    - `export async function countTrainedDays(fromDate)` builds `new Set` of `session.date` from `loggedSessions()`, keeps dates `>= fromDate` and `<= todayString()`, and returns the size. Comment: the same rule as the week strip (`getWeekProgress`), so Today and Progress never disagree. Don't refactor `getWeekProgress`.
  - `ui.js`: add a `progress` entry to `PATHS` (line icon, 24×24 viewBox, same stroke style as the others, e.g. a baseline with a rising zig-zag line).
  - `progress-screen.js`:
    - A `loadData()` like the one in `past-workouts.js`: `db.sessions`, `db.sets`, `db.exercises` with `toArray()` once each, plus `getActiveProgram()` from `db.js` for the goal (`program?.sessionsPerWeekGoal || 3`). Build `exerciseById`, `sessionById`, `allDone = sets.filter((s) => s.done)`.
    - Period: `weeks = period === 'week' ? 1 : 4`, `from = periodStart(weeks)`, `to = todayString()`. `inPeriod(session) = session && session.date >= from && session.date <= to`. `periodDone = allDone.filter((s) => inPeriod(sessionById[s.sessionId]))`.
    - Figures: days trained = `await countTrainedDays(from)` against `goal * weeks`; total sets = `periodDone.length`; PRs: `prs = findPrs(exerciseById, sessions, allDone)`, then for every session in the period count its entries into `prCount` (not `levelUp`) and `levelUpCount` (`levelUp`).
    - Layout: the existing `stat-grid` / `stat` / `stat-num` / `stat-label` tiles from the session summary (no count-up animation). Labels, the goal display ("2 / 3") and how a 0 PR / 0 level-up shows come from the ux-review.
    - Empty state: if `allDone.length === 0`, render only the title and an `empty-state` block saying what will appear after the first workout (wording from the ux-review; whether the period switch shows here is for the ux-review too), then stop.
- How the owner tests it:
  1. Reload twice. The Progress tab now has an icon. With test data part A only (a program, no workout yet): Progress shows the empty-state message, no zeros and no chart.
  2. Create test data part B. Progress → **This week**: days trained **1** against **3**; sets **16**; PRs **1**, level-ups **0**. Today's week pill reads the same "1 / 3".
  3. **Last 4 weeks**: days **2** against **12**; sets **30**; PRs **2**.
  4. Today: the week strip and Last workout are unchanged from before this step.

### Step 3 — Sets per muscle group
- Files: `progress-screen.js`, `style.css`
- What to do:
  - `progress-screen.js`: count `periodDone` by muscle. `ex = exerciseById[set.exerciseId]`; key = `ex && !isUntagged(ex) ? ex.muscles[0] : 'Untagged'`. Rows: the 7 `MUSCLES` (including zeros, per Questions 7) plus "Untagged" only when above 0, in the order from Questions 7 (proposed: highest count first, zeros after in `MUSCLES` order, Untagged always last). Each row: muscle name, count, and a bar whose fill width is `count / max * 100%`, set as an inline `style="width:…%"` (allowed by the CSP, `style-src 'unsafe-inline'`; it's a computed value, not a style that belongs in `style.css`). If `periodDone` is empty, show a short line instead of the bars (wording from the ux-review). A section label above (wording from the ux-review).
  - `style.css`: new rules for the bar list only, using existing tokens (e.g. `.mbar-row`, `.mbar-track`, `.mbar-fill`; forest fill, `--surface-sub` track, Untagged in a neutral tone; no gold or clay). Exact look from the ux-review.
- How the owner tests it:
  1. Progress → **This week**: Chest 6, Legs 6, Untagged 4; Back, Shoulders, Arms, Core, Full body at 0. The numbers add up to the 16 sets above.
  2. **Last 4 weeks**: Chest 9, Legs 9, Back 6, Untagged 4, Core 2, the rest 0. They add up to 30.
  3. The longest bar is the highest count, and the bars are drawn relative to it. Nothing overflows on a phone-width window.
  (Don't tag Landmine press to test this. Once tagged, it can't go back to untagged, and the later checks need it.)

### Step 4 — Exercises in three groups
- Files: `progress-screen.js`
- What to do:
  - Extra reads in `loadData()`: `db.workouts.toArray()` (for day names and to know which days still exist) and `getWorkoutsForProgram(program.id)` for the active program's days.
  - Engine states, in a module `let cachedStates` (`{ [exerciseId]: [{ workoutId, dayName, state }] }`):
    - Recomputed when `renderProgressScreen` is called (tab opened, or coming back from history / Past workouts). Reused when only the period chip is tapped (the chip handler re-renders with a "reuse states" flag).
    - Pairs to evaluate: for each active-program day, each `item.exerciseId` in `day.exercises` (unique per day). Plus, for each logged set in the **last 4 weeks** (`periodStart(4)`), the pair (set's exercise, its session's `workoutId`) when that workout still exists. Unique pairs, exercises missing from the library skipped.
    - `await Promise.all(pairs.map(([exId, wId]) => getProgressionState(exId, wId)))`. Import `getProgressionState` from `progression.js`. Don't import or call anything else from the engine.
  - Listed exercises for the selected period: the active program's planned exercises plus every exercise in `periodDone`, unique, library exercises only.
  - Group per exercise: **Stalled** if any of its states is `'plateau'` or `'regression'`; else **Progressing** if any is `'ready'` or it has a `findPrs` entry in a session in the period; else **Holding**. Comment: the owner's rule (story Decisions), problems are never hidden.
  - Show the three groups in the story's order, Progressing, Holding, Stalled, unless the ux-review reorders them. Each is a `section-label` and a `card list-card` of rows. Within a group, sort by name. Each row is a `button.lrow.tap` with `data-exercise-id`, `modeIconHtml(ex.mode)`, the name, a second line and a chevron. The second line conveys why it's in that group: for Stalled, the state and day name(s), e.g. placeholder "Plateau · Pull B"; for Progressing, Ready + day name(s) and/or "PR" / "Level-up" in this period; for Holding, whatever the ux-review decides. A group with no exercise follows the ux-review (hide it, or show a quiet line).
  - Row tap: `lastArgs.onOpenExercise?.(id)`. The router supplies it in Step 6. Until then the tap does nothing.
- How the owner tests it:
  1. Progress → **This week**: Progressing: **Bench press** (Ready, Day A) and **Landmine press** (PR this period). Holding: **Pull-up**, **Hollow hold**. Stalled: **Back squat** (dipped, Day A).
  2. **Last 4 weeks**: the same, except **Hollow hold** moves to **Progressing** (its PR was 10 days ago).
  3. Exercises → Back squat: the Progression card says "Performance dipped · Day A", matching Stalled. Exercises → Bench press: "Ready to progress · Day A", matching Progressing.
  4. Switching periods back and forth is instant, and the groups match checks 1–2 each time.

### Step 5 — Past workouts from Progress, back button reads "Progress"
- Files: `router.js`, `past-workouts.js`, `progress-screen.js`
- What to do:
  - `past-workouts.js`: `export async function renderPastWorkoutsScreen(onBack, label = 'Today')` stores it in a module `let backLabel`. In `renderList`, the `id="pw-back"` button shows `escapeHtml(backLabel)` in place of the hard-coded `Today`. The detail view's "Past workouts" back button is unchanged. Update the header comment ("so Today and later Progress can both open it" → both open it).
  - `router.js`: in `openPastWorkouts`, call `renderPastWorkoutsScreen(() => showScreen(backTo, { keepPeriod: true }), TAB_LABELS[backTo])`. `RENDERERS.today` ignores `keepPeriod`. `RENDERERS.progress` also passes `onPastWorkouts: () => openPastWorkouts('progress')`.
  - `progress-screen.js`: one link row in a `card list-card` (same pattern as Today's `pastWorkoutsCardHtml`: `lrow tap`, two lines, chevron), shown on the normal screen **and** in the empty state, placed where the ux-review says. It calls `lastArgs.onPastWorkouts()`. Wording from the ux-review.
- How the owner tests it:
  1. Progress → **Last 4 weeks** → the Past workouts row. The list opens and its back button reads **Progress**.
  2. Tap back. You're on Progress, still on **Last 4 weeks**, Progress highlighted in the tab bar.
  3. Today → Past workouts: the back button still reads **Today** and returns to Today.
  4. Open the list from Progress, open a workout, then back, back: Progress again.

### Step 6 — Tapping an exercise opens its history, back returns to Progress
- Files: `router.js`, `exercises.js`, `exercise-history.js`
- What to do:
  - `exercise-history.js`: `export async function renderExerciseHistoryScreen(exerciseId, onBack, onEdit, backLabel = 'Exercises')`. The `id="eh-back"` button shows `escapeHtml(backLabel)` in place of the hard-coded `Exercises`. Every place in this file that calls `renderExerciseHistoryScreen(exerciseId, onBack, onEdit)` again (the edit-set `onDone`, the `data-apply-workout`, `data-toggle-session` and `data-edit-set` handlers) passes `backLabel` too, and so does `renderList` (add it as a parameter).
  - `exercises.js`:
    - Module `let historyReturn = null; // { label, onBack } when history was opened from another tab (Progress)`.
    - `export function openExerciseHistory(exerciseId, { backLabel, onBack })`: `view = 'history'; historyExerciseId = exerciseId; editingId = null; historyReturn = { label: backLabel, onBack };`. It doesn't render; the router's `showScreen('exercises')` does.
    - In `renderExercisesScreen`'s `view === 'history'` branch: the back callback becomes "if `historyReturn`, keep it in a local, set `historyReturn = null`, `view = 'list'`, `historyExerciseId = null`, and call its `onBack()`; otherwise today's behaviour". Pass `historyReturn?.label` as the fourth argument (undefined → default "Exercises").
    - Clear `historyReturn` (set to `null`) in the list's `[data-history-id]` click handler, and in `handleDelete`'s success path. That way, opening an exercise from the library, or deleting one, always goes back to the library. Edit exercise from a history opened via Progress returns to that history (today's `formReturnsTo` logic), and its back still reads "Progress".
  - `router.js`: `import { renderExercisesScreen, openExerciseHistory } from './exercises.js';`. `RENDERERS.progress` passes `onOpenExercise: (id) => { openExerciseHistory(id, { backLabel: TAB_LABELS.progress, onBack: () => showScreen('progress', { keepPeriod: true }) }); showScreen('exercises'); }`.
- How the owner tests it:
  1. Progress → **Last 4 weeks** → tap **Back squat** (Stalled). The Exercises tab is highlighted, Back squat's history is open, and its back button reads **Progress**. Its Progression card says "Performance dipped · Day A".
  2. Tap a session → tap a set → the edit page → **Save changes** without changing anything. Back on the history, the back button still reads **Progress**. Tap it: Progress, still on **Last 4 weeks**.
  3. Progress → **Landmine press** → **Edit exercise** → **Cancel**. Back on its history, the back button still reads **Progress**.
  4. Tap the **Exercises** tab: the library list, not the history. Tap **Bench press**: the back button reads **Exercises** and returns to the list.
  5. Optional (it changes the program): Progress → **Bench press** → **Move to 42.5 kg** → back to Progress. Bench press leaves Progressing for **Holding** (new level, fresh start). That shows the states are re-read when you come back.

### Final step — Docs and backlog
Done in the same commit as Step 6, or as its own docs commit right after. Places by heading or quoted text.
- `docs/backlog.md`:
  - Delete the whole "### Story 1 — Progress dashboard" section.
  - "## Owner stories (added 2026-12-28)" intro: all four stories are built (2026-12-28) and none is left. Keep the heading and replace the intro with that statement plus "None open right now.", like "## Bugs".
  - "### Analytics beyond Story 1": rename to say "beyond the Progress dashboard" and keep its text (Story 1 no longer exists in the backlog).
- `docs/requirements.md`: a new "### Progress dashboard ✅" section (after "### Past workouts ✅"). It covers the two periods and their edges, days trained vs goal (× 4 for 4 weeks, same rule as the week strip), total sets = every logged set, PRs and level-ups at the time, the three groups and the exact grouping rule, which exercises are listed and which days are judged, the muscle bars and Untagged, the empty state, and the links (exercise history, Past workouts, back = Progress), plus an **Acceptance** line. In "### Weekly streak ✅", say the Progress tab uses the same day-counting rule. In "### Past workouts ✅", say it's opened from Today or Progress.
- `docs/user-flows.md`: a new "## Flow 10: Progress dashboard" with numbered steps (open the tab, This week by default, switch period, what each part shows, tap an exercise → history with back "Progress", Past workouts link with back "Progress", the empty state). Flow 4 "**Past workouts:**" item 1: it can also be opened from Progress, and item 2: the back button names the screen that opened it. Flow 4 "**Exercise history:**" item 1: it can also be opened from Progress.
- `docs/architecture.md`: in "### File layout", `index.html` "9 hidden <section>s"; add a `progress-screen.js` line under screens ("Progress tab: period figures, exercise groups from the engine, muscle bars; reads only"); in the `progress.js` line, add `periodStart` / `countTrainedDays`. In "### Screens and navigation": nine sections, **five tabs** (`today`, `progress`, `program`, `exercises`, `body`). Past workouts is opened from Today or Progress, and its back label names the opener. Progress opens an exercise's history through the router (`openExerciseHistory` in `exercises.js` + `showScreen('exercises')`), with back "Progress". "## Rules every change must follow": `CACHE_NAME` "currently `gym-tracker-v8`".
- `docs/design-spec.md`: in §4 "**Bottom tab bar**", 5 tabs (Today · Progress · Program · Exercises · Body). In §6, a new "**Progress — `progress-screen.js`**" entry per the ux-review (period chips, stat tiles, groups, muscle bars, link, empty state). The "*Past workouts*" and "*Exercise detail / history*" lines: the back button names whoever opened them.
- `docs/data-model.md`: in "### Session", the "**Counts as a workout**" bullet adds that the Progress tab's days-trained figure uses the same rule. Nothing else; "## Not stored anywhere" already covers weekly counts, PRs and progression state.
- `docs/progression-engine.md`: no change.
- `CLAUDE.md`: "## Current focus" → owner stories 1–4 all built; **Next:** the backlog's Ready items, the owner picks. "## Coding standards", the "Main tabs never import each other" bullet: Progress opens Exercise History and Past workouts through `router.js`. Decisions log: a dated entry with the Gate 1 answers (period edges, days-not-sessions, sets counted, listing/judged days, grouping, bar order, tab position, period memory, `CACHE_NAME` → `gym-tracker-v8`, engine untouched).

## Test data needed
The local copy (http://localhost:8000) starts empty. You can do several workouts of the same day on the same date: once a workout is finished (every set logged, or **Finish workout**), tapping Start again on that day creates a new one. Only the "10 days ago" sessions need the Mac's clock set back. Skip rest timers with **Skip**.

**Part A (needed from Step 1):**
1. Welcome screen → **Paste my own plan** → paste:
   ```
   Day A
   Bench press | 3x5 | 40 kg | 30s
   Back squat | 3x5 | 60 kg | 30s
   Landmine press | 2x8 | 20 kg | 30s
   Day B
   Pull-up | 3x5 | Medium band | 30s
   Hollow hold | 1x20s | BW | 30s
   ```
   → **Read my plan** → answer any question → keep the per-week goal at **3** → **Save as new program**. Check the review rows: Bench press = Chest, Back squat = Legs, Pull-up = Back, Hollow hold = Core, and **Landmine press = Pick muscle** (leave it: this is the untagged exercise).

**Part B (needed from Step 2's test, after its empty-state check):**
2. **Clock back:** Mac System Settings → General → Date & Time → turn off "Set time and date automatically" → set the date to **10 days ago**. Reload the app.
3. **O1 (Day A):** Start **Day A**. Log Bench press 3 × (40 kg × 5) and Back squat 3 × (60 kg × 5). Don't touch Landmine press. ⋯ → **Finish workout** → confirm (Landmine press is skipped, so the engine ignores this session for it).
4. **O2 (Day B):** Or pick another day → **Day B** → Start. Pull-up: log 3 × (Medium band × 5). Hollow hold: **Start holds**, let it log 20 s. Back to Today.
5. **O3 (Day B again, same date):** Day B → Start. Pull-up: 3 × (Medium band × 5). Hollow hold: set the hold time to **25 s** → Start holds → let it log. The summary shows a PR for Hollow hold. Back to Today.
6. **Clock back to normal:** turn "Set time and date automatically" on again. Reload twice.
7. **S1 (Day A, today):** Start **Day A**. Bench press 3 × (40 × 5), Back squat 3 × (60 × 5), Landmine press 2 × (20 × 8). Back to Today.
8. **S2 (Day A again, today):** Start **Day A**. Bench press 3 × (40 × 5). After the third set the level-up takeover appears: tap **Stay at 40 kg for now** (important: moving up would reset its level). Back squat: reps down to **3**, log 3 × (60 × 3). Landmine press: weight **+** once (22.5), log 2 × (22.5 × 8). The summary shows a PR for Landmine press. Back to Today.

What this gives: Bench press = Ready (3 clean sessions on Day A). Back squat = Regression (lower than the session before, and missed target). Landmine press = PR today, untagged. Pull-up = Holding. Hollow hold = PR 10 days ago only (Progressing in "Last 4 weeks", Holding in "This week"). Days trained: 1 this week (S1 and S2 are on the same day), 2 in 4 weeks (O1–O3 share a date).

**Optional, Plateau (5 sessions):** after all the steps above, do **Day B** three more times today. Each time, log Pull-up 3 × (Medium band × **4**) and the Hollow hold at 20 s. After the first, Pull-up is Stalled by regression. After the second it's Holding (no drop). After the third it's **Plateau**: Stalled again, and Exercises → Pull-up says "Plateau · Day B". (This changes the This-week figures listed in the steps.)

## Docs the next agents should read
- `CLAUDE.md`
- `features/progress-dashboard/story.md` and this plan
- `docs/architecture.md` ("### Screens and navigation", "## Rules every change must follow")
- `docs/requirements.md` ("### Weekly streak ✅", "### Past workouts ✅", "### Exercise history + editable past sets ✅")
- `docs/progression-engine.md` §2 (state names only; do not edit)
- `docs/user-flows.md` (Flow 1 item 2, Flow 4)
- `docs/design-spec.md` §4 ("**Bottom tab bar**", "**Pill / tag**", "**Quiet nudge**") and §6 ("**Today (Flow 1)**", "*Session complete*" in Logging, "**History & body (Flow 4)**"), plus `mockups.html` for the ux-designer

## Risks
- **Speed on the phone.** The groups need one engine call per (exercise, day), and each call reads Dexie several times, including once per past session for that day. With months of history this could take a second or two on the phone. The local copy is too small to show it. Mitigations: the calls run in parallel, states are reused when switching periods, and nothing else waits on them. If it's slow, a later fix is to show the figures first and fill in the groups when ready. A real speed-up needs the engine split into a pure function, which belongs with the backlog's "Engine test page".
- **Progress vs Exercise History can differ.** An old program's day that wasn't trained in the last 4 weeks isn't judged on Progress, but Exercise History still shows it (e.g. a Plateau line on a day you no longer do). That's deliberate (Questions 6), but the ux-review may want the row's second line to name the days it judged.
- **Holding vs "Building".** The engine's `holding` state is labelled "Building" on Exercise History, while the owner's group is called "Holding". Two words for the same thing (Questions 12).
- **Hidden tab state.** If an Exercises form was half-filled and you tap an exercise on Progress, that unsaved form is dropped (the history replaces it). The same as leaving a form by any other route; nothing saved is lost.
- **Days, not sessions.** Two workouts on one day count as one day trained, as on Today. Someone reading "sessions" might expect 2. The ux-review should word it so it's clear.
- **PRs at the time.** If an older session is later edited higher, a newer PR can vanish from the count, the same as Past workouts and Exercise History.
- **Clock change for test data** can briefly upset other apps; turn automatic time back on right after step 5 of the test data.

## Questions / blockers
1. **Tab order: Today · Progress · Program · Exercises · Body.** — Recommendation: yes. Progress is meant to be checked right after a workout, so it sits next to Today under the thumb. Program, Exercises and Body each move one place right, which takes a few days to get used to. The alternative is Progress last (nothing moves, but it's furthest away). Changing it later is a one-line edit in `router.js` and `index.html`. — Safe default: yes
2. **"Last 4 weeks" = this week (from Monday) plus the 3 full weeks before it, and the goal is weekly goal × 4.** — Recommendation: yes. It uses the same Monday-to-Sunday weeks as the week strip and streak, so "This week" is always the last part of "Last 4 weeks". A rolling 28 days would cut a week in half. Trade-off: early in the week the 4-week figure looks behind (e.g. "7 / 12" on a Monday), because the current week has barely started. — Safe default: yes
3. **"Sessions done" counts days trained, exactly like Today's "N / goal sessions" pill: two workouts on one day count once, and only workouts with 3+ logged sets count.** — Recommendation: yes. The story says "reuse it so Today and Progress never disagree", and Today counts days. Counting every session would make Progress show 2 where Today shows 1. The ux-designer words the label so it's clear. — Safe default: yes
4. **Total sets and the muscle bars count every logged set in the period, from every workout**, including ones under 3 sets and one still in progress (skipped and unlogged sets don't count). — Recommendation: yes. Your criterion says the numbers must never quietly hide work, and today nothing else shows a weekly set total, so nothing can disagree. It also means total sets always equals the sum of the bars. The alternative, counting only workouts that count toward the week, would hide the sets of a short workout. — Safe default: yes
5. **PRs: bests at the time (`findPrs`, like Past workouts and Exercise History), with PRs and level-ups shown as separate counts, one per exercise per workout.** — Recommendation: yes. All three screens then agree, and an old PR doesn't disappear just because you beat it later. A level-up counts only as a level-up, as in Past workouts. The ux-designer decides whether a 0 count shows. — Safe default: yes
6. **Which exercises are listed and judged.** Listed: everything planned in the active program, plus anything logged in the selected period. Judged on: the active program's days that plan it, plus any day it was logged on in the last 4 weeks. A planned exercise you've never logged shows in Holding. — Recommendation: yes. It covers "my exercises" (the current plan) without hiding work you did (swaps, an old program), and an old program's stale plateau doesn't sit in Stalled forever. Trade-off: Exercise History can show a day that Progress ignores (see Risks), and Holding can be long for a big program (the ux-designer may make it compact). — Safe default: yes
7. **Muscle bars show all 7 muscles even at 0, highest first, zeros after in the usual order, and "Untagged" always last, only when above 0.** — Recommendation: yes. A 0 is useful ("no back work this week" is exactly "what to focus on next"), and highest-first reads in seconds. Untagged last keeps it visible but apart from the real muscles. The alternative is hiding zeros (shorter, but neglected muscles vanish). The ux-designer may adjust the order. — Safe default: yes
8. **Period memory: Progress resets to "This week" every time you tap its tab, but keeps your choice when you come back from an exercise's history or Past workouts.** — Recommendation: yes. It matches "opens to This week by default", and checking an exercise and coming back doesn't throw you out of "Last 4 weeks". — Safe default: yes
9. **Tapping an exercise opens its history inside the Exercises tab (that tab lights up), with a back button reading "Progress" that returns to Progress.** — Recommendation: yes. It reuses the real Exercise History page, with its Move to… button, set editing and Edit exercise, without copying it or breaking "main tabs never import each other". The router does the hand-over. The alternative, showing the history inside the Progress tab, would mean reworking Exercise History to draw into any tab, a bigger and riskier change for no visible gain. — Safe default: yes
10. **Empty state only when nothing has ever been logged. A period with nothing (e.g. Monday morning) shows zeros, a short "nothing logged this week" line instead of the bars, and still shows the groups.** — Recommendation: yes. Engine states are about your whole history, so they stay useful even on an empty week, and the zeros are honest. Neither case shows a blank or broken chart. — Safe default: yes
11. **Speed: engine states computed in parallel each time Progress opens and reused while switching periods; no "loading" step for now.** — Recommendation: yes. It's simple, and with your data size it should be well under a second. If it feels slow on the phone, the follow-up is to show the figures first and fill the groups in after (a small change in one file). — Safe default: yes
12. **Group name "Holding" vs Exercise History's "Building".** The engine's quiet state is called "Holding" in the docs and in your story, but Exercise History shows it as "Building · 2 of 3 clean sessions". — Recommendation: keep your word "Holding" for the group as written in the criteria, and let the ux-designer decide whether the row's second line borrows the "2 of 3 clean sessions" text so the two screens connect. Renaming either label is outside this story. — Safe default: yes
