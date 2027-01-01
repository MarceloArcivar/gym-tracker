# UX review — Copy my plan as text

Read: CLAUDE.md, story.md, plan.md, docs/design-spec.md (§4 components, §6 Program and Import from text), mockups.html (Program screen), docs/user-flows.md (Flow 6, Flow 9), programs.js, plan-import-screen.js (`renderPaste`), ui.js (`openSheet`, `noticeSheet`, `confirmSheet`), style.css (`.btn`, `.btn-soft`, `.note`, `.field textarea`, `.pi-text`, `.sheet-msg`, `.sheet-note`).

This action is on the Program tab only, never on the logging screen, so it adds nothing to a workout. Where plan Question 1 (`BW – <level>`) changes what is on screen, both cases are written out below.

## Required changes (the builder must do these)

1. **Look and place of the action.** Put a full-width soft button (`btn btn-soft`, **no icon**) directly below "Import a new program from text" and above "Other programs". The existing `.btn + .btn` rule gives the 10 px gap. Under it goes one `.note` line (wording below). The button keeps the standard 52 px minimum height (≥ 44 px, design-spec §4 / §7). Only draw it on the active-program path, never on the "No program yet" screen. — Plan step: 3 — Why: the plan leaves the look to me. Soft matches its neighbour Import. No icon because `ui.js` has no copy icon, the plan doesn't list `ui.js`, and reusing the `note` icon from Import would make the two buttons look like one action. "Add common exercises" is also soft with no icon. The note is there because a friend won't know what "as text" is for.

2. **Success confirmation = `noticeSheet`**, in the same pattern as the import screen's existing "Example copied". Title and message as in *Wording*. The counts come from `planToText`'s `dayCount` / `exerciseCount`, written with `plural()`. No animation beyond the usual sheet slide. — Plan step: 3 — Why: design-spec §4 notice sheet. This keeps it in line with "Example copied" / "Couldn't copy", and the owner needs to be told that the name and goal are not included.

3. **Fallback sheet layout** (`openSheet`). In this order:
   - the title;
   - a `<p class="sheet-msg">` with the message;
   - a `<div class="field">` holding `<label class="fl" for="p-copy-text">Your plan</label>` and `<textarea id="p-copy-text" class="pi-text" readonly rows="10" spellcheck="false">`;
   - a `<p class="sheet-note">` line;
   - one primary `btn` **Done** that closes the sheet.

   The textarea **must sit inside `.field`**, because the paste-box style is `.field textarea.pi-text` and without the wrapper the box gets no styling. The text put into the textarea **must be `escapeHtml`'d**, or a note or name containing `</textarea>` or `<` breaks the sheet. — Plan step: 3 — Why: the plan says it "reuses the paste box style (no style.css change)", and that is only true with the `.field` wrapper. Escaping is how the rest of the app renders user text.

4. **Stop the sheet from closing while the owner selects or scrolls the text.** `openSheet` closes on a downward drag of more than 90 px that starts anywhere in the sheet body while the body is scrolled to the top. Scrolling a long plan inside the textarea, or dragging an iPhone selection handle downward, would close the sheet and lose the fallback. In `programs.js`, add a `touchstart` listener on the textarea (`{ passive: true }`) that calls `e.stopPropagation()`, so the sheet's drag handler never sees touches that start in the box. The grab handle, the backdrop and Done still close the sheet. — Plan step: 3 — Why: a real usability problem. The fallback would fail exactly when it is needed (criterion 5: "nothing fails silently"). The fix stays inside `programs.js`, with no `ui.js` change.

5. **The wording must not promise that the text is already selected.** Keep the plan's `focus()` + `select()` + `setSelectionRange(0, length)`, run after the sheet's slide-in (about 320 ms, the same delay `openSheet` uses for inputs). The sheet only opens after the clipboard has refused, outside the tap, and iPhone Safari often ignores a programmatic focus or selection there. So the message tells the owner how to select it themselves (wording below). A readonly textarea does not bring up the keyboard. — Plan step: 3 — Why: otherwise the instruction is wrong on the very phone most likely to refuse.

6. **A failing writer must not break the Program tab.** Wrap the `planToText(...)` call during `renderOverview` in `try/catch`. On failure, `console.error` the detail, still draw the overview and the button, and on tap show the "Couldn't copy your plan" notice (wording below). This error case is separate from the clipboard being refused. — Plan step: 3 — Why: the writer runs on every Program tab render. One odd item (for example from a restored old backup) throwing there would leave the owner with no way to reach the days, Add a day or Import. CLAUDE.md requires errors to use `noticeSheet`, with detail in the console only.

7. **The nothing-to-copy case** uses `noticeSheet` with the wording below. It covers both "no days" and "days but no exercises" in one message. — Plan step: 3 — Why: Q6 (safe default). One message is simpler, and the owner knows what to do next.

