# UX review — progress-dashboard

Read: CLAUDE.md, story.md, plan.md, docs/design-spec.md, mockups.html (tab bar, nudges), router.js, ui.js (`PATHS`), style.css (`.tabs`, `.stat-*`, `.chips`, `.lrow`, `.nudge`, `.section-label`, `.empty-state`), home.js (week pill, Last workout, `pastWorkoutsCardHtml`), past-workouts.js (`pillsHtml`, back button, empty text), exercise-history.js (Progression card wording), progression.js (state fields: `state`, `level`, `cleanStreak`, `needed`).

The plan leaves wording and look to this review. Everything under **Wording** and **Look** below is what the builder uses. The Required list covers only the places where the plan as written would break a rule or cause a real usability problem.

## Required changes (the builder must do these)
1. Check the tab bar at **360 px**, not just 375 px. Add to the test: "Narrow the browser window to 360 px wide (or use the phone). All five labels sit on one line each, and 'Exercises' isn't cut off or wrapped." — Plan step: 1 — Why: design-spec §7 "Responsive down to a 360px phone". The plan only checks 375 px. (By my count it fits: 360 / 5 = 72 px per tab, minus 8 px padding, leaves 64 px, and bold 11.5 px "Exercises" is about 58 px. The test is there to prove it.)
2. If the screen fails to load, show a notice sheet and never leave the section blank. Wrap the reads and engine calls in `renderProgressScreen` in one `try/catch`. On error: `console.error` the detail, call `noticeSheet` with the wording below, and render the title plus the "couldn't load" line (see Wording). — Plan steps: 2 (reads), 4 (engine calls) — Why: CLAUDE.md "Errors use `noticeSheet` (detail goes to the console only)", and criterion 5 "never a blank or broken chart".
3. No motion beyond what already exists. Stat tiles don't count up, bars don't grow or slide in (no `transition` or `animation` on `.mbar-fill` width), and group rows don't pop in. The tab cross-fade the app already has is the only movement. — Plan steps: 2, 3, 4 — Why: design-spec §5a "Plateau and regression get none of this", and §1 says only the level-up is loud. That also takes care of reduced motion, because nothing new moves.
4. Keep Stalled quiet: Stalled rows look exactly like the other rows. No clay fill, no clay pill, no warning icon, no count of stalled exercises in the summary tiles, no badge on the tab. The second line is plain `--ink-sub` text naming the state in words. — Plan step: 4 — Why: decision 2026-07-08 "plateau/regression = quiet", and design-spec §4 "Quiet nudge … never interrupts". See Questions 1 for the fact that this extends that decision.
5. Each row's second line uses **the same state words as Exercise History's Progression card**: "Ready to progress", "Plateau", "Performance dipped", and "N of 3 clean sessions" / "No completed sessions yet" for the engine's `holding` state. The row never says "Building", "Holding" or "regression". — Plan step: 4 — Why: a tap opens that history, so both screens must say the same thing in the same words. This is also the answer to the plan's Question 12: the group heading uses the owner's word "Holding", and the row text links to History's "clean sessions" line without a third word.
6. The days figure must say **days**, never "sessions", and carry the one-line note below explaining the rule. — Plan step: 2 — Why: plan Risks, "Days, not sessions". Two workouts on one day show as 1, and a 2-set workout doesn't count. Without the note the figure looks wrong.
7. Bars must work without colour. The count is always shown as a number next to the bar. The bar itself is `aria-hidden="true"`. Untagged stands apart by its label and its last position, not only by its grey tone. — Plan step: 3 — Why: design-spec §7 (AA, accessible), and the brief's "works without colour".

