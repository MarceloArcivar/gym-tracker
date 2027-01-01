# QA report — edit-set-removed-level — round 1

Overall: FAIL (one narrow edge case in criterion 2: a level name containing a double quote `"`; everything else passes)

## Test data (do this first)
On http://localhost:8000 (it has the 76 starter exercises and no programs). Reload twice after the update so the new `set-editor.js` is served.
1. Welcome → **Build my own** → create a program (goal 3).
2. Exercises → **New exercise**:
   - "Test Ladder", Bodyweight ladder, levels "Easy", "Medium", "Hard".
   - "Test Hold", Skill-hold, levels "Tuck", "Straddle", "Full".
   - (Only for the failure below) "Quote Ladder", Bodyweight ladder, levels `Top "X"` first, then `Easy`.
3. Program → add "Day A" with Test Ladder (target Easy, 3 sets × 5) and Test Hold (target Tuck, 2 sets × 20 s). Add a "Day B" with Quote Ladder only (leave its target as the one Add exercise gives: `Top "X"` × 5; don't open or change the target).
4. **Workout 1:** Today → start Day A.
   - Test Ladder: tap the "Hard" chip, log set 1 (Hard carries to sets 2 and 3), log set 2, don't log set 3.
   - Test Hold: on the setup screen pick "Straddle", log one hold; leave the second.
   - Tap **Finish workout** (set 3 and the leftover hold become skipped, still holding their levels).
5. **Workout 2:** start Day A again, log all 3 Test Ladder sets on "Medium", finish.
6. **Workout 3 (failure only):** start Day B, do **not** tap any level chip, log 1 set, finish.
7. Exercises → Test Ladder → Edit exercise → × on "Hard" → Save exercise (no sheet, no day targets Hard).
8. Exercises → Test Hold → Edit exercise → × on "Straddle" → Save exercise.
9. (Failure only) Exercises → Quote Ladder → Edit exercise → × on the first level box → Save exercise. If a "Remove … from Quote Ladder?" sheet appears (Day B targets it), tap Remove level.
10. Exercise History for Test Ladder and Test Hold still shows rows reading "Hard" and "Straddle". That's the starting point.

## Acceptance criteria

### 1. "On the shared edit page (Exercise History or Past workouts → tap a set) of a bodyweight-ladder or skill-hold set whose level is no longer in the ladder, the level dropdown shows that set's own level name as the selected choice, marked plainly as no longer in the ladder (ux-designer writes the words), followed by the ladder's current levels."
- Code check: PASS — `set-editor.js:21` computes `removedRung` (non-empty text, `rungPos(exercise, set.rung) === -1`, exact match as in `util.js:202`); `set-editor.js:25` puts one `<option … selected>` first with label `{level} (removed)` (UX wording exact, escaped), then the ladder's options. None of those can also carry `selected` (their `r === set.rung` is false by definition). Used by both the ladder branch (`:38`) and the skill-hold branch (`:41`). Both openers (`exercise-history.js:22`, `past-workouts.js:248`) call the same `renderSetEditor`, unchanged.
- Owner test: Exercises → Test Ladder → open workout 1 in Past sessions → tap a logged "Hard" set. The Rung box reads **"Hard (removed)"**. Open it: "Hard (removed)" first, then Easy, Medium, Hard is not listed again. Repeat on Test Hold → the "Straddle" set: "Straddle (removed)" first, then Tuck, Full. Repeat from Today → Past workouts → workout 1 → a Hard set: same.

### 2. "Saving changes without touching the level keeps the set's level exactly as logged. Only the fields I changed are different."
- Code check: FAIL (edge case only) — the Save handler (`set-editor.js:103`, `:105`) reads `es-rung`'s value, and the extra option's value is the bare stored name, so for ordinary names (letters, spaces, `&`, `<`, `>`, `'`, `-`) Save writes the level back exactly: PASS for those. But `escapeHtml` (`util.js:38-42`) escapes through `textContent`/`innerHTML`, which escapes `&`, `<`, `>` and **not `"`**. Inside `value="…"` (`set-editor.js:25`) a level name with a double quote ends the attribute early: `Top "X"` becomes `value="Top "X""`, which the browser reads as the value `Top ` (the rest becomes a junk attribute). The label still shows `Top "X" (removed)` correctly, so the owner sees the right level but Save silently writes `Top `. That is the very silent rewrite this feature removes, and it contradicts the plan's Risks line "The browser un-escapes the value, so Save stores the exact original name".
  - Note: this is a pre-existing weakness, not introduced here. The in-ladder options on the same line, the day editor's target select (`workouts.js:196/203`), the live workout's level chips (`session.js:530` → `:594`), the Edit exercise level boxes (`exercises.js:352`) and the note box (`set-editor.js:48`) share it. Criterion 4 ("exactly as today") is therefore still met for in-ladder levels.
  - Steps to reproduce (needs the "Quote Ladder" test data, steps 2, 3, 6, 9): Exercises → Quote Ladder → Past sessions → workout 3 → tap its set. The box reads `Top "X" (removed)`. Change only the reps 5 → 6 → **Save changes**. Wrongly: the row reads "Top  × 6" (the level is now `Top `, and opening the set again shows "Top  (removed)"). Should: the row reads `Top "X" × 6` and reopening still shows `Top "X" (removed)`.
- Since the ordinary case works: Owner test: on a "Hard" set change only the reps 5 → 6 → Save changes. The row reads "Hard × 6" (not "Easy × 6"). Tap it again: still "Hard (removed)". On Test Hold's Straddle set change only the seconds → Save: still "Straddle · …s", quality unchanged.

### 3. "I can still pick one of the ladder's current levels instead; saving then stores that level."
- Code check: PASS — picking a current option changes `es-rung`'s value; Save writes it (`set-editor.js:103`/`:105`). On reopening, `removedRung` is false (the level is in the ladder), so only the ladder's levels show, the picked one selected.
- Owner test: on the other logged Hard set pick "Medium" → Save changes. The row reads "Medium × 5". Tap it again: Easy, Medium only, Medium chosen, no "(removed)" choice.

### 4. "Sets whose level is in the ladder work exactly as today (the dropdown shows only the ladder's levels, nothing new)."
- Code check: PASS — with `removedRung` false the prefix is `''` and the `exercise.rungs.map(…)` part is character-for-character the old line (`set-editor.js:25` vs the diff's removed line). Weighted page untouched (`:32-36`; `removedRung` is computed but unused there, harmless).
- Owner test: open a workout 2 set ("Medium"). The list shows only Easy, Medium, Medium chosen. Save changes without touching anything: the row is unchanged.

### 5. "'Mark skipped', 'Mark not skipped' and 'Clear set' work as today. No set row is added or deleted; the set's `modifiedAt` follows today's edit rule (`touch: false`)."
- Code check: PASS — toggle (`set-editor.js:63-73`) and Clear (`:74-95`, `clearSet` in `db.js:352`) are unchanged by the diff; Save still passes `{ touch: false }` (`:108`, `db.js:339-341` then writes no `modifiedAt`). No add/delete call anywhere in the file. Gate 1 answer 2: a skipped or not-yet-logged set with a removed level gets the same extra choice (the condition doesn't look at `done`/`skipped`). Gate 1 answer 1: a cleared set has `rung: null` (`clearSet`), so `removedRung` is false and the first level shows as today.
- Owner test: on workout 1's skipped Test Ladder set 3: the list shows "Hard (removed)". Tap **Mark not skipped**: back on the list the row shows "Not logged"; open it again: still "Hard (removed)". Tap **Mark skipped**. Then **Clear set** → confirm: the row shows Skipped. Open it again: no Mark/Clear pills, the cleared note, and the list starts on Easy with no "(removed)" choice. Tap Back without saving. Finally Today still shows **Start workout** for Day A, not Resume.

### 6. "The other removed-level effects listed in the backlog (false PR / Level-up, trend dip, open workout, rename-to-removed-name) are out of scope and stay in the backlog (architect says where they go)."
- Code check: PASS — `docs/backlog.md` gains the Idea "Sets on a removed level in history (added 2027-01-01)" with the plan's text word for word, placed after "Level-up history on the exercise"; no code touches those effects.
- Owner test: open `docs/backlog.md` → Ideas: the entry is there.

### 7. "Engine untouched, no schema change."
- Code check: PASS — the diff touches only `set-editor.js` among app files; no `progression*.js`, `db.js` or Dexie version change. No §7 scenario affected.
- Owner test: none needed (optional: `engine-test.html`, reload twice, Run all scenarios → all pass).

### 8. "Docs (`requirements.md`, `user-flows.md`, anything describing the edit page) describe the new behaviour; the bug is removed from `docs/backlog.md`."
- Code check: PASS — `requirements.md` (Exercise history + editable past sets), `user-flows.md` Flow 4 item 3, `design-spec.md` *Edit past set*, `data-model.md` Level rename bullet all describe the "(removed)" first choice, bare-name value, cleared-set exception; the Bug is gone and Bugs reads "None open right now."; `CLAUDE.md` has the decision entry. They match the code (apart from the quote edge case, which no doc claims either way).
- Owner test: none needed.

## Gate 1 answer checks
- Cleared set as today: yes (`rung` null → no extra choice; `set-editor.js:21`).
- Skipped / not-yet-logged sets same rule: yes (condition ignores `done`/`skipped`).
- Label exactly "{level} (removed)": yes (`set-editor.js:25`).
- Marker never in the value: yes (value is `escapeHtml(set.rung)` only).
- Names with `&`, `<`, `>`, `'` save back exactly: yes (the browser un-escapes `&amp;` etc. in the value). A name with `"`: **no**, see criterion 2.
- Same label for any name not in the ladder (restored backup, capitals-only difference): yes (exact `indexOf` match).
- No page note: yes.

## Rule checks
- UX required changes all done: yes (none were required; wording used exactly).
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok — reuses `rungPos` and `escapeHtml` from `util.js`, no new helper.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a (no new file).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok (`set-editor.js` plus the planned docs and `CLAUDE.md`; the "Next:" line change is lead decision 1 in `decisions.md`).

## Questions / blockers
1. **How to fix the `"` case (criterion 2).** Recommendation: make `escapeHtml` in `util.js` also turn `"` into `&quot;` (one line). It fixes this page and every other `value="…"` / `data-rung="…"` spot listed under criterion 2 at once, and changes nothing visible (inside text `&quot;` shows as `"`). It is outside the plan's one file, so it is a plan change (the lead's hard stop) — owner's yes needed. The alternative inside the plan, a local `.replace(/"/g, '&quot;')` in `set-editor.js:25`, fixes only this page and is a small parallel to a shared helper. If the owner prefers, accept the edge case as is (level names with `"` are very unlikely) and move it to backlog Housekeeping. Safe default: no (it's a plan change or a documented acceptance; the owner should choose).
2. Save on a skipped set logs it (marks done), now also on its removed level — documented ("Saving marks it done"), unchanged. Recommendation: no action. Safe default: yes.
3. A set logged on a removed level and saved again still ranks below the easiest level (accepted, covered by the new Idea). Recommendation: no action. Safe default: yes.
