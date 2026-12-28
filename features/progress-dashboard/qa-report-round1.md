# QA report — progress-dashboard — round 1

Overall: PASS

I checked the code by reading it, against story.md criteria 1–7, plan.md (including the expected test figures), ux-review.md (Required 1–7 and the wording), decisions.md (Gate 1 answers and lead decisions 1–7) and the full diff `77bd876..HEAD`. `progression.js` is not in the diff, so it is unchanged. `home.js` is not in the diff either, so Today is unchanged.

## Test data (do this first)
The local copy (http://localhost:8000) starts empty. Reload twice after the server starts so the new cache (`gym-tracker-v8`) is in use. Skip rest timers with **Skip**.

**Part A: a program, no workouts yet**
1. Welcome screen → **Paste my own plan** → paste exactly:
   ```
   Day A
   Bench press | 3x5 | 40 kg | 30s
   Back squat | 3x5 | 60 kg | 30s
   Landmine press | 2x8 | 20 kg | 30s
   Day B
   Pull-up | 3x5 | Medium band | 30s
   Hollow hold | 1x20s | BW | 30s
   ```
2. **Read my plan** → answer any question → keep the per-week goal at **3** → check the muscle on each row: Bench press = Chest, Back squat = Legs, Pull-up = Back, Hollow hold = Core, **Landmine press = Pick muscle** (leave it like that; it is your untagged exercise) → **Save as new program**.
3. Stop here and do the **criterion 5** owner test (empty state) before Part B.

**Part B: workouts**
4. **Set the clock back:** Mac System Settings → General → Date & Time → turn off "Set time and date automatically" → set the date to **10 days ago**. Reload the app.
5. **O1:** Start **Day A** (if the big card shows Day B, use "Or pick another day" → Day A → Start). Log Bench press 3 × (40 kg × 5) and Back squat 3 × (60 kg × 5). Don't log Landmine press. ⋯ → **Finish workout** → confirm.
6. **O2:** Or pick another day → **Day B** → Start. Pull-up: log 3 × (Medium band × 5). Hollow hold: **Start holds** and let it log 20 s. Back to Today.
7. **O3 (same date):** Day B → Start. Pull-up 3 × (Medium band × 5). Hollow hold: set the time to **25 s** → Start holds → let it log. The summary shows a PR for Hollow hold. Back to Today.
8. **Set the clock back to normal:** turn "Set time and date automatically" on again. Reload twice.
9. **S1 (today):** Start **Day A**. Bench press 3 × (40 × 5), Back squat 3 × (60 × 5), Landmine press 2 × (20 × 8). Back to Today.
10. **S2 (today again):** Start **Day A**. Bench press 3 × (40 × 5). After the 3rd set the level-up screen appears: tap **Stay at 40 kg for now**. Back squat: lower the reps to **3**, log 3 × (60 × 3). Landmine press: tap weight **+** once (22.5), log 2 × (22.5 × 8). The summary shows a PR for Landmine press. Back to Today.

What this gives (I worked it through the code and it matches the plan): Bench press = Ready on Day A; Back squat = Performance dipped (regression) on Day A; Landmine press = a PR this week, untagged; Pull-up = 2 of 3 clean sessions; Hollow hold = 2 of 3 clean sessions, with a PR 10 days ago only. Days trained: 1 this week, 2 in the last 4 weeks.

## Acceptance criteria

### 1. "A new **Progress** tab opens to "This week" by default, and I can switch to "Last 4 weeks.""
- Code check: PASS. `index.html` adds the `screen-progress` section and the second tab button. `router.js:19-20` puts `progress` second in `TABS` / `TAB_LABELS`. A tab tap calls `showScreen(tab, { fromTab: true })` (`router.js:97`), so `keepPeriod` is false and `renderProgressScreen` resets `period = 'week'` (`progress-screen.js:17-21`). The chips use `data-period`, and a tap sets `period` and re-renders while reusing the cached engine states (`progress-screen.js:274-276, 290-292`). Period edges: `periodStart(1)` = Monday of this week, `periodStart(4)` = that Monday − 21 days (`progress.js:65-67`). Sunday is handled correctly (`mondayOf` goes back 6 days). Dates are local, not UTC. The sessions in a period are `date >= from && date <= today`. The tab icon is `PATHS.progress` in `ui.js`, exactly as the UX review gave it. `sw.js` lists `./progress-screen.js`, and `CACHE_NAME` is `gym-tracker-v8`.
- Owner test:
  1. Reload twice. The tab bar shows five tabs: Today, Progress (with a rising-arrow icon), Program, Exercises, Body.
  2. Narrow the browser window to **360 px** (or use the phone). Each of the five labels sits on one line, and "Exercises" isn't cut off or wrapped. (UX Required 1.)
  3. Tap **Progress**. "This week" is selected, and the line under the chips reads **Since Monday**.
  4. Tap **Last 4 weeks**. It becomes selected, and the line reads "Since <a Monday 3 weeks before this one>", e.g. "Since Mon 7 Dec".
  5. Tap **Today**, then **Progress**: back on **This week**.

### 2. "It shows sessions done against my weekly goal, total sets, and PRs hit in the selected period."
- Code check: PASS (with the Gate 1 answer that "sessions done" = days trained, the same as Today's pill).
  - Days: `countTrainedDays(from)` (`progress.js:70-74`) uses the same `loggedSessions()` → `countsAsWorkout` list as Today's `getWeekProgress`, and counts distinct dates. The goal is `program?.sessionsPerWeekGoal || 3` (`progress-screen.js:40`), the same expression as `home.js:159`, × 1 or × 4 (`progress-screen.js:107`).
  - Sets: `periodDone = allDone.filter(inPeriod)` counts every `done` set, from short and open workouts too (`progress-screen.js:87`).
  - PRs: `findPrs` is called exactly as in Past workouts (all sessions, all done sets), and only the entries of sessions in the period are counted. A level-up counts only as a level-up (`progress-screen.js:90-100`).
  - The tiles use the UX wording, with singulars at 1 and `0` shown as 0 (`progress-screen.js:278-284`), plus the days note.
- **Today and Progress can't disagree on "This week".** Both build the same set of dates. Today counts the dates from Monday to Sunday; Progress counts from Monday to today. They differ only if a workout is dated **after** today (possible only if the phone's clock was once set forward). See Questions 2.
- Expected figures from plan.md, checked against the code: This week **1 / 3**, **16** sets, **1** PR (Landmine 22.5 × 8 beats 20 × 8), **0** level-ups. Last 4 weeks **2 / 12**, **30** sets (O1 6 + O2 4 + O3 4 + S1 8 + S2 8; O1's skipped Landmine sets don't count), **2** PRs (adds Hollow hold 25 s over 20 s; same rung, so not a level-up). All match.
- Owner test:
  1. Progress → **This week**: tiles read **1 / 3** days trained / goal, **16** sets logged, **1** PR, **0** level-ups. The note under the tiles starts "Days trained counts each day…".
  2. Tap **Today**: the week pill reads **1 / 3** too.
  3. Progress → **Last 4 weeks**: **2 / 12**, **30** sets logged, **2** PRs, **0** level-ups.
  4. Optional cross-check: Today → Past workouts. The gold PR pills add up to 1 PR in this week's workouts and 2 over all of them.

### 3. "It lists my exercises in three groups: **Progressing**, **Holding** and **Stalled**. Stalled means the engine's plateau or regression state. Tapping one opens its history."
- Code check: PASS.
  - The grouping rule follows the owner's decision exactly (`progress-screen.js:224-254`): **Stalled** if any judged day's `state` is `'plateau'` or `'regression'`; **else Progressing** if any day is `'ready'` **or** the exercise has a `findPrs` entry (PR or level-up) in a session in the period; **else Holding**. Stalled is checked first, so a Ready day or a PR can never hide a stalled day.
  - Listed: the active program's planned exercises plus every exercise with a logged set in the period, library exercises only (`progress-screen.js:225-232`).
  - Judged days: every active-program day that plans the exercise, plus any still-existing day it was logged on in the last 4 weeks, the same for both periods (`progress-screen.js:44-61`). Only `getProgressionState` is called, and `progression.js` is unchanged.
  - The order is Progressing → Stalled → Holding, per UX Q2 (`GROUPS`, `progress-screen.js:256-260`). Every heading shows its count, and an empty group shows its quiet line.
  - The row wording matches Exercise History's words ("Ready to progress", "Plateau", "Performance dipped", "N of 3 clean sessions" / "No completed sessions yet"). It never says "Building" (`progress-screen.js:200-219`, compare `exercise-history.js:182-194`).
  - Tapping a row calls `lastArgs.onOpenExercise(id)`. The router calls `openExerciseHistory(id, { backLabel: 'Progress', onBack })` and then `showScreen('exercises')` (`router.js:34-37`). Back runs `showScreen('progress', { keepPeriod: true })`, which recomputes the engine states (`cachedStates = null`) and keeps the period.
- Expected groups, worked through `progression.js`: **This week** — Progressing: Bench press ("Ready to progress · Day A"), Landmine press ("PR this week"). Stalled: Back squat ("Performance dipped · Day A"). Holding: Hollow hold and Pull-up ("2 of 3 clean sessions · Day B"). **Last 4 weeks** — the same, except Hollow hold moves to Progressing ("PR in the last 4 weeks"). These match the plan.
- Owner test:
  1. Progress → **This week**. The headings are in this order: **Progressing · 2** (Bench press "Ready to progress · Day A", Landmine press "PR this week"), **Stalled · 1** (Back squat "Performance dipped · Day A"), **Holding · 2** (Hollow hold, Pull-up, each "2 of 3 clean sessions · Day B").
  2. Stalled rows look exactly like the other rows: no reddish/clay colour, no warning icon, no badge on the tab.
  3. **Last 4 weeks**: Progressing · 3 (adds Hollow hold "PR in the last 4 weeks"), Stalled · 1, Holding · 1 (Pull-up). Switch back and forth a few times: the switch is instant and the groups match each time.
  4. Tap **Back squat**. The **Exercises** tab lights up, Back squat's history opens, the back button reads **Progress**, and the Progression card says "Performance dipped · Day A". Tap **Progress** (the back button): you're on Progress, still on the period you had.
  5. Exercises → Bench press: the card says "Ready to progress · Day A", matching Progressing.

### 4. "It shows sets per muscle group for the period as a simple bar list. Exercises without a muscle group appear as "Untagged," so the numbers never quietly hide work."
- Code check: PASS. `countByMuscle` (`progress-screen.js:281-293`) counts each set by its **own** `exerciseId`. `isUntagged(ex)`, or an exercise missing from the library, goes to "Untagged", so every set in `periodDone` lands in exactly one row and the rows add up to the sets-logged tile. All 7 `MUSCLES` show, highest first; the sort is stable, so ties and zeros keep the `MUSCLES` order. Untagged is pushed last, only when above 0, with its note. A period with no sets shows the "No sets logged…" line instead of the card. Bar width = count / max (the max includes Untagged). The fill is drawn only when the count is above 0 (min 4 px). Track and fill are `aria-hidden`, and the number always shows. The style rules (`style.css` `.mbar-*`) have no transition or animation. Untagged uses `--line-strong` and `--ink-sub`.
- Expected bars: This week: Chest 6, Legs 6, Back 0, Shoulders 0, Arms 0, Core 0, Full body 0, **Untagged 4** (total 16). Last 4 weeks: Chest 9, Legs 9, Back 6, Core 2, Shoulders 0, Arms 0, Full body 0, **Untagged 4** (total 30). Note: plan.md lists the 4-week figures as "…Untagged 4, Core 2…". The numbers are the same, but on screen Untagged is always **last**, as the UX review requires.
- Owner test:
  1. Progress → **This week**, under "Sets per muscle group": rows in exactly the order above. The numbers add up to 16. Chest and Legs have the longest bars, and Untagged's bar is grey. The note "Untagged counts sets from exercises with no muscle group…" is under the card.
  2. **Last 4 weeks**: the order and numbers above, adding up to 30.
  3. At phone width nothing overflows, and no bar grows or slides in.
  (Don't tag Landmine press during testing: once tagged it can't go back to untagged.)

### 5. "With no sessions yet, it says what will appear after the first workout, never a blank or broken chart."
- Code check: PASS. If there are no `done` sets at all, `renderEmpty()` shows the title, the two UX sentences and the Past workouts link: no chips, tiles, groups or bars (`progress-screen.js:68-71, 177-187`). A period with no sets (but older history) shows zeros, the groups and a "No sets logged…" line, never an empty chart. All reads and engine calls are inside one `try/catch`. On an error it logs to the console, shows the notice sheet "Couldn't load your progress" and leaves the line "Your progress couldn't be loaded. Your workouts are safe." on screen (`progress-screen.js:110-117`), as UX Required 2 asks.
- Owner test (after test data Part A, before Part B):
  1. Tap **Progress**. You see only "Progress", then "Nothing to show yet." and "After your first workout, this screen shows days trained…", then the **Past workouts** row. No chips, no zeros, no bars.
  2. Tap **Past workouts**: the list says "No workouts yet…" and its back button reads **Progress**. Tap back.

### 6. "Progress links to the **Past workouts** list (moved here from Story 3, which built the list and its entry from Today; owner confirmed 2026-12-28)."
- Code check: PASS. The link row is on the normal screen (right after the days note) and in the empty state (`progress-screen.js:162-175, 286`). `onPastWorkouts` → `openPastWorkouts('progress')` (`router.js:33`). `openPastWorkouts` passes `TAB_LABELS[backTo]` as the back label and returns with `showScreen(backTo, { keepPeriod: true })` (`router.js:90`). `renderPastWorkoutsScreen(onBack, label = 'Today')` shows the label on `#pw-back` (`past-workouts.js:17-23, 99`). From Today the label is still "Today", and Today ignores `keepPeriod`.
- Owner test:
  1. Progress → **Last 4 weeks** → **Past workouts**. The list opens and the back button reads **Progress**.
  2. Tap back: Progress, still on **Last 4 weeks**, with Progress lit in the tab bar.
  3. Progress → Past workouts → open a workout → back ("Past workouts") → back ("Progress"): Progress again.
  4. Today → Past workouts: the back button reads **Today** and returns to Today.

### 7. "The docs describe the feature, and Story 1 is removed from the backlog."
- Code check: PASS. `docs/backlog.md` removes the whole Story 1 section, rewrites the owner-stories intro ("None open right now."), renames "Analytics beyond the Progress dashboard" and adds the "Today's week pill says 'sessions'" item (UX Q3). The other docs match the code:
  - `docs/requirements.md` has a new "Progress dashboard ✅" section, plus updates to Level-up moment, Exercise history, Past workouts and Weekly streak.
  - `docs/user-flows.md` has a new Flow 10 and Flow 4 updates.
  - `docs/architecture.md` covers the file layout, the nine sections and five tabs, the navigation (including `resetExerciseHistory` and `fromTab`) and `gym-tracker-v8`.
  - `docs/design-spec.md` covers the 5-tab bar, the Progress entry and the back labels.
  - `docs/data-model.md` has the counts-as-a-workout line.
  - `CLAUDE.md` has Current focus, the coding-standards line and a decisions-log entry that includes the "Stalled on Progress, quietly" extension.
  - I checked the documented behaviour (period edges, grouping, listing and judged days, bar order, period memory, Exercises-tab tap) against the code, and it agrees.
- Owner test: none needed. Optionally open `docs/backlog.md` and confirm "Story 1 — Progress dashboard" is gone.

## Regression checks (code read)
- **Today:** `home.js` is unchanged. The Today renderer now also receives `{ fromTab: true }` / `{ keepPeriod: true }`, and it reads only `opts.finished`, so nothing changes. Settings, session exit and the quick timer still call `showScreen('today')`.
- **Exercises library / history:** a history opened from the library still has the back label "Exercises" (default parameter) and still stays open on an Exercises tab tap (`fromTab` only resets when `historyReturn` is set, `exercises.js:33-37`). Clicking a library row and deleting an exercise both clear `historyReturn` (`exercises.js:104, 142`). Every place in `exercise-history.js` that re-renders the history passes `backLabel` on (set-editor `onDone`, Move to…, toggle session, edit set), and Edit exercise → Cancel/Save return through `leaveForm` to the history with the "Progress" label still set. Opening from Progress resets Exercise History's state (`resetExerciseHistory`, decision 5).
- **Past workouts back labels:** "Today" from Today, "Progress" from Progress. The workout detail's "Past workouts" back button is unchanged.
- **Body / Program:** `renderBodyScreen()` takes no arguments, and Program gets its own options object, so the new `fromTab` option has no effect.

To test:
1. Exercises tab → Bench press: back reads **Exercises** and returns to the list.
2. Progress → Landmine press → **Edit exercise** → **Cancel**: back on its history, the back button still reads **Progress**.
3. Progress → Back squat → tap a session → tap a set → **Save changes** without changing anything: the history's back button still reads **Progress**.
4. Progress → Back squat → tap the **Exercises** tab: the library list, not the history.
5. Exercises → Bench press (from the library) → tap Today → tap Exercises: Bench press history is still open (unchanged behaviour).
6. Optional (it changes the program): Progress → Bench press → **Move to 42.5 kg** → back to Progress. Bench press moves to **Holding** ("0 of 3 clean sessions · Day A").

## Rule checks
- UX required changes all done: yes. R1: the 360 px check is in the owner test above; the layout is unchanged `flex: 1` tabs. R2: try/catch + noticeSheet + the on-screen line. R3: no new motion (no count-up, no transition on `.mbar-fill`). R4: Stalled rows are identical, with no clay, gold, icon, count in the tiles or tab badge. R5: Exercise History's state words. R6: the "days trained / goal" label and note. R7: the number is always shown, the bar is `aria-hidden`, Untagged is last with its own label. The UX wording is used exactly. No optional suggestion was added (owner said no).
- CLAUDE.md coding standards: ok. Helpers are reused (`findPrs`, `isUntagged`, `MUSCLES`, `plural`, `humanDate`, `todayString`, `countsAsWorkout` via `loggedSessions`, `icon`, `modeIconHtml`, `noticeSheet`). No `alert`/`confirm`. The screen is read-only: `progress-screen.js` has no Dexie write and calls nothing but `getProgressionState` from the engine. No Set row is deleted. No cross-tab imports: `progress-screen.js` imports only `db.js`, `progress.js`, `progression.js`, `util.js` and `ui.js`, and the hand-over to Exercises / Past workouts goes through `router.js`. No inline scripts and no `on…=""`. The only inline `style="width:…%"` is allowed by the CSP (`style-src 'unsafe-inline'`). Period, last arguments and cached states are module `let`s.
- New files added to SHELL_FILES and CACHE_NAME bumped: ok (`./progress-screen.js`, `gym-tracker-v8`).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok. The diff touches exactly the plan's 9 app files, plus `sw.js`, the 6 docs and `CLAUDE.md`. `exercise-history.js`'s extra `resetExerciseHistory` export and the `fromTab` follow-up are in planned files and logged as decisions 4–5. `progression.js` and `home.js` are untouched.

## Questions / blockers
1. **Slow-load race when tapping a period chip.** If the first load is still waiting on the engine and you tap a chip, two loads run at once. If the first finishes last, its figures (e.g. This week) can show under the other chip, because the chips are drawn from the current `period` while the figures were computed for the old one (`progress-screen.js:80-108, 290-292`). This can't happen on the tiny local copy and is unlikely on the phone unless the history is big (plan Risks). Recommendation: accept for now. If it ever shows, the fix is a small render counter in `progress-screen.js` that ignores out-of-date loads. Safe default: yes.
2. **Workouts dated in the future.** Today's pill counts Monday–Sunday; Progress counts Monday–today. They can only differ if a workout is dated after today, which happens only if the phone clock was once set forward. Recommendation: accept; it can't happen with normal use or with this test data (the clock is set **back**). Safe default: yes.
3. **Long reason lines are cut with "…" on a narrow phone** (`.lrow .tt .b` is one line), e.g. "Ready to progress · Day A · PR in the last 4 weeks". The full detail is one tap away in the history. Recommendation: accept; revisit only if it bothers you. Safe default: yes.
4. **Optional plateau test in plan.md has a side effect it doesn't mention.** Logging Hollow hold at 20 s three more times on Day B makes Hollow hold **Ready** after the first extra workout. A level-up screen may appear (tap "Stay…"), and Hollow hold moves to Progressing. Pull-up still goes regression → holding → **Plateau** as described. Recommendation: if you run it, expect that; it's the engine working correctly, not a bug. Safe default: yes.
5. **Days note simplification** (lead decision 6): the note says "3 or more logged sets", but the real rule also counts a workout where every planned set was logged when fewer than 3 were planned. Recommendation: keep it as is (rare; requirements.md states the full rule). Safe default: yes.