## Optional suggestions (the builder ignores these unless the owner says yes)
1. On a Progressing row with a PR or level-up in the period, show a gold pill on the right ("PR" / "2 PRs" / "Level-up" / "2 level-ups", the same text as Past workouts' `pillsHtml`, only one pill, Level-up taking priority) and drop the "PR this week" words from the second line. — Why: gold already means "earned" on the summary, in Exercise History and in Past workouts. I left it out by default to keep this screen quiet and the rows text-only.
2. Show the Stalled row's second line in `--clay-text` instead of `--ink-sub` (text colour only, no fill). — Why: ties it to History's clay nudge. I left it out because criterion 4 already asks for maximum quietness.
3. Add `aria-pressed="true|false"` to the two period chips (and later to Body's range chips). — Why: screen readers then hear which period is selected. Body's chips don't do it today, so it isn't a written rule.
4. On a tab tap, draw the title and chips straight away (before the `await`s), so the previous visit's figures (possibly from "Last 4 weeks") don't flash for a moment. — Why: polish. It only shows if the engine calls are slow (plan Risks).
5. Add `white-space: nowrap` to `.tab-label` as a safety net for the five-tab bar. — Why: guards against wrapping if the font loads late or text is enlarged. Not needed at the measured width.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. The tab bar is hidden during a session, so logging is untouched. Program, Exercises and Body each move one place right (muscle memory, not mid-workout). Progress → exercise history is 1 tap, and Past workouts is 1 tap.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok, with Required 2, 4 and 7. Only existing classes, plus the bar rules. Forest is the only accent (selected chip, bar fill, active tab). There's no gold or clay on this screen (see Look). Errors go through `noticeSheet`.
- Empty, error and offline states covered: ok, with Required 2. Nothing ever logged → empty state. An empty period → zeros and a bar-section line. An empty group → a quiet line. A failed read → a notice sheet. Offline: it reads local data only, and `progress-screen.js` is added to `SHELL_FILES` with `CACHE_NAME` bumped (step 1).
- Reduced-motion respected for any animation: ok (Required 3: no new animation at all).
- Wording is plain and matches existing labels: ok. "sets logged" matches the session summary. "Past workouts" / "See and fix any workout" matches Today. The state words match Exercise History. One known difference: Today's pill says "1 / 3 sessions" and Progress says "days trained" for the same number (Questions 3).

## Wording
Use exactly. `N` = a number. `<Day>` = a workout day's name. Plurals via `plural()` where shown.

**Tab bar (step 1)**
- Label: `Progress`
- Icon (step 2, `PATHS.progress` in ui.js, same 1.8 stroke and currentColor as the others): a baseline with a rising line ending in an arrow head:
  `<path d="M3.5 20h17"/><path d="M5 15.5l4.5-4.5 3.5 3.5L19 8.5"/><path d="M14.5 8.5H19V13"/>`

**Screen header (step 1)**
- Title (`h-title`): `Progress`
- Period chips (`chips range-chips`, `role="group"`, `aria-label="Period"`): `This week` · `Last 4 weeks`
- Line under the chips (`h-sub`), which explains the period edges:
  - This week: `Since Monday`
  - Last 4 weeks: `Since <humanDate(periodStart(4))>`, e.g. `Since Mon 1 Dec` (always 21+ days back, so it never reads "Today")

**Summary tiles (step 2)**, in a 2 × 2 `stat-grid`, always all four (a stable layout when switching periods, and 0 is shown as `0`):
- Tile 1: number `N / G` (G = goal × 1 or × 4), label `days trained / goal`
- Tile 2: number `N`, label `sets logged` (1 → `set logged`)
- Tile 3: number `N`, label `PRs` (1 → `PR`)
- Tile 4: number `N`, label `level-ups` (1 → `level-up`)
- Note under the grid (`note`): `Days trained counts each day with a workout of 3 or more logged sets, the same as Today's week strip.`

**Past workouts link (step 5)**, a `card list-card` with one `lrow tap` right under the summary note (and in the empty state, under the message). Same text as Today:
- Line 1: `Past workouts`
- Line 2: `See and fix any workout`
- Chevron right.

**Exercise groups (step 4)**
- Headings (`section-label`), with the count: `Progressing · N`, `Holding · N`, `Stalled · N`. Order: see Questions 2 (recommended Progressing → Stalled → Holding). Every heading always shows, even at 0.
- Row: `modeIconHtml(ex.mode)`, line 1 = exercise name, line 2 = reason (below), chevron right. The whole row is the button.
- Line 2, built from that exercise's judged days. Day names are listed in active-program day order, then any other days. Several days with the same state are joined with `, `. Different parts are joined with ` · `:
  - **Stalled:** for each stalled state present, plateau first and then regression: `Plateau · <Day>[, <Day>]` and/or `Performance dipped · <Day>[, <Day>]`, joined with `; `.
    e.g. `Performance dipped · Day A` / `Plateau · Pull B; Performance dipped · Pull A`
  - **Progressing:**
    - Ready day(s): `Ready to progress · <Day>[, <Day>]`
    - PR / level-up in the period, with P = `this week` or `in the last 4 weeks`:
      - PRs only: `PR <P>` (2+ → `N PRs <P>`)
      - Level-ups only: `Level-up <P>` (2+ → `N level-ups <P>`)
      - Both: `Level-up and PR <P>`
    - Both reasons: the ready part, then ` · `, then the PR part, e.g. `Ready to progress · Day A · PR this week`
  - **Holding:** take the judged day with the highest `cleanStreak` (tie → program day order):
    - `level != null && needed`: `<cleanStreak> of <needed> clean sessions · <Day>`, e.g. `0 of 3 clean sessions · Day B`
    - otherwise: `No completed sessions yet · <Day>`
    - no judged day at all (logged on a day that no longer exists): `Not in your current program`
- Empty group line (`note`, directly under the heading, no card):
  - Progressing: `None right now. An exercise shows here when it's ready to move up or hits a PR.`
  - Holding: `None right now.`
  - Stalled: `None. Nothing has stalled.`

**Sets per muscle group (step 3)**
- Heading (`section-label`): `Sets per muscle group`
- Row labels: `Chest`, `Back`, `Shoulders`, `Arms`, `Legs`, `Core`, `Full body` (as in `MUSCLES`), and `Untagged`. Count = the plain number, e.g. `6`.
- Order: highest count first. Ties and zeros follow `MUSCLES` order. `Untagged` is always last, only when above 0.
- Note under the card, only when Untagged shows: `Untagged counts sets from exercises with no muscle group. Tag them from the card on Today.`
- In place of the bars, when the period has no logged set (`note`):
  - This week: `No sets logged this week yet.`
  - Last 4 weeks: `No sets logged in the last 4 weeks.`

**Nothing logged ever (step 2)**: title `Progress`, **no** period chips, no tiles, no groups, no bars. Then an `empty-state` block:
- `Nothing to show yet.`
- `After your first workout, this screen shows days trained against your goal, sets logged, PRs, which exercises are progressing, holding or stalled, and your sets per muscle group.`
- Then the Past workouts link (step 5).

**Back buttons (steps 5, 6)**
- Past workouts list opened from Progress: `Progress` (with the chevron-left icon, as now). From Today it stays `Today`.
- Exercise History opened from Progress: `Progress`. From the library it stays `Exercises`.

**Error (Required 2)**
- Notice sheet title: `Couldn't load your progress`
- Notice sheet message: `Nothing was changed. Open the Progress tab again to retry.`
- Line left on the screen under the title (`empty-state`): `Your progress couldn't be loaded. Your workouts are safe.`

### Look (the plan leaves these to the ux-review)
- **Colours on this screen:** forest only (selected chip, bar fill, active tab). **Gold: not used** (no PR tile colour, no row pills; see Optional 1). **Clay: not used** (Stalled stays neutral, Required 4; see Optional 2). Stat numbers use the existing `stat-num` (Fraunces, forest-deep).
- **Bar list:** one `card` holding the rows. Rows aren't tappable. Each row is a flex line with min height 32 px and a 10 px gap:
  - label: fixed width 84 px, 13 px, `--ink`, 500 weight; `Untagged` in `--ink-sub`
  - track: `flex: 1`, height 8 px, `border-radius: 999px`, `--surface-sub`
  - fill: `--forest`, same radius, width = `count / max × 100%`, at least 4 px when count > 0 and none when 0. The Untagged fill is `--line-strong` (neutral, not forest).
  - count: min width 28 px, right-aligned, 13 px, 600 weight, `font-variant-numeric: tabular-nums`; `--ink`, or `--ink-sub` when 0
  - the track and fill together are `aria-hidden="true"`
- **Order of the normal screen:** title → chips → period line → tiles → days note → Past workouts link → three groups → muscle bars (+ Untagged note).

## Questions / blockers
1. **Showing Stalled on Progress extends the 2026-07-08 decision "plateau/regression = quiet, history-view only."** Progress isn't the history view, but it's a review screen you open on purpose, never during logging, and the owner's own criterion 3 asks for the Stalled group. — Recommendation: treat it as an owner-approved extension, kept quiet: neutral rows, no clay, no motion, no count in the tiles, no tab badge (Required 4). Record it in the CLAUDE.md decisions log in the final step ("Progress may list Stalled exercises, quietly; still never during logging"). — Safe default: yes
2. **Group order: Progressing → Stalled → Holding** (instead of the story's listing order Progressing, Holding, Stalled). — Recommendation: yes. Holding can be 15–20 exercises in a full program, which would push Stalled off the bottom of the screen and break "know in 10 seconds what to focus on next". Stalled is usually 0–2 rows and stays neutral-looking, so it doesn't get loud. The plan allows the ux-review to reorder, and it's a one-line change to undo. — Safe default: yes
3. **Today's pill says "1 / 3 sessions", Progress says "1 / 3 days trained".** It's the same number, but the words differ. — Recommendation: leave Today unchanged in this story (`home.js` isn't in the plan, and changing it would be a plan change). The Progress note explains the rule. If you'd like Today to say "days" too, add it to the backlog as a one-word follow-up. — Safe default: yes
