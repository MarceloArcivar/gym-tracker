# Design Spec — Personal Gym Tracker

> Companion to `mockups.html` (the visual reference) and the `/docs` build spec. This file defines the **design system** and **per-screen layout** so the UI can be built exactly. Where this file and the mockup differ, the mockup is the visual source of truth; this file is the implementation detail. Build the design as its own concern *within* the phases in `BUILD-SPEC.md` — don't treat design as a separate phase.

---

## 1. Design direction

**Calm, organic, light.** The app is quiet and out of the way 99% of the time — logging is fast and undecorated — and goes deliberately big for exactly one thing: the level-up moment. That restraint is the design. Do not add decoration, gradients, or motion elsewhere that competes with it. "Quiet" means *small and fast*, not *none*: every tap gets feedback and screens move, but only the level-up is loud (see §5a).

- **Feel:** earthy, soft, unhurried. Warm green-tinted paper, generous whitespace, rounded shapes.
- **Accent:** deep forest green is the *only* accent — primary buttons, active tab, "current set" highlight, active chips. Never introduce a second bright accent.
- **Microcopy:** neutral and factual everywhere ("Log set", "Set logged", "Ready to progress") — *except* the level-up takeover, which is allowed a warmer, earned line ("You've earned the next rung").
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
- **Eyebrow:** Inter 700, 11px, uppercase, letter-spacing `0.12em`, colour `--moss`. Used for small section labels ("This week", "Rung", "Ready to progress").
- Self-host both (no runtime CDN dependency) to keep the app offline-first.

Type scale (px): screen title 25 · hero day 26 · celebration headline 30 · big number 24–34 · body 13–15 · label/eyebrow 11–12.

---

## 4. Core components

**Button** — pill (`border-radius:999px`), full-width by default, 15px/600, min height 52px (44px for `btn-small`). Primary = forest bg, paper text. Ghost = transparent, forest border+text. Soft = `--forest-soft` bg, forest text. Text button = forest text, no fill (quiet secondary actions like Skip set / Swap / Add note). Danger = clay.

**Every tappable has a pressed state** (scale ≈ .96–.99 plus a slightly darker fill, 100ms) and a visible `:focus-visible` ring (2px forest, 2px offset). The grey iOS tap flash is turned off.

**Tap targets:** ≥ 44×44 everywhere; ≥ 48 on the logging screen (stepper buttons 48, Log button 56, rest controls 48).

**Card** — `--surface`, 1px `--line`, `--radius-md`, `--shadow`, 16px padding.

**Pill / tag** — small rounded label. Default = forest-soft fill. `pill-gold` for PR. `pill-line` for neutral outline tags.

**Chip (selectable)** — rounded, 1px line when off; forest fill + paper text when on. Used for rungs, quality, mode, filters.