8. **Show the format, Load bullet: only if Q1 = yes.** Replace the Load `<li>` with the exact HTML under *Wording*. If Q1 = no, leave the bullet exactly as it is. — Plan step: 1 — Why: this is the only on-screen text about the format. The new form must be discoverable, or a friend can't type it by hand.

9. **Success notice when Q1 = no.** If Q1 is no, the success message gets one extra sentence, warning that levels other than Bodyweight or a band don't come back (wording below). — Plan step: 3 — Why: otherwise a Pull-up planned at "Negatives" comes back at "Bodyweight" with no question (plan, *Load column*). That would be a silent change to the owner's plan on re-import.

## Optional suggestions (the builder ignores these unless the owner says yes)

1. On the paste screen, add one more "Show the format" bullet: "Tip: **Copy my plan as text** on the Program tab writes your current plan in this format." — Why: it connects the two halves of the round trip. It goes in `plan-import-screen.js`, which only Step 1 touches, so it applies only if Q1 = yes.
2. Add a `BW – Tuck` line to `FORMAT_EXAMPLE` (e.g. `Front lever | 3x8s | BW – Tuck | 90s`), if Q1 = yes. — Why: people copy examples more than they read bullets. Downside: it changes what **Copy example** puts on the clipboard, and it must be checked against the dev page's summary line.
3. Later, a lighter "Copied" confirmation: the button label changes to "Copied" for about 2 s instead of a sheet. — Why: one less tap to dismiss. Not now: the app has no such component, and the notice carries the useful "name and goal aren't included" line.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. The Program tab only; logging is untouched.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok once required changes 1–3 are done (soft button, `.note`, `noticeSheet`, `openSheet` with the `.field` + `.pi-text` box). design-spec's Program line must gain the button and its note (the plan's final step already covers this).
- Empty, error and offline states covered: ok once required changes 4–7 are done. Nothing to copy, clipboard refused or missing, and writer failure each have a sheet. The clipboard works offline, and nothing is read at tap time.
- Reduced-motion respected for any animation: ok. No new motion, only the existing sheet slide, which the global rule already handles.
- Wording is plain and matches existing labels: ok with the wording below. It follows "Example copied" / "Couldn't copy" and names "Import a new program from text" exactly as the button reads.

## Wording

**Program overview**
- Button: `Copy my plan as text`
- Note under it (`.note`): `Copies your days and exercises as text, to keep in Notes, send to a friend, or paste back in with Import.`

**Success (`noticeSheet`)**
- Title: `Plan copied`
- Message (Q1 = yes): `{N days} and {N exercises} are on your clipboard. Paste them into Notes or a message. To use them again, paste them into Import a new program from text. The program name and weekly goal aren't included, so you type those there.`
- Message (Q1 = no): the same, then add: ` Levels other than Bodyweight or a band aren't included, so check them after importing.`
- `{N days}` / `{N exercises}` = `plural(dayCount, 'day')` / `plural(exerciseCount, 'exercise')`, e.g. "2 days and 11 exercises".
- Button: `OK` (the `noticeSheet` default).

**Nothing to copy (`noticeSheet`)**
- Title: `Nothing to copy`
- Message: `{program name} has no exercises yet. Add exercises to a day first, then try again.`

**Clipboard refused or not available (`openSheet` fallback)**
- Title: `Copy it by hand`
- Message (`.sheet-msg`): `Your browser didn't let the app copy. Your whole plan is in the box below: tap and hold inside it, choose Select All, then Copy.`
- Textarea label (`.fl`): `Your plan`
- Note under the box (`.sheet-note`): `Nothing was changed. The program name and weekly goal aren't in the text.`
- Button: `Done`

**Writer failed (`noticeSheet`, required change 6)**
- Title: `Couldn't copy your plan`
- Message: `Something in this plan couldn't be written as text. Nothing was changed.`

**Show the format, Load bullet (only if Q1 = yes), exact HTML:**
```
<li><b>Load:</b> <code>50 kg</code> · <code>+10 kg</code> (added to bodyweight) · <code>20 kg per hand</code> · <code>BW</code> · <code>BW – Tuck</code> (bodyweight at a level) · <code>Medium band</code>.</li>
```
If Q1 = no, the bullet stays exactly as it is now.

## Questions / blockers
1. **Plan Question 1 (let the importer read `BW – <level>`) is still open.** From the screen side, "no" means a re-import silently moves a ladder exercise back to "Bodyweight" (the starter Pull-up and Dip), which is a silent change to the owner's plan. Required change 9 only softens that with a warning line. — Recommendation: yes, add `BW – <level>`. The round trip is then exact, and a friend gets real level names. The on-screen cost is one extra example in the Load bullet. — Safe default: no (as the plan says, it changes the import format the story excluded). Everything above is written for both answers.
