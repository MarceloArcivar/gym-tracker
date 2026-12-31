# UX review — first-workout-hint

Reviewed against: `CLAUDE.md` (decisions log), `story.md`, `plan.md` (with the architect's recommendations for Questions 1–6 taken as accepted), `docs/design-spec.md` §4, §5a, §6 *Logging*, §7, `mockups.html` (logging screen), `docs/progression-engine.md` §1–§4 and §6, and the code in `session.js` (`frameHtml`, `headerInfoHtml`, `renderExercise`, `renderHoldSetup`, `renderLevelUp`, `handleLogSet`) and `style.css` (`.card`, `.nudge`, `.check-done`, `.btn-text`, `.sess-*`).

The plan is sound: an inline card at the top of `#s-body`, on the exercise view and the hold setup only, with nothing stored. Log set stays pinned in the footer, so the one-tap log is untouched. The changes below cover the card's look and the one place where a single wording would be wrong.

## Required changes (the builder must do these)
1. **The first line changes on the hold setup screen.** `firstWorkoutHintHtml()` takes which screen it is on (exercise view or hold setup). The exercise view uses the "Log a set" line; `renderHoldSetup` uses the "Log a hold" line (both under *Wording*). Lines 2 and 3 are the same on both. — Plan step: 1 — Why: the hold setup screen has no Log set button (its footer is "Start holds"), so a hint that says "tap Log set" there points at a button that isn't on screen. A first-time user would look for it. This is a real usability problem.
2. **Neutral colours only: no forest-soft fill, no gold, no clay, and don't reuse `.nudge` / `.nudge.ready` / `.check-done`.** Use the new `.sess-hint` rules below (a `--surface-sub` block with no border and no shadow). — Plan step: 1 — Why: design-spec §4 makes the forest-soft *Quiet nudge* the "ready to progress" signal, and says nudges never interrupt logging. A forest-soft block at the top of the logging screen would read as a progression nudge. It would also look like the forest-soft `.check-done` "done" note. A neutral tint also keeps it apart from the white `.card log-panel` with the controls in it.
3. **Got it has a tap target of at least 48 px.** Use `btn-text` plus the new `.sess-hint-ok` class (`min-height: 48px`). — Plan step: 1 — Why: design-spec §4 and §7 require at least 48 px on the logging screen, and `.btn-text` only gives `var(--tap)` = 44 px.
4. **Got it goes in the card's top row, to the right of the title, not on its own row underneath.** — Plan step: 1 — Why: plan *Risks* (360 px phone). The card pushes the steppers down. Moving the button up into the title row saves about 58 px of height, so on most exercises the steppers stay in view without scrolling. Log set is pinned either way.
5. **No animation on the card.** It doesn't fade in and doesn't fade out. Got it removes the element straight away, as the plan says. — Plan step: 1 — Why: design-spec §5a. The logging screen stays calm, and the level-up stays the only bold moment. The card still moves with the existing `slide-in-*` on `#s-body` when the exercise changes. That's expected, and it already respects reduced-motion.

### The card's look (exact)
Markup (first thing inside `bodyHtml`, before `${await headerInfoHtml(...)}`, in both `renderExercise` and `renderHoldSetup`):

```html
<div class="sess-hint" id="s-hint" role="note" aria-label="First workout tips">
  <div class="sess-hint-head">
    <span class="eyebrow">First workout tips</span>
    <button type="button" class="btn-text sess-hint-ok" id="s-hint-ok">Got it</button>
  </div>
  <ul class="sess-hint-list">
    <li>${icon('check')}<span><b>…lead…</b> …line 1…</span></li>
    <li>${icon('ladder')}<span><b>…lead…</b> …line 2…</span></li>
    <li>${icon('arrowUp')}<span><b>…lead…</b> …line 3…</span></li>
  </ul>
</div>
```

New CSS, placed after `.sess-upnext` in the session rules of `style.css`:

```css
.sess-hint { background: var(--surface-sub); border-radius: var(--radius-md); padding: 2px 8px 14px 16px; margin-bottom: 14px; }
.sess-hint-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.sess-hint-ok { min-height: 48px; }
.sess-hint-list { list-style: none; margin: 0; padding: 0 8px 0 0; display: flex; flex-direction: column; gap: 8px; }
.sess-hint-list li { display: flex; align-items: flex-start; gap: 10px; font-size: 13px; line-height: 1.45; color: var(--ink); }
.sess-hint-list .ic { width: 18px; height: 18px; flex-shrink: 0; margin-top: 1px; color: var(--moss); }
.sess-hint-list b { font-weight: 600; }
```

The tokens and classes it uses already exist: `.eyebrow`, `.btn-text` (forest text, forest-soft when pressed, focus ring), and the `check`, `ladder` and `arrowUp` icons from `ui.js`. There's no `style="…"` attribute. The icons are decorative, and the words carry the meaning.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. After Got it, move keyboard focus to the exercise title (`.sess-title`, with `tabindex="-1"`), so focus doesn't fall back to the top of the page. — Why: it's a small help for keyboard and screen-reader users. Touch users won't notice either way.
2. Add "A harder rung than planned counts too." to the Rungs line. — Why: it's true (engine §1, "heavier or harder counts") and reassuring, but it makes the card a line taller. Left out to keep the card short.
3. Add "Tap a ticked set to fix it." to the first line. — Why: it's useful, but the "All sets logged. Tap a set to correct it." line already teaches this at the moment it matters. Left out for length.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. Log set stays pinned in the footer. The card adds no tap before logging, and the check runs once when the workout opens, not on every set. On a 360 px phone the steppers may need a short scroll while the card shows. Required change 4 keeps this small, and Got it removes it.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok once required changes 2–4 are in. Inline, not a sheet. No notice is needed: a failed check hides the hint quietly, as the plan says.
- Empty, error and offline states covered: ok. It reads local Dexie only, so it works offline. A failed check means no hint, console only. It never shows on the hold countdown, hold or rest screens, the level-up or the summary.
- Reduced-motion respected for any animation: ok. The card has no animation of its own (required change 5).
- Wording is plain and matches existing labels: ok. It uses the screen's own words: "Log set", "Start holds", "Rung", − / +. "Rungs" is explained as levels. Plateau and regression aren't mentioned (engine §6).

## Wording
The builder uses these exactly. The bold lead word comes first in each line, inside `<b>`. Note the true minus sign (−, the same one as the stepper) in line 1A.

- **Title (eyebrow):** First workout tips
- **Dismiss button:** Got it
- **Line 1A, exercise view (weighted and bodyweight ladder, including "All sets logged"):** **Log a set:** it's already filled in. Change it with − or + if needed, then tap Log set.
- **Line 1B, hold setup screen:** **Log a hold:** set the hold time once and tap Start holds. Each hold counts down and logs itself.
- **Line 2, both screens:** **Rungs:** some bodyweight moves and holds have levels, from easiest to hardest. Pick the rung you actually did.
- **Line 3, both screens:** **Moving up:** hit every target 3 times in a row on this day of your plan, and the app suggests a step up. Nothing changes unless you say yes.
- **aria-label on the card:** First workout tips

Fact check against the code and `progression-engine.md`:
- "Already filled in": sets are pre-filled from last time or from the target (design-spec §6).
- "Each hold counts down and logs itself": `renderHoldHolding` logs at the target time.
- "3 times in a row": `READY_STREAK = 3`. The number is written into the text, as the plan's *Risks* recommends. The CLAUDE.md decision entry should say the text must change if the constant ever does.
- "On this day of your plan": streaks are counted per workout day (engine §3), and the app calls Pull A etc. a "day".
- "Suggests a step up": the next weight or rung, shown on the "Ready to progress" takeover.
- "Nothing changes unless you say yes": `applyProgression` runs only on the Bump to / Move up to tap.

There are no new error notices or confirm sheets.

## Questions / blockers
1. Line 3 says "hit every target". For a rep range (e.g. 8–10) the engine only counts the top of the range (10), which a first-timer might not guess. — Recommendation: leave the range detail out. The card has to stay short, the target line already shows the range, and Exercise History explains "N of 3 clean sessions" when it matters. Adding it would make line 3 four lines long on a 360 px phone. — Safe default: yes
2. Should the card show all three lines on every exercise, including the Rungs line on a weighted lift? — Recommendation: yes, the same three lines everywhere (only line 1 changes on the hold setup). The card explains the app, not this one exercise, and it disappears after the first workout anyway. Changing lines by exercise type would make it jump around between exercises. — Safe default: yes
3. Line 3 says "this day of your plan" instead of the day's name (e.g. "3 Pull A workouts in a row"). — Recommendation: keep it general. The day's name would need an extra read in `renderSessionScreen` for a small gain, and "day of your plan" matches how the app talks about days ("Or pick another day"). — Safe default: yes
