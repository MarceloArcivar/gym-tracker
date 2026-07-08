# Design Spec — Personal Gym Tracker

> Companion to `mockups.html` (the visual reference) and the `/docs` build spec. This file defines the **design system** and **per-screen layout** so the UI can be built exactly. Where this file and the mockup differ, the mockup is the visual source of truth; this file is the implementation detail. Build the design as its own concern *within* the phases in `BUILD-SPEC.md` — don't treat design as a separate phase.

---

## 1. Design direction

**Calm, organic, light.** The app is quiet and out of the way 99% of the time — logging is fast and undecorated — and goes deliberately big for exactly one thing: the level-up moment. That restraint is the design. Do not add decoration, gradients, or motion elsewhere that competes with it.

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
  --gold:#B98A3C;        /* PR / earned markers — sparingly */
  --clay:#9C5B49;        /* quiet caution: plateau, regression, "stop hold" */
  --radius-lg:26px; --radius-md:18px; --radius-sm:12px;
  --shadow:0 1px 2px rgba(31,44,36,.04), 0 6px 20px rgba(31,44,36,.06);
}
```

**Colour rules:** gold and clay are *semantic only* — gold = a personal best / earned; clay = a gentle caution (plateau, regression, a destructive-ish action like "stop hold"). Never use them decoratively. Everything else is forest / neutrals.

---

## 3. Typography

- **Display / headings:** **Fraunces** (serif), weight 600, tight tracking (`-0.02em`). Used with restraint — screen titles, hero day name, the celebration line, big numbers (bodyweight, stopwatch). This is the app's character; don't set body text in it.
- **Body / UI:** **Inter**, 400–700. All labels, buttons, list rows, values.
- **Eyebrow:** Inter 700, 11px, uppercase, letter-spacing `0.12em`, colour `--moss`. Used for small section labels ("This week", "Rung", "Ready to progress").
- Self-host both (no runtime CDN dependency) to keep the app offline-first.

Type scale (px): screen title 25 · hero day 26 · celebration headline 30 · big number 24–34 · body 13–15 · label/eyebrow 11–12.

---

## 4. Core components

**Button** — pill (`border-radius:999px`), full-width by default, 15px/600. Primary = forest bg, paper text. Ghost = transparent, forest border+text. Soft = `--forest-soft` bg, forest text (secondary actions like Skip / Swap).

**Card** — `--surface`, 1px `--line`, `--radius-md`, `--shadow`, 16px padding.

**Pill / tag** — small rounded label. Default = forest-soft fill. `pill-gold` for PR. `pill-line` for neutral outline tags.

**Chip (selectable)** — rounded, 1px line when off; forest fill + paper text when on. Used for rungs, quality, mode, filters.

**Stepper** — forest-soft track, two round paper buttons (− / +) flanking a big Fraunces number. For reps.

**Set row** — the logging primitive. A rounded rectangle with a set-number badge, the value(s), and a check circle at the right.
- *Current set:* 1.5px forest border + a 3px `--forest-soft` outer glow (`box-shadow:0 0 0 3px var(--forest-soft)`).
- *Done:* filled forest number badge, filled forest check, whole row at 60% opacity.
- *Upcoming:* muted values (`--ink-sub`).

**Bottom tab bar** — 4 tabs (Today · Program · Exercises · Body), 62px, surface bg, top hairline. Active tab = forest, line-icon stroke thickens.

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

**Motion:** a single gentle entrance — fade + slight upward settle over ~450ms, and a soft one-time scale-in on the ring. Respect `prefers-reduced-motion` (cut to a plain fade). No looping animation, no confetti spam — the calm makes it feel earned, not gamified.

Plateau and regression get **none** of this — they're quiet nudges only. That contrast is the whole point.

---

## 6. Per-screen layout notes

Ordered by user flow. Each maps to a screen module in `architecture.md`.

**Onboarding (Flow 5) — `onboarding.js`**
- *Welcome:* centred; app mark, Fraunces title, two stacked buttons (primary "Start with a sample", ghost "Build my own"). Shown only when zero programs exist.
- *Pick a sample:* three cards, first tagged "Recommended" with a forest border. Each = program name (Fraunces) + one-line description.
- *Review:* the chosen program's days as cards of exercise rows (mode-coloured icon square), every row tappable to edit; footer buttons "Looks good — start training" / "Edit before starting".

**Today (Flow 1) — `home.js`**
- Small dated eyebrow, then the **hero**: forest card, "Up next" eyebrow, day name in Fraunces, meta line, paper "Start workout" button. One faint decorative circle bleeding off the corner (the only ambient flourish in the app).
- **Week strip** card: 7 day dots vs. weekly goal — done = filled forest, today = forest ring, future = empty. A "3 of 4 goal" outline pill.
- "Or pick another day" list of the program's other days.

**Logging (Flow 2) — `session.js`** — the most-used screen; keep it calm and fast.
- Header: exercise name (Fraunces) + "Exercise i/N" counter, then a target/last-time subline.
- Set rows per the component spec; the current one highlighted.
- **Weighted:** weight & reps editable inline in the current row (tap a value → number pad). "Log set" is one tap and advances → **≤2-tap logging target must hold.**
- **Bodyweight-progression:** below the rows, a panel with rung **chips** + a rep **stepper**.
- **Skill-hold:** a **stopwatch dial** (Fraunces time in the centre, forest progress arc) with a clay "Stop hold" button, plus quality chips (Clean / Wobbly / Wall touch).
- Secondary actions as soft buttons: Skip set, Swap exercise. Per-set note field available.
- **Rest pill:** after a weighted set, a dark forest-deep pill pinned near the top ("Rest · 1:12 · Skip"), dismissible, ephemeral.
- **Swap sheet:** search field + library list; picking one re-targets not-yet-logged sets; explanatory subline that the template is untouched.
- **Session complete:** centred summary — 🎉, Fraunces title, a small stats card (volume, sets at/above target, any PR in gold), "Back to Today".

**Level-up (Flow 3)** — the takeover in §5, plus a **Progression notes** area on the history side for the quiet plateau/regression nudges.

**History & body (Flow 4) — `exercise-history.js`, `body.js`**
- *Exercise history:* title, PR pill (gold) + current ladder pill, a **top-set sparkline** card (forest line, gold end dot), then "Past sessions · tap to edit" list. Current progression nudge shows here.
- *Edit past set:* two fields (weight/reps, or rung + reps/duration), note, "Mark skipped"/"Delete" outline pills, and a forest-soft note warning the edit may change the nudge; "Save changes". Edits re-feed the engine.
- *Body trends:* a 1M/3M/6M/1Y **segmented control**, a bodyweight card (outline pill trend summary, sparkline, big Fraunces current value), a measurements card (5 rows, each with value + moss delta; drops shown in clay), "+ Log today's measurements".
- *Log measurements:* bodyweight field + a 2-column grid of the 5 measurement fields; one entry per calendar date (re-opening a logged date edits it); "Save today".

**Supporting — `programs.js`, `workouts.js`, `exercises.js`, `presets.js`**
- *Program:* active program header, days as a tappable list (letter-badge, exercise count), "+ Add a day", and the **deferred "Revise program"** card shown at ~55% opacity with a "Soon" tag (visible but disabled — matches the deferred decision).
- *Exercise library:* search field, mode filter chips (All / Weighted / Progression / Skill), list with a **mode-coloured icon square** per row (W = forest-soft, S/ladder = gold-tint, H/skill = forest-tint), "⋯" menu (View history / Edit / Merge / Delete). "+ New exercise".
- *New/edit exercise:* name field, **mode chips**, then mode-driven fields — weighted shows primary muscle + weight increment; progression/skill-hold swap that block for a **rung ladder editor** (load from a `--forest-soft` preset or type rungs). Deletion blocked (with an explanation) when in use.

---

## 7. Quality floor (non-negotiable)

- Responsive down to a 360px phone; the mockups are phone-first — this app is only ever used on a phone.
- Tap targets ≥ 44px; big, thumb-friendly controls on the logging screen.
- Visible keyboard focus states; `prefers-reduced-motion` respected (kills the takeover motion).
- All colour pairings meet WCAG AA for text (forest on paper, paper on forest both pass).
- No CDN at runtime — self-host fonts so the offline-first promise holds.
- Icons are simple line icons (1.6–1.8 stroke), inherit `currentColor`; no icon library dependency required.
