# UX review — switch-program

## Required changes (the builder must do these)
None. The plan breaks no written rule and creates no real usability problem. The layout reuses existing classes, and **no new `style.css` class is needed**, so `programs.js` stays the only app file.

How the builder should apply the plan, so the result matches the design system (all of this fits inside Steps 1–3):
- **Section label (Step 1):** use `<div class="section-label">`, the same heading style as "Or pick another day" on Today and "Backup" / "Library" in Settings. Do not use `eyebrow`: on this screen the eyebrow is "Active program", and a second eyebrow would look like a second header.
- **Order on screen (Step 1):** "Import a new program from text" button → section label → `card list-card` with the rows → "Revise program" soon-card. The soon-card's own `margin-top: 12px` gives the gap, so no spacing change is needed.
- **Row (Steps 1–2):** `div class="lrow"` (no `tap`, no chevron, no letter badge `ico`), holding `span class="tt"` (line `a` and line `b`) and then the `button type="button" class="btn btn-soft btn-small"`. I checked the existing CSS: `.btn-small` sets `width: auto`, and `.tt` (`flex: 1; min-width: 0`) shrinks first with an ellipsis, so the button keeps its size and "Make active" stays on one line on a 360px phone. Leaving out the badge and chevron keeps these rows from looking like tappable day rows.
- **Confirm sheet (Step 2):** not `danger` (as the plan says): forest confirm button, soft Cancel. `confirmSheet` shows `message` as one plain-text paragraph (escaped), so the Step 3 sentence is added to the **end of the same message string**, separated by one space. No HTML, no second paragraph.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. Give each "Make active" button `aria-label="Make <program name> active"`. Why: every row has the same visible button text, so a screen reader can't tell them apart. It costs nothing, but this is a single sighted user, so it's optional.
2. Add one line to the confirm message about the streak, e.g. "Your weeks-in-a-row count is worked out with the new goal." Why: the plan's Risk 1 says the streak can jump after a switch. The message already says Today and Progress will use the new "weekly goal", so I'd rather keep the sheet short and put this in Gate 2's test checklist.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. Logging is untouched, and the Program tab can't be reached during a live session (the tab bar is hidden). Switching takes 2 taps (Make active → Switch program), and the confirm step is right for a change that alters Today.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok. It uses existing `section-label`, `card list-card`, `lrow`/`tt`, `btn btn-soft btn-small`, `confirmSheet` and `noticeSheet`. No inline styles, no new class.
- Empty, error and offline states covered: ok. Empty: with no other programs the label and card are not drawn at all (criterion 1). Error: `noticeSheet` below, detail to the console only. Offline: everything is local Dexie; no new file, so `sw.js` stays as it is.
- Reduced-motion respected for any animation: ok. The only motion is the existing sheet, which already follows reduced-motion. `window.scrollTo(0, 0)` jumps instantly (`style.css` has no `scroll-behavior: smooth`).
- Wording is plain and matches existing labels: ok, with the wording below. Row line `b` copies the header's "Started …" pattern. The error notice copies the existing "Couldn't … / Nothing was changed. Please try again." pattern.

## Wording
Use these exactly. `{…}` is filled in by the code; names go through `escapeHtml` in the row (the sheet escapes its own text).

**Section label** (above the list):
- `Other programs`

**Each row**
- Line `a`: `{program name}`
- Line `b`: `Started {humanDate(p.startedAt)} · {plural(dayCount, 'day')}`
  - Examples: `Started Mon 14 Dec · 4 days`, `Started Yesterday · 1 day`, `Started Today · 0 days`. (The capital "Today" / "Yesterday" comes from `humanDate`, the same as the active program's header "Started Today · …".)
- Button: `Make active`

**Confirm sheet** (Step 2). `{new}` = name of the program in the tapped row; `{current}` = name of the active program being switched off.
- Title: `Switch to {new}?`
- Message: `{new} becomes your active program, so Today and Progress use its days and weekly goal. {current} is kept, and you can switch back to it from this list any time. No workouts are changed.`
- Confirm label: `Switch program`
- Cancel label: `Cancel`
- **Same-name rule:** if `{new}` and `{current}` are exactly the same text (e.g. two imports both left as "My plan"), the message uses `Your current program` in place of `{current}`:
  `{new} becomes your active program, so Today and Progress use its days and weekly goal. Your current program is kept, and you can switch back to it from this list any time. No workouts are changed.`

**Extra sentence when the program being switched off has an open workout** (Step 3). Added to the end of the message above, after one space. `{day}` = `inProgress.workout.name`:
- `Your {day} workout is still open. It's kept and shows in Past workouts, but Today only offers to resume it after you switch back. It closes by itself 12 hours after your last logged set.`
- If `{day}` is empty (only possible if a day was saved without a name), use: `A workout is still open. It's kept and shows in Past workouts, but Today only offers to resume it after you switch back. It closes by itself 12 hours after your last logged set.`

**Error notice** (when `setActiveProgram` throws):
- Title: `Couldn't switch program`
- Message: `Nothing was changed. Please try again.`

## Questions / blockers
1. **Rows can look identical** — Two imported programs both left as "My plan" and imported on the same day show the same row ("My plan" / "Started Today · 4 days"). Renaming is out of scope, and showing each program's last workout date would need extra reads (plan Question 4 says no). Recommendation: accept it for now. It only happens with duplicate names; the confirm sheet's same-name rule above keeps the message clear; and once you've switched, the Program tab header shows the program's days, so you can tell at once whether you picked the right one and switch back if not. If it bothers you in use, "Rename a program" can go in the backlog. — Safe default: yes
2. **Plan Questions 1–5:** I agree with all the architect's recommendations from a UX view: allow switching with an open workout and say so in the sheet (wording above); newest start date first; no list on the "No program yet" screen; row = name + start date + day count; align the glossary. — Safe default: yes
