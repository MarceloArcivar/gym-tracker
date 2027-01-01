# Design Spec — Personal Gym Tracker

> The **design system** and **per-screen layout** as built (`style.css` implements it). `mockups.html` (repo root) is the original visual reference from the planning stage. Screens added later (import, quick timer, settings, library check) exist only here and in the code. When a screen changes, update its section here in the same commit.

---

## 1. Design direction

**Calm, organic, light.** The app is quiet and out of the way 99% of the time — logging is fast and undecorated — and goes deliberately big for exactly one thing: the level-up moment. That restraint is the design. Do not add decoration, gradients, or motion elsewhere that competes with it. "Quiet" means *small and fast*, not *none*: every tap gets feedback and screens move, but only the level-up is loud (see §5a).

- **Feel:** earthy, soft, unhurried. Warm green-tinted paper, generous whitespace, rounded shapes.
- **Accent:** deep forest green is the *only* accent — primary buttons, active tab, "current set" highlight, active chips. Never introduce a second bright accent.
- **Microcopy:** neutral and factual everywhere ("Log set", "Set logged", "Ready to progress") — *except* the level-up takeover, which is allowed a warmer, earned line ("You've earned the next level").
- **Target lines** (`targetText`, everywhere a target shows: Today, sample review, Program days, import review, the workout's "Target …"): weighted keeps "@" for the load ("3 × 8 @ 30 kg"); a bodyweight ladder or skill-hold shows its level separately, "3 × 8 · Level: Standard", "3 × 30s · Level: Full". "@" is only ever a weight.
- **One word, "level":** every on-screen text says "level" for a step of a bodyweight ladder or skill-hold, never "rung" (the code keeps its internal names `rungs`, `targetRung`, `rung`).
- **Mode:** light only. (No dark mode this build.)

---

## 2. Tokens (use as CSS custom properties)

```css
:root{
  --bg:#F3F1E9;          /* app background — warm green-tinted paper */
  --surface:#FBFAF5;     /* cards */
  --surface-sub:#ECE9DD; /* recessed fills, steppers, segmented controls */
  --line:#DDD8C7;        /* hairline borders */
  --forest:#2E4034;      /* THE accent */
  --forest-deep:#1F2C24; /* headings, pressed states, celebration bg */
  --forest-soft:#E4EAE1; /* accent tint — chip/nudge fills, current-set glow */
  --moss:#5B7060;        /* secondary green text, eyebrows */
  --ink:#23261F;         /* primary text */
  --ink-sub:#6C6F63;     /* secondary text */
  --line-strong:#A9A48F; /* visible outlines: empty week dots, sheet handle, toggle off */
  --gold:#B98A3C;        /* PR / earned FILLS only (dots, particles, sparkline end) */
  --gold-text:#7E5B1E;   /* gold TEXT on light (5.2:1 on --gold-soft) */
  --gold-soft:#F4EBD7;   /* PR pill / ladder icon tint */
  --clay:#9C5B49;        /* quiet caution: plateau, regression, "stop hold" */
  --clay-text:#874C3C;   /* clay TEXT on --clay-soft (5.5:1) */
  --clay-soft:#F1E7DF;
  --radius-lg:26px; --radius-md:18px; --radius-sm:12px;
  --shadow:0 1px 2px rgba(31,44,36,.04), 0 6px 20px rgba(31,44,36,.06);
}
```

**Colour rules:** gold and clay are *semantic only* — gold = a personal best / earned; clay = a gentle caution (plateau, regression, a destructive action like "stop hold" or "delete"). Never use them decoratively. Everything else is forest / neutrals. Toggles use forest when on (no other green).

**Contrast (WCAG AA, 4.5:1 for text):** never put `--gold` or `--clay` text on a light background — use `--gold-text` / `--clay-text`. Never fade text with opacity to make it "muted" — use `--ink-sub` (4.5:1 on bg, 4.9:1 on surface). Don't put `--ink-sub` text on `--surface-sub` (4.2:1).

---

## 3. Typography

- **Display / headings:** **Fraunces** (serif), weight 600, tight tracking (`-0.02em`). Used with restraint — screen titles, hero day name, the celebration line, big numbers (bodyweight, stopwatch). This is the app's character; don't set body text in it.
- **Body / UI:** **Inter**, 400–700. All labels, buttons, list rows, values.
- **Eyebrow:** Inter 700, 11px, uppercase, letter-spacing `0.12em`, colour `--moss`. Used for small section labels ("This week", "Level", "Ready to progress").
- Self-host both (no runtime CDN dependency) to keep the app offline-first.

Type scale (px): screen title 25 · hero day 26 · celebration headline 30 · big number 24–34 · body 13–15 · label/eyebrow 11–12.

---

## 4. Core components

**Button** — pill (`border-radius:999px`), full-width by default, 15px/600, min height 52px (44px for `btn-small`). Primary = forest bg, paper text. Ghost = transparent, forest border+text. Soft = `--forest-soft` bg, forest text. Text button = forest text, no fill (quiet secondary actions like Skip set / Swap / Add note). Danger = clay.

**Every tappable has a pressed state** (scale ≈ .96–.99 plus a slightly darker fill, 100ms) and a visible `:focus-visible` ring (2px forest, 2px offset). The grey iOS tap flash is turned off.

**Tap targets:** ≥ 44×44 everywhere; ≥ 48 on the logging screen (stepper buttons 48, Log button 56, rest controls 48).

**Card** — `--surface`, 1px `--line`, `--radius-md`, `--shadow`, 16px padding.

**Pill / tag** — small rounded label. Default = forest-soft fill. `pill-gold` for PR, Level-up and Best. `pill-line` for neutral outline tags.

**Chip (selectable)** — rounded, 1px line when off; forest fill + paper text when on. Used for rungs, quality, mode, filters.

**Stepper** — `--surface-sub` track, two round 48px paper buttons (− / +) flanking a big Fraunces number. For weight (step = the exercise's increment), reps, hold and rest times. The number itself is typeable. On change the number "ticks" (small vertical slide).

**Set row** — the logging primitive. A rounded rectangle with a set-number badge and the value(s). (The old right-hand check circle was removed, decided 2026-12-21: the badge already shows done-ness and a second tap target next to logging invited mis-taps.)
- *Current set:* 1.5px forest border + a 3px `--forest-soft` outer glow (`box-shadow:0 0 0 3px var(--forest-soft)`).
- *Done:* the number badge becomes a filled forest ✓; values in `--ink-sub` (no opacity). Tap a done row to correct it (or mark it not done) in a sheet.
- *Skipped:* dashed outline, italic "Skipped · Tap to undo".
- *Upcoming:* muted values (`--ink-sub`).

**Bottom sheet** — slides up over a dimmed backdrop (`rgba(31,44,36,.38)`), paper background, 26px top corners, grab handle, Fraunces title. Closes on backdrop tap, Escape, or a downward swipe. Used for: exercise jump list, workout menu, swap, note, correct-a-set, and every confirmation.

**Confirm sheet** — replaces native `confirm()`. Says what will be lost in plain words; destructive confirm button is clay; Cancel is soft. Erase-all also requires typing ERASE, and restore typing RESTORE.

**Notice sheet** — replaces native `alert()` for errors. Plain-words title + one-line message saying what did or didn't change, single OK button. Technical detail goes to `console.error` only — never shown.

**Mode icon** — a 40px rounded square used wherever an exercise is listed: dumbbell on forest-soft (weighted), ladder on gold-soft with gold-text (bodyweight ladder), timer on surface-sub with moss (skill-hold).

**Bottom tab bar** — 5 tabs (Today · Progress · Program · Exercises · Body), each `flex: 1` (fits a 360px phone; "Exercises" is the longest label), 62px + the iPhone home-indicator inset, surface bg, top hairline. Each tab = 24px line icon + 11.5px label. Active tab = forest, bold label, icon stroke thickens 1.6 → 2.4. Hidden during onboarding, the live session and the quick timer.

**Quiet nudge** — a rounded inline block. `ready` variant = forest-soft/forest; `plateau` & `regression` variant = clay tint (`#F1E7DF`) / clay. Always carries an icon + a one-line self-explanation naming the streak/sessions. Lives on history/detail views, **never** interrupts logging.

---

## 5. The signature moment — level-up takeover

The one place the app spends its boldness. When a logged set crosses an exercise into "Ready to progress" (per `progression-engine.md`), a **full-screen takeover** covers the session screen:

- Full-bleed gradient `--forest → --forest-deep`, paper-coloured text.
- A centred ring emblem (an upward chevron/arrow) with a faint concentric outer ring.
- Eyebrow "Ready to progress" · a Fraunces headline (skill: "You've earned the next level"; weighted: "Time to add weight").
- One factual sentence naming the justification ("3 clean sessions in a row at Straddle, every set on target.").
- A **rung-move chip**: `from → to` (e.g. Straddle → Full, or 12.5 kg → 15 kg).
- Primary action applies the progression ("Move up to Full" / "Bump to 15 kg"); a quiet text link declines ("Stay at Straddle for now"). At the top rung there's no chip target and no apply button, just "Continue".
- **Fires once** per crossing; never again until re-earned at the new level (engine §6).

**Motion (choreographed once, ~1.2s total):** the takeover fades/settles in (450ms) → the ring scales in and a gold ring **draws itself** around the arrow (700ms) → headline and reason rise in → the `from → to` chip animates across (from fades in, gold arrow slides, "to" slides in) → 10 small forest/gold particles burst outward **once** → the buttons appear. A two-note chime plays (if sound is on). Nothing loops. `prefers-reduced-motion` = a plain fade, no particles. This must stay clearly bigger than every other animation in the app.

---

## 5a. Motion system

Defined as CSS custom properties in `style.css`:

| Token | Value | Used for |
|---|---|---|
| `--dur-press` | 100ms | press feedback |
| `--dur-fast` | 200ms | small UI changes (check pop, chip, toggle, sheet close) |
| `--dur-screen` | 300ms | sheets opening, rest bar entering, exercise slide (280ms) |
| `--dur-celebrate` | 700ms | level-up only (ring draw, particles) |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | anything entering |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` | anything leaving |

Rules: animate only `transform` and `opacity` (plus the rest bar's drain); every animation respects `prefers-reduced-motion` (a global rule cuts durations to ~0; JS waits are skipped).

The catalogue: press feedback on every tappable · set logged → badge pops (scale .55→1.15→1) and the current-set glow settles onto the next row · rest bar slides up from the bottom, a thin bar drains as time passes, the last 3 seconds pulse gently, it slides away when done (plus a short vibration on Android — iPhone Safari has no vibration, so the sound cue is the signal there) · next exercise slides out left / in from right; jumping back reverses it · sheets slide up with a fading backdrop · tab changes cross-fade (150ms) · steppers tick · summary stats count up from 0 (600ms) and PR rows pop in staggered · after a finished workout, today's dot on the week strip fills in · the level-up (§5).

Plateau and regression get **none** of this — they're quiet nudges only. That contrast is the whole point.

---

## 6. Per-screen layout notes

Ordered by user flow. Each maps to a screen module in `architecture.md`.

**Onboarding (Flow 5) — `onboarding.js`**
- *Add to Home Screen (phones in the browser only, before Welcome):* same app mark and Fraunces title as Welcome, then the intro line; hero, steps card and hint sit at the **top** (not vertically centred) and the page scrolls normally at 360 px. The steps card (`install-guide.js`) is a `card` with an ordered list: each row has a 28 px round number badge (forest-soft fill, forest number, like the current set's number) and left-aligned text, 12 px between rows; the Share, ⋯ and Add to Home Screen icons sit inline at 18 px in ink after the word they show; Android's ⋮ is bold text. A `.note` hint sits under the card. At the bottom (thumb reach): **Install app** (primary, Android only when Chrome offers it), then **Continue in the browser** (ghost, never primary) and its note. No animation.
- *Welcome:* app mark (forest rounded square with a ring + upward arrow — the level-up emblem), Fraunces title and one line vertically centred; three buttons sit in the lower part of the screen (thumb reach): **Start with a sample** (primary), **Paste my own plan**, **Build my own** (ghost); below them, a quiet text button **Restore from a backup** (`btn-text`, forest, centred on its own row 10px below Build my own), which opens the Restore review with back "Back". Shown only when zero programs exist. **Build my own** opens the Program tab's New program form with the tab bar hidden; its Cancel returns here, Create program shows the tab bar. *Today with no days:* "This program has no days yet." then a primary **Add your first day** (plus icon) that opens the Program tab.
- *Pick a sample:* cards; the recommended one (3-Day Full Body) tagged "Recommended" with a forest border, the personal 4-day program tagged "Advanced". Each = name (Fraunces) + one-line description + "N days · N exercises a day". The sample review's sub-line reads "N workout days · Goal: N days a week. You can fine-tune anything later."
- *Review:* the chosen program's days as cards of exercise rows (mode-coloured icon square), every row tappable to edit; footer buttons "Looks good — start training" / "Edit before starting".

**Today (Flow 1) — `home.js`**
- Header: dated eyebrow, "Today" title, program name underneath, a **gear** (Settings) top-right.
- The **hero**: forest card, "Up next" eyebrow, day name in Fraunces, meta line, paper "Start workout" button ("Resume workout" if one is open). One faint decorative circle bleeding off the corner (the only ambient flourish in the app).
- **Week strip** card: Mon–Sun dots — done = filled forest, today = forest ring, future = faint outline. A "2 / 4 days" pill (forest fill once the goal is met) and "N weeks in a row at your goal".
- **Last workout** card: day name, human date, sets · exercises · kg.
- **Past workouts** card: one tappable list row after Last workout (also on the no-program and no-days screens), "Past workouts" / "See and fix any workout", chevron. Opens the Past workouts view.
- **No muscle group** card (only while an exercise is untagged): one tappable list row in a `card list-card` (same pattern as "Or pick another day", chevron on the right), "3 exercises have no muscle group" / "Tap to tag them" ("1 exercise has…" / "Tap to tag it"). Neutral colours only, no gold or clay. It opens the **Tag muscle groups** sheet (`muscle-tagging.js`): a sheet note, then one `check-item` per exercise (mode icon + name, then 7 muscle chips, none on until tapped), a `check-done` line "All tagged. Every exercise here has a muscle group now." just above the Done button once nothing in the list is untagged, and a **Done** button that's always there. Rows stay in the list after tagging so a mis-tap can be fixed; the scroll position is kept when it redraws. A failed write shows a notice sheet "Couldn't tag that exercise".
- "Or pick another day" list of the program's other days.
- Floating **timer** button (quick timer), above the tab bar and home indicator.

**Progress — `progress-screen.js`** (second tab; tab icon = a baseline with a rising line ending in an arrow head, same 1.8 stroke as the others)
- Order: "Progress" title → period chips → period line → tiles → days note → Past workouts link → three groups → muscle bars (+ Untagged note).
- **Period chips:** `chips range-chips` (as on Body), `role="group"`, "This week" · "Last 4 weeks", selected = `on`. Under them an `h-sub` line: "Since Monday" / "Since Mon 1 Dec".
- **Tiles:** the session summary's 2 × 2 `stat-grid` (`stat` / `stat-num` / `stat-label`), always all four, **no count-up**: "1 / 3" days trained / goal, sets logged, PRs, level-ups (singular at 1; 0 shows as 0). A `note` under the grid: "Days trained counts each day with a workout of 3 or more logged sets, the same as Today's week strip."
- **Past workouts link:** one `lrow tap` in a `card list-card`, "Past workouts" / "See and fix any workout", chevron (same as Today).
- **Groups:** in the order **Progressing · N**, **Stalled · N**, **Holding · N** (`section-label`, always shown). Each a `card list-card` of `lrow tap` rows: mode icon, name, an `--ink-sub` reason line in Exercise History's words, chevron. An empty group is a `note` under its heading, no card ("None right now. An exercise shows here when it's ready to move up or hits a PR." / "None. Nothing has stalled." / "None right now."). Holding, when it has rows, gets a `note.group-note` under its heading: "A clean session: every set at the planned weight or level, with the target reps or seconds." Last, only when some listed exercise was never logged, a **Not started yet · N** header (`.group-toggle`: section-label type, full width, ≥ 44px, chevron right when closed / down when open, `aria-expanded`), collapsed by default; open, the same `list-card` rows, reason line = the days that plan it. No motion. **Stalled stays quiet:** its rows look exactly like the others, no clay, no gold, no icon, no count in the tiles, no tab badge.
- **Sets per muscle group:** `section-label`, then one `card` of non-tappable `.mbar-row`s (flex, min height 32px, gap 10px): label (84px wide, 13px, 500, `--ink`; Untagged in `--ink-sub`), track (`flex: 1`, 8px high, pill radius, `--surface-sub`), fill (`--forest`, width = count / max, at least 4px when above 0, none at 0; Untagged fill `--line-strong`), count (min 28px, right-aligned, 13px, 600, tabular figures; `--ink-sub` at 0). Track and fill are `aria-hidden`, so the number carries the meaning without colour. Untagged is last, only when above 0, with a `note` under the card. A period with no sets shows a `note` instead of the card.
- **Colours:** forest only (selected chip, bar fill, active tab). No gold, no clay on this screen.
- **Motion:** none beyond the tab cross-fade (no count-up, bars don't grow).
- **Empty state** (nothing ever logged): title, an `empty-state` block ("Nothing to show yet." + what will appear after the first workout), then the Past workouts link. No chips, tiles, groups or bars.
- **Error:** notice sheet "Couldn't load your progress" and an `empty-state` line "Your progress couldn't be loaded. Your workouts are safe." under the title.

**Logging (Flow 2) — `session.js`** — the most-used screen; keep it calm and fast.
Three zones: a quiet **header**, a scrolling **middle**, and a **footer pinned to the thumb zone**. Nothing in the middle pushes the Log button around.
- **Header:** a small "⋯" button (sheet: **Finish workout** / **Leave and resume later**) and an "Exercise 3 of 9 ▾" pill that opens the **exercise list** sheet (each exercise with done / in progress / not started; tap to jump — exercises can be done out of order). No "End workout early" pill.
- **Middle, top to bottom:** first-workout tips card (only on a phone that has never logged a set, see below) → exercise name (Fraunces, full width, hyphenated words never split) → **"Last time · Sun 20 Dec  60 kg × 8, 8, 7"** (added weight: "+10 kg × 5, 5, 5") → target line → "Up next · …" → set rows → controls → "Add note" (opens a sheet; the note then shows as a chip) → quiet text buttons Skip set · Swap exercise.
- **First-workout tips card** (`.sess-hint`): the first thing in the middle on the exercise view and the skill-hold setup screen, only when the workout was opened on a phone with no logged set. A `--surface-sub` block (radius `--radius-md`, no border, no shadow; neutral on purpose, so it can't be mistaken for the forest-soft ready nudge or the "done" note). Top row: "First workout tips" eyebrow on the left, a forest `btn-text` **Got it** on the right (at least 48px tall). Then three 13px lines, each with an 18px moss icon (check, ladder, arrow up) and a bold lead word: "Log a set" (on the hold setup screen "Log a hold" instead), "Levels", "Moving up". The words are in `session.js`. `role="note"`. **No motion of its own:** it appears with the screen and Got it removes it at once (it moves with the body's usual slide when the exercise changes). Never on the hold countdown, hold or rest screens, the level-up or the summary.
- **Weighted controls:** a card with two stepper rows — Weight (step = the exercise's increment) and Reps. Sets are pre-filled from the same set number last time (never below the day's current target), so logging is usually **one tap** on Log; adjusting is +1 tap → **≤2-tap target holds.**
- **Bodyweight-progression:** level **chips** (eyebrow "Level") + a reps stepper in the same card.
- **Skill-hold:** setup card (level chips if the ladder has more than one level, hold-time and rest steppers, sound toggle) with a **Start holds** footer button → 5s "get ready…" countdown (with **Skip this set**) → **countdown dial** that logs the set by itself at the target time, with a clay "Stop hold" to end early → rest bar with "How did that hold feel?" quality chips → next hold. Skip set and Swap exercise are on the setup screen too.
- **Footer:** the **rest bar** (forest-deep, "REST 1:12", −15 / +15 / Skip, a thin draining bar) sits directly above the **Log set** button (56px). When a finished exercise is shown, the footer button becomes "Next exercise ›".
- **Finishing:** "Finish workout" marks any unlogged sets as skipped (after a confirm sheet saying how many). A workout untouched for 12 hours is treated as finished automatically.
- **Swap sheet:** search field + library list with mode icons; picking one re-targets not-yet-logged sets; explanatory subline that the program is untouched.
- **Session complete:** a pale forest check badge (pops in), "Session complete" eyebrow, day name in Fraunces, date + duration; a 2-column stat grid counting up: row 1 "sets logged" | "of N on target"; then, only when kg > 0, a wide "kg total volume" tile with ▲/▼ vs last time on this day inline after the label; then "bodyweight reps" and "seconds held" (plain seconds) side by side, reps first, each only when above 0, and a lone one goes wide (no ▲/▼ on these). Existing `stat` / `stat-wide` classes only. **Personal records** card in gold-text with pills popping in: "PR", or one gold "Level-up" pill in its place (never both) for a PR on a harder rung than ever; added weight reads "+12.5 kg × 5"; "Better than last time" list; "Back to Today". No emoji.

**Level-up (Flow 3)** — the takeover in §5, plus a **Progression notes** area on the history side for the quiet plateau/regression nudges.

**History & body (Flow 4) — `exercise-history.js`, `past-workouts.js`, `set-editor.js`, `body.js`**
- *Exercise detail / history:* back (names whoever opened it: "Exercises", or "Progress" from the Progress tab), mode icon + title, mode line; a **Progression** card at the top with one line per workout day (ready = forest-soft with "Move to …" button; plateau/regression = clay tint; building = neutral, "2 of 3 clean sessions at 60 kg"); Best pill (gold) + session count; a **best-set-per-session sparkline** card (forest line, gold end dot); "Past sessions" grouped by session ("Sun 20 Dec · Pull A — 60 kg × 8, 8, 7", or "+10 kg × 4, 3, 4, 3" when that session's plan says added weight; PR pill if it set a best at the time, a gold "Level-up" pill instead when that best was on a harder rung than ever), tap to expand and edit individual sets; "Edit exercise" at the bottom.
- *Past workouts* (full-screen, back names and returns to whoever opened it: "Today" or "Progress"): title, "N workouts · tap one to see and fix its sets", one card of rows, newest first: "Sun 20 Dec · Lower" / "6 of 9 sets logged", then a wrapping pill line: gold "2 PRs" / "Level-up", forest-soft "In progress", outline "Closed automatically", "Doesn't count · under 3 sets", "Nothing logged". Empty: "No workouts yet…". *Workout detail:* back "Past workouts", day name, date · sets logged, the same pills with a one-line reason each, then per exercise a section label (gold PR / Level-up pill when set) and a card of `hist-set` rows (value, "Skipped", or "Not logged"; swapped sets name their exercise), tap to edit with the shared edit page. "Delete this workout" (clay text) only when nothing was logged.
- *Edit past set* (shared page, `set-editor.js`, used by Exercise History and Past workouts; the back button names the exercise or, from Past workouts, the day): the sub-line under "Edit set" is the workout's date, followed by " · Skipped" on a skipped set (cleared sets too) or " · Not logged" on a set that was never logged or skipped ("Tue 30 Dec · Skipped"); fields (weight/reps, with the weight labelled "Added weight (kg)" on an added-weight set, or rung + reps/duration + quality), note; when the set's level is no longer in the ladder, the Level select gets one extra first option, the set's level followed by "(removed)" (e.g. "Hard (removed)"), already chosen, before the ladder's levels (its value is the bare level name, so Save keeps it; no extra note or style), "Mark skipped" / "Mark not skipped" outline pill and "Clear set" pill (danger outline), a warning note that the edit may change the progression note; "Save changes". Clear asks in a confirm sheet (danger button); if it fails, a notice sheet "Couldn't clear that set" (Save changes: "Couldn't save that set"; Mark skipped / not skipped: "Couldn't update that set"; the page stays open). On a set that was never logged, the warning note reads "This set wasn't logged. To log it, type what you did and tap Save changes; this may change the progression note. To leave it out, tap Mark skipped." and Clear set's confirm says it was never logged. On a cleared set the pill row is left out entirely (no "Mark not skipped", no "Clear set"): fields, note, the note "This set was cleared. To log it again, type what you did and tap Save changes.", then "Save changes". Edits re-feed the engine.
- *Body trends:* 1M/3M/6M/1Y chips, a bodyweight card (big Fraunces current value, trend line "▼ 1.2 kg over 3 weeks", sparkline), a measurements card (5 rows with a short how-to-measure hint, value + delta), "+ Log today's measurements", history with human dates.
- *Log measurements:* bodyweight + a 2-column grid of: Upper arm, Chest, Waist (narrowest point), Belly (at the navel), Thigh. (Labels only — stored field names are unchanged.) One entry per calendar date.
- *Settings* (gear on Today, back → Today): sub-line "Your data lives only on this phone, in this app." **Home Screen** (only in a phone browser, not in the Home Screen app or on a computer) — one soft-button card **Add to Home Screen** (note: "Shows how to put Gym Tracker on your Home Screen, so it opens full screen like an app."), opening a sheet titled "Add to Home Screen": the install steps card and hint from the first-run step (on Android the primary Install app button sits under the card when Chrome offers it), no mark, title, intro or Continue; on iPhone a "Moving what's here" section label, a `.sheet-note` on how to move workouts into the Home Screen app, and a soft **Download a full backup** button; last, a full-width soft **Done**. No new motion (the usual sheet slide). **Backup** — three soft-button cards in this order: Download a full backup (note: "Saves everything on this phone as one file that you can restore later."), Restore from a backup (opens the file picker; note: "Replaces everything on this phone with a backup file. You'll see what's in the file before anything changes."), Export data (CSV); **Library** — Check my library (note: "Finds exercises with no muscle group, and bodyweight exercises saved as "Weighted". Opening it changes nothing."); **Danger zone** — Erase all my data (clay ghost button; confirm sheet + type ERASE; note ends "Download a full backup first if you want to keep it."). Each action is a card with a one-line note under the button. A refused backup file gets one notice sheet saying what was wrong and "Nothing was changed." Last, below Danger zone, the version line (`.app-version`: 12px, `--ink-sub`, centred, 24px above), e.g. "Beta 2 · 1 Jan 2027", then the storage line (same style, `.storage-line`, 4px above, filled in a moment after the page draws): "This browser keeps your data on this phone." or, in a browser tab the browser hasn't agreed to keep, the clear-data warning; empty otherwise.
- *Restore review* (shared page `restore.js`, after a valid file is picked from Settings → Restore from a backup, back "Settings" → Settings, or from the welcome screen's Restore from a backup, back "Back" → the welcome screen): title "Restore a backup", sub-line "Check this is the right file. Nothing changes until you confirm." Section "In the file": a card of `check-line` rows Saved (human date "at" HH:MM, or "Unknown"), Active program (or "None"), Programs, Days, Exercises, Workouts, Logged sets, Measurements, Ladder presets. Section "On this phone now": the same rows in the same order, without Saved; 0 shows as "0". Two stacked cards, not side by side. Then a full-width clay `warn-note` that everything is replaced and nothing is merged (with an extra sentence when the file has no programs: the app opens on the welcome screen afterwards). Section "Restore": when the phone has data, a card with soft **1. Back up this phone first** (after the download: "Back up this phone again", note "✓ Saved as **<file>**. Check it's in your Files / Downloads before replacing.") and clay ghost **2. Replace everything on this phone** (faded/disabled until the phone is backed up on this review; note "You'll type RESTORE to confirm."); when the phone is empty, one clay ghost **Restore this backup** with a note that there's nothing to back up first (a phone with only the untouched starter list counts as empty and gets its own note: it only has the starter exercises every new phone comes with, so there's nothing of yours to back up first). Replace opens a danger confirm sheet "Replace everything on this phone?" naming the saved date and the file's programs, workouts and logged sets, requiring RESTORE, button "Replace everything". Success: notice "Backup restored", the app reloads when it closes. Failure: notice "Couldn't restore the backup", the page stays.
- *Library check* (from Settings): sub-line "N exercises on this device. Nothing changes until you tap a button." First section (under the "Converted …" done note, when there is one) "No muscle group · N": a card with a soft **Tag muscle groups** button (opens the Today tagging sheet; the page redraws when it closes) and the note "Sets each exercise's main muscle. Logged sets aren't changed.", or "None — every exercise has a muscle group." with no button. Then preview sections "Would be converted · N" (one card per exercise: Now / Becomes / Ladder / per-day target change / History, with a warning line if sets had added weight), "Convert" card with **1. Download a backup** then **2. Convert** (disabled until the backup is saved), "Maybe bodyweight" (note: leaving them is fine, how to change one, and that the mode locks once sets are logged), "Already bodyweight" (mode name per row, note "Already set up as bodyweight exercises, so there's nothing to convert."). After converting, a done note names the backup file.

**Quick timer (Flow 8) — `quick-timer.js`** (renders into the session section; tab bar hidden)
- *Setup:* "Close timer" back link, title, one-line explanation, an optional label field ("What are you timing?"), steppers for Sets / Hold time / Rest between, sound toggle, **Start** in the thumb zone.
- *Running:* same dial and rest bar as the skill-hold flow (5 s countdown → hold → rest with −15 / +15 / Skip), clay "Stop early".
- *Done:* **Do another round** / **Back to Today**. Nothing is saved.

**Import from text (Flow 6) — `plan-import-screen.js`** (inside the Program tab, or the onboarding section)
- *Paste your plan:* a large text box, **Paste** / **Clear** soft buttons, then a full-width soft **Copy instructions for an AI chat** (no icon, in its own `btn-row`, so the usual 10 px gap below Paste / Clear) with a one-line `.note` under it ("Plan written another way? Paste these instructions and your plan into any AI chat, then copy its answer into the box above."), a collapsible "Show the format" (rule bullets, the Load one listing `BW – Tuck` "(bodyweight at a level)", a tip pointing at **Copy my plan as text** on the Program tab, and a last bullet "Plan written another way? Use **Copy instructions for an AI chat** above.") with an example and **Copy example**, primary **Read my plan** (disabled while empty). Copy instructions confirms with a notice sheet "Instructions copied"; when the browser refuses the clipboard it opens the same "Copy it by hand" sheet as Copy my plan as text (see *Program* below), with the label "Instructions for the AI chat" and the whole instructions in the box. Read my plan on the pasted instructions shows the notice "That's the AI instructions". No new class, no `style.css` change, no new motion.
- *Check your plan:* program name and "Days per week" goal fields; **questions pinned at the top**, each a card with its controls (combo line → **Split into 2** / **Keep as one**; unknown weight → kg field + **Set** / "Fill in at the first session"; ladder level → level chips; unreadable rest → **Use the default rest**); then each day with an editable name and its exercise rows (mode icon, name, target text, tag **Matches your library** or **New · <Muscle>** / **New · Pick muscle** inside the same tag; a "Pick muscle" row gets no gold question bar). Unreadable lines are red with the original text and **Edit line** / **Skip line**. Tapping an exercise opens a sheet: rename, mode chips (locked for a library match), a **Muscle** field below Mode with the 7 muscle chips (the current one on; disabled for a library match, with its own muscle on and the hint that it keeps it) and a hint ("Main muscle worked. Applies to every line with this name." / "Not sure? Leave it. The exercise still saves, and you can tag it later."), **Done** / **Leave out of the plan**. Footer **Save as new program**, disabled until every question is answered.

**Supporting — `programs.js`, `workouts.js`, `exercises.js`, `presets.js`**
- *Program:* "Active program" eyebrow, name, "Started … · Goal: N days a week", then, while no day has an exercise, a **Next steps** card (`.card.next-steps`: "Next steps" eyebrow, a numbered list of three 13.5px lines, the button names in bold; no motion; with no days it takes the place of the old "No days yet" line), days as a tappable list (letter-badge, exercise count), "+ Add a day", soft **Import a new program from text**, directly below it a full-width soft **Copy my plan as text** (no icon; the usual 10 px gap) with a one-line `.note` under it ("Copies your days and exercises as text, to keep in Notes, send to a friend, or paste back in with Import."), then (only when there are inactive programs) an **Other programs** section label and a list card of non-tappable rows (no badge, no chevron: name, "Started … · N days") each with a small soft **Make active** button. No placeholder for unbuilt features (the "Revise program · Soon" card was removed). With no program: **Create a program** / **Import from text** (no copy button). Copy my plan as text confirms with a notice sheet "Plan copied" (or "Nothing to copy" / "Couldn't copy your plan"); when the browser refuses the clipboard it opens the sheet "Copy it by hand": a `.sheet-msg`, a `.field` with the label "Your plan" and a read-only paste-box textarea (`.pi-text`, 10 rows) holding the whole text, a `.sheet-note`, and a primary **Done**. Touches that start in the box don't drag the sheet closed. The sheet is shared (`copyTextOrShow` in `ui.js`) with the import paste screen's Copy instructions for an AI chat. No new motion (the usual sheet slide), no `style.css` change.
- *Day editor:* back → Program, day-name field, exercise rows (mode icon, name, target text, rest) with ↑ / ↓ / ✕, **Add exercise** (search the library), **Delete this day** (clay text). Tapping a row opens the target form: Sets, then per mode Reps + Weight (kg) / Target level + Reps / Target level + Duration, optional "Top of rep range", Rest (seconds, placeholder "Default (2:00)"); Cancel / **Add to day** or **Save changes**.
- *Exercise library:* search field (name or level name; a row found by a level reads "<mode> · Level: <level>" in its second line, also in the day editor's picker and the Swap sheet; with no match, New exercise starts with the search text as the name), mode filter chips (All / Weighted / Ladder / Skill-hold), list with a **mode icon** per row, then **New exercise** (primary) and **Add common exercises** (soft, no icon), always shown. The whole row opens the exercise's detail/history; no delete on the list. Add common exercises opens a confirm sheet (not danger) whose message starts with the names it will add (all of them up to 10, otherwise the first 8 and "and N more").
- *New/edit exercise:* name field, **mode chips** (locked once the exercise has been in a workout, with a note saying why), **Primary muscle** select (all modes; a new or untagged exercise gets an empty first choice "Pick muscle", selected), then mode-driven fields — weighted shows the weight increment; ladder/skill-hold show a **level editor**, labelled "Levels (easiest → hardest)" (type levels, + Add level, "Or load a preset", "Save this ladder as a preset"). Saving a new mode on an exercise that is planned in a day opens a confirm sheet (not danger) "Change {exercise} to {new mode}?" naming the days and the new starting target (**Change mode** / **Cancel**; Cancel keeps the form as typed); a failure shows the notice "Couldn't save the exercise". "Delete exercise" (clay text button) lives here; blocked with an explanation when in use, otherwise confirmed in a sheet.

---

## 7. Quality floor (non-negotiable)

- Responsive down to a 360px phone; the mockups are phone-first — this app is only ever used on a phone.
- Tap targets ≥ 44px; ≥ 48px on the logging screen.
- iPhone: `viewport-fit=cover`; tab bar, sheets, the session footer and the timer button pad for `env(safe-area-inset-bottom)`; app height uses `100dvh` (fallback `100vh`).
- A global `[hidden] { display:none !important }` so class styles can never un-hide something.
- Visible keyboard focus states; `prefers-reduced-motion` respected everywhere (see §5a).
- All colour pairings meet WCAG AA for text (forest on paper, paper on forest both pass).
- No CDN at runtime — self-host fonts so the offline-first promise holds.
- Icons are simple line icons (1.6–1.8 stroke), inherit `currentColor`; no icon library dependency required.