**Stepper** — `--surface-sub` track, two round 48px paper buttons (− / +) flanking a big Fraunces number. For weight (step = the exercise's increment), reps, hold and rest times. The number itself is typeable. On change the number "ticks" (small vertical slide).

**Set row** — the logging primitive. A rounded rectangle with a set-number badge and the value(s). (The old right-hand check circle was removed, decided 2026-12-21: the badge already shows done-ness and a second tap target next to logging invited mis-taps.)
- *Current set:* 1.5px forest border + a 3px `--forest-soft` outer glow (`box-shadow:0 0 0 3px var(--forest-soft)`).
- *Done:* the number badge becomes a filled forest ✓; values in `--ink-sub` (no opacity). Tap a done row to correct it (or mark it not done) in a sheet.
- *Skipped:* dashed outline, italic "Skipped · Tap to undo".
- *Upcoming:* muted values (`--ink-sub`).

**Bottom sheet** — slides up over a dimmed backdrop (`rgba(31,44,36,.38)`), paper background, 26px top corners, grab handle, Fraunces title. Closes on backdrop tap, Escape, or a downward swipe. Used for: exercise jump list, workout menu, swap, note, correct-a-set, and every confirmation.

**Confirm sheet** — replaces native `confirm()`. Says what will be lost in plain words; destructive confirm button is clay; Cancel is soft. Erase-all also requires typing ERASE.

**Notice sheet** — replaces native `alert()` for errors. Plain-words title + one-line message saying what did or didn't change, single OK button. Technical detail goes to `console.error` only — never shown.

**Mode icon** — a 40px rounded square used wherever an exercise is listed: dumbbell on forest-soft (weighted), ladder on gold-soft with gold-text (bodyweight ladder), timer on surface-sub with moss (skill-hold).

**Bottom tab bar** — 4 tabs (Today · Program · Exercises · Body), 62px + the iPhone home-indicator inset, surface bg, top hairline. Each tab = 24px line icon + 11.5px label. Active tab = forest, bold label, icon stroke thickens 1.6 → 2.4. Hidden during onboarding, the live session and the quick timer.

**Quiet nudge** — a rounded inline block. `ready` variant = forest-soft/forest; `plateau` & `regression` variant = clay tint (`#F1E7DF`) / clay. Always carries an icon + a one-line self-explanation naming the streak/sessions. Lives on history/detail views, **never** interrupts logging.

---

## 5. The signature moment — level-up takeover

The one place the app spends its boldness. When a logged set crosses an exercise into "Ready to progress" (per `progression-engine.md`), a **full-screen takeover** covers the session screen:

- Full-bleed gradient `--forest → --forest-deep`, paper-coloured text.
- A centred ring emblem (an upward chevron/arrow) with a faint concentric outer ring.
- Eyebrow "Ready to progress" · a Fraunces headline (skill: "You've earned the next rung"; weighted: "Time to add weight").
- One factual sentence naming the justification ("Five clean sessions at Straddle, every set on target").
- A **rung-move chip**: `from → to` (e.g. Straddle → Full, or 12.5 kg → 15 kg).
- Primary action applies the progression ("Move up to Full" / "Bump to 15 kg"); a quiet text link declines ("Stay at Straddle for now").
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
- *Welcome:* app mark (forest rounded square with a ring + upward arrow — the level-up emblem), Fraunces title and one line vertically centred; the two buttons sit in the lower part of the screen (thumb reach). Shown only when zero programs exist.
- *Pick a sample:* cards; the recommended one (3-Day Full Body) tagged "Recommended" with a forest border, the personal 4-day program tagged "Advanced". Each = name (Fraunces) + one-line description + "N days · N exercises a day".
- *Review:* the chosen program's days as cards of exercise rows (mode-coloured icon square), every row tappable to edit; footer buttons "Looks good — start training" / "Edit before starting".

**Today (Flow 1) — `home.js`**
- Header: dated eyebrow, "Today" title, program name underneath, a **gear** (Settings) top-right.
- The **hero**: forest card, "Up next" eyebrow, day name in Fraunces, meta line, paper "Start workout" button ("Resume workout" if one is open). One faint decorative circle bleeding off the corner (the only ambient flourish in the app).
- **Week strip** card: Mon–Sun dots — done = filled forest, today = forest ring, future = faint outline. A "2 / 4 sessions" pill (forest fill once the goal is met) and "N weeks in a row at your goal".
- **Last workout** card: day name, human date, sets · exercises · kg.
- "Or pick another day" list of the program's other days.
- Floating **timer** button (quick timer), above the tab bar and home indicator.

**Logging (Flow 2) — `session.js`** — the most-used screen; keep it calm and fast.
Three zones: a quiet **header**, a scrolling **middle**, and a **footer pinned to the thumb zone**. Nothing in the middle pushes the Log button around.
- **Header:** a small "⋯" button (sheet: **Finish workout** / **Leave and resume later**) and an "Exercise 3 of 9 ▾" pill that opens the **exercise list** sheet (each exercise with done / in progress / not started; tap to jump — exercises can be done out of order). No "End workout early" pill.
- **Middle, top to bottom:** exercise name (Fraunces, full width, hyphenated words never split) → **"Last time · Sun 20 Dec  60 kg × 8, 8, 7"** → target line → "Up next · …" → set rows → controls → "Add note" (opens a sheet; the note then shows as a chip) → quiet text buttons Skip set · Swap exercise.
- **Weighted controls:** a card with two stepper rows — Weight (step = the exercise's increment) and Reps. Sets are pre-filled from the same set number last time (never below the day's current target), so logging is usually **one tap** on Log; adjusting is +1 tap → **≤2-tap target holds.**
- **Bodyweight-progression:** rung **chips** + a reps stepper in the same card.
- **Skill-hold:** setup card (rung chips if the ladder has more than one rung, hold-time and rest steppers, sound toggle) → 5s countdown (with **Skip this set**) → **stopwatch dial** with a clay "Stop hold" → rest with quality chips. Skip set is available on the setup screen too.
- **Footer:** the **rest bar** (forest-deep, "REST 1:12", −15 / +15 / Skip, a thin draining bar) sits directly above the **Log set** button (56px). When a finished exercise is shown, the footer button becomes "Next exercise ›".
- **Finishing:** "Finish workout" marks any unlogged sets as skipped (after a confirm sheet saying how many). A workout untouched for 12 hours is treated as finished automatically.
- **Swap sheet:** search field + library list with mode icons; picking one re-targets not-yet-logged sets; explanatory subline that the program is untouched.
- **Session complete:** a pale forest check badge (pops in), "Session complete" eyebrow, day name in Fraunces, date + duration; a stat grid (sets logged, on target, total volume with ▲/▼ vs last time on this day) counting up; **Personal records** card in gold-text with PR pills popping in; "Better than last time" list; "Back to Today". No emoji.

**Level-up (Flow 3)** — the takeover in §5, plus a **Progression notes** area on the history side for the quiet plateau/regression nudges.

**History & body (Flow 4) — `exercise-history.js`, `body.js`**
- *Exercise detail / history:* back, mode icon + title, mode line; a **Progression** card at the top with one line per workout day (ready = forest-soft with "Move to …" button; plateau/regression = clay tint; building = neutral, "2 of 3 clean sessions at 60 kg"); Best pill (gold) + session count; a **best-set-per-session sparkline** card (forest line, gold end dot); "Past sessions" grouped by session ("Sun 20 Dec · Pull A — 10 kg × 4, 3, 4, 3", PR pill if it set a best at the time), tap to expand and edit individual sets; "Edit exercise" at the bottom.
- *Edit past set:* fields (weight/reps, or rung + reps/duration), note, "Mark skipped" / "Delete set" outline pills, a clay-tint warning that the edit may change the progression note; "Save changes". Delete asks in a confirm sheet. Edits re-feed the engine.
- *Body trends:* 1M/3M/6M/1Y chips, a bodyweight card (big Fraunces current value, trend line "▼ 1.2 kg over 3 weeks", sparkline), a measurements card (5 rows with a short how-to-measure hint, value + delta), "+ Log today's measurements", history with human dates.
- *Log measurements:* bodyweight + a 2-column grid of: Upper arm, Chest, Waist (narrowest point), Belly (at the navel), Thigh. (Labels only — stored field names are unchanged.) One entry per calendar date.
- *Settings* (gear on Today): Backup — Export data (CSV); Danger zone — Erase all my data (confirm sheet + type ERASE).

**Supporting — `programs.js`, `workouts.js`, `exercises.js`, `presets.js`**
- *Program:* active program header, days as a tappable list (letter-badge, exercise count), "+ Add a day", and the **deferred "Revise program"** card shown at ~55% opacity with a "Soon" tag (visible but disabled — matches the deferred decision).
- *Exercise library:* search field, mode filter chips (All / Weighted / Ladder / Skill-hold), list with a **mode icon** per row. The whole row opens the exercise's detail/history — no delete on the list.
- *New/edit exercise:* name field, **mode chips** (locked once the exercise has logged sets, with a note saying why), then mode-driven fields — weighted shows primary muscle + weight increment; ladder/skill-hold swap that block for a **rung ladder editor** (load a preset or type rungs). "Delete exercise" (clay text button) lives here; blocked with an explanation when in use, otherwise confirmed in a sheet.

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
