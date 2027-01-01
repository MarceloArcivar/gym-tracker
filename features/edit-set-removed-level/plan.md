# Plan — edit-set-removed-level

Data model change: no. No schema change, no Dexie version bump, no migration, nothing rewritten in bulk. The only write is the one that already happens when Save changes is tapped on one set, and it now writes the level the set already had instead of the easiest level. `modifiedAt` stays unchanged (`touch: false`, as today). Nothing is deleted.
App code files touched: 1 — `set-editor.js`
Other files touched: `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/data-model.md`, `docs/backlog.md`, `CLAUDE.md` (decision entry). No `sw.js` change, because no new file is added (`CACHE_NAME` stays `gym-tracker-v14`).
Mid-build check: none. This is one small change on one page. The engine is untouched, and nothing is written except the set being saved.
Screen changes: yes. The level dropdown on the Edit set page gets one extra choice, but only for a set whose level is no longer in the ladder. The ux-designer writes its label.

## What and why (plain language, 3–6 lines)
When you remove a level from a ladder, old sets logged on it keep that level's name. The Edit set page builds its level list from the ladder as it is now, so that name isn't in the list. The browser then shows the first (easiest) level, and Save changes writes that level into the set, even if you only fixed the reps.
The fix: when a set's level isn't in the ladder, the list starts with that set's own level, marked as no longer in the ladder, and it is chosen. Save keeps it unless you pick another level. Sets whose level is in the ladder look and work exactly as before.

## What the code does today (checked)
- `rungSelect` in `set-editor.js` lists only `exercise.rungs` and marks `selected` where `r === set.rung`. If nothing matches, the browser selects the first option.
- The Save handler reads `document.getElementById('es-rung').value` for both the ladder and the skill-hold branches, and writes it with `updateSet(..., { touch: false })`.
- So the fix is in the dropdown only. The Save handler reads the chosen option's value, and the extra option's value is the set's own stored name, so Save needs no change.
- Mark skipped / Mark not skipped write only `skipped`. Clear set calls `clearSet`. Neither touches `rung`, so criterion 5 holds with no change.

## Which sets can have a level that isn't in the ladder (worked out for the brief)
A ladder can't be saved with 0 levels (`handleSave` in `exercises.js` returns when `data.rungs.length === 0`), so the dropdown always has at least one current level.
- **Logged set on a removed level:** the bug. It gets the new first choice.
- **Skipped (not cleared) set on a removed level:** skipping keeps the pre-filled values, so its `rung` can be a removed name (e.g. a set left over by Finish workout). It gets the same rule, see Question 2.
- **Not-yet-logged set on a removed level:** this happens only when a workout was started before the level was removed (pre-fill ran while the level existed). Same rule, see Question 2.
- **Cleared set:** `rung` is `null`. There is nothing to keep, so today's behaviour stays (the first level shows, and Save logs it on that level). See Question 1.
- **Swapped-in set:** `performSwap` in `session.js` re-fills with `prefillForSlot(newExercise, …)`, which falls back to the new exercise's target or first level when the last rung isn't in its ladder. So a swapped set starts on a real level. If that level is removed later, it is the ordinary removed-level case above. Nothing special.
- **Renamed level:** `changeExerciseLevels` (ladder-level rename) rewrites every set of the exercise on a renamed level, so a rename always reaches history. Nothing special. In the rare "rename another level to a removed level's name" case, those old sets match the renamed level again and show it as an ordinary choice. That is the accepted backlog note, and it is out of scope.
- **Restored backup or old data** with a level name not in the ladder: it is treated like a removed level (shown as is and kept). The same rule covers it.
- **Matching:** a set's level counts as "in the ladder" on an exact name match, the same as `rungPos` (`indexOf`). So a set that differs only in capitals is treated as not in the ladder and keeps its own spelling. This is consistent with how the engine and PRs already rank it.
- **Live workout, for reference (no change):** the workout's Correct set sheet (`session.js`, `draft = { … rung: set.rung … }`) already keeps the stored level unless a chip is tapped. So the edit page is the only place that rewrites it.

## Files to change
- `set-editor.js`:
  - In `rungSelect`, when the set has a level (`set.rung` is a non-empty string) and `rungPos(exercise, set.rung) === -1`, put one extra `<option>` first. Its value is the escaped `set.rung`, it is `selected`, and its label is the set's level plus the ux-designer's "no longer in the ladder" marker (escaped).
  - The ladder's current levels follow, unchanged.
  - Import `rungPos` from `util.js` (reuse it, no new helper).
  - Nothing else changes: not the Save handler, Mark skipped, Clear set, the notes or the weighted page.

## Steps

### Step 1 — The level dropdown keeps a level that is no longer in the ladder
- Files: `set-editor.js`
- What to do:
  - Change `rungSelect` as described under Files to change.
  - The extra option is shown only when the set's level isn't in the ladder. For a level in the ladder, and for a cleared set (`rung` null), the HTML is exactly what it is today (criterion 4, Question 1).
  - Use the ux-designer's label for the marker. Don't add a note or any other text unless the UX review requires it.
- How the owner tests it (localhost, reload twice; create the Test data below first):
  1. **Criterion 1:**
     - Exercises → Test Ladder → open the first workout → tap a logged set that says "Hard".
     - The Rung dropdown shows "Hard" with the "no longer in the ladder" marker, already chosen.
     - Open the dropdown: that choice is first, followed by Easy, Medium.
  2. **Criterion 2:**
     - Change only the reps (e.g. 5 → 6), tap Save changes.
     - The row now reads "Hard × 6", not "Easy × 6".
     - Tap it again: the dropdown still shows Hard with the marker.
  3. **Criterion 3:**
     - On another Hard set, pick "Medium", Save changes. The row reads "Medium × 5".
     - Tap it again: the dropdown shows Medium, and the marked Hard choice is gone (the set is now on a level in the ladder).
  4. **Skill-hold:** Exercises → Test Hold → the same workout → tap the logged "Straddle" set.
     - The dropdown shows Straddle with the marker, chosen.
     - Change only the seconds, Save. It still reads "Straddle · …s", and the quality is unchanged.
  5. **Criterion 4:**
     - Open a set logged on "Medium" (the second workout).
     - The dropdown shows only Easy, Medium, with Medium chosen, and no marked choice.
     - Save changes without changing anything: the row is unchanged.
  6. **Criterion 5:**
     - On a skipped set that still says Hard (the one Finish workout skipped), the dropdown shows the marked Hard choice.
     - Tap Mark not skipped: the row shows "Not logged" (Past workouts) or returns to its unlogged state, and opening it again still shows the marked Hard.
     - Tap Mark skipped again. Then tap Clear set → confirm: the row shows Skipped.
     - Open it again: no pill row, and the dropdown shows Easy first (today's behaviour for a cleared set).
     - Tap Back without saving.
  7. **Same from Past workouts:** Today → Past workouts → the first workout → tap a Hard set. The same marked choice shows, and Save behaves as in point 2.
  8. **Today not revived:** after these edits, Today still offers Start workout (not Resume) for Day A.

### Final step — Docs and backlog
- `docs/requirements.md`, "Exercise history + editable past sets": add a sentence that a set logged on a level no longer in the ladder shows that level first in the level list, marked as no longer in the ladder, and keeps it on Save unless another level is picked.
- `docs/user-flows.md`, Flow 4 "**Exercise history:**" item 3 ("**Editable:**"): the same behaviour, with the ux-designer's exact label. Past workouts' item 4 ("Tap a set → the shared **Edit set** page") needs no change, because it points to the shared page.
- `docs/design-spec.md`, "*Edit past set*" bullet: the extra first choice and its label.
- `docs/data-model.md`, Set section, the "**Level rename**" bullet (the sentence "Sets on a **removed** level keep the removed name"): add that the shared edit page keeps that name on Save unless another level is picked.
- `docs/backlog.md`:
  - remove the Bug "Edit set rewrites a set on a removed level to the easiest level (found 2027-01-01)";
  - add the Idea entry from Question 5 with the text quoted there;
  - leave "None" wording in Bugs if the section becomes empty (match the other empty sections: "None open right now.").
- `CLAUDE.md`: a decisions-log entry with the Gate 1 answers. The "Next:" line in *Current focus* stays accurate.

## Test data needed
On http://localhost:8000 (the starter list is there, no programs yet):
1. Welcome → Build my own → create a program (goal 3).
2. Exercises → New exercise:
   - "Test Ladder", Bodyweight ladder, levels "Easy", "Medium", "Hard";
   - "Test Hold", Skill-hold, levels "Tuck", "Straddle", "Full".
3. Program → add "Day A" with Test Ladder (target Easy, 3 sets × 5) and Test Hold (target Tuck, 2 sets × 20 s).
4. **Workout 1:** Today → Start Day A.
   - Test Ladder: tap the "Hard" chip, log set 1 (this carries Hard to sets 2 and 3). Log set 2. Don't log set 3.
   - Test Hold: on the setup screen pick "Straddle", log one hold. Skip or leave the second.
   - Finish workout (set 3 and the leftover hold become skipped, still showing their levels).
5. **Workout 2:** Start Day A again, log all 3 Test Ladder sets on "Medium", finish.
6. Exercises → Test Ladder → Edit exercise → × on "Hard" → Save exercise. No day targets Hard, so there is no sheet.
7. Exercises → Test Hold → Edit exercise → × on "Straddle" → Save exercise.
8. Exercise History for both now shows the old rows still reading "Hard" and "Straddle". That is the starting point for Step 1.

## Docs the next agents should read
- `docs/data-model.md` (Set section: states, cleared, level rename)
- `docs/requirements.md` ("Exercise history + editable past sets")
- `docs/user-flows.md` Flow 4 (Exercise history item 3, Past workouts item 4)
- `docs/design-spec.md` ("*Edit past set*" bullet) for the ux-designer
- `features/ladder-level-rename/plan.md` ("What a level name that no longer exists does today") for background only

## Risks
- **Escaping:** the stored name goes into both the option's value and its label. It must be passed through `escapeHtml` in both, like the current options, so a name with `"` or `<` can't break the page. The browser un-escapes the value, so Save stores the exact original name.
- **The marker must not end up in the data:** the label carries the marker, but the **value** must be the bare stored name. Otherwise Save would write the marker text into the set.
- **Nothing else moves:** no set row added or removed, no `modifiedAt` bump, the engine reads the same name it read before. A set saved on its removed level still ranks below the easiest level, as it did before the edit (an existing, accepted effect).
- **Cleared sets unchanged:** the extra option must not appear for `rung` null, undefined or `''`. Otherwise an empty choice would appear.

## Questions / blockers
1. **A set with no level (a cleared set, `rung` null): what should the dropdown do?** Today the browser shows the first level, and Save changes logs the set on it. The page already says "type what you did and tap Save changes". — Recommendation: keep today's behaviour. There is no stored level to protect, and you are logging the set afresh, so the easiest level is a reasonable starting point that you can see and change. — Safe default: yes.
2. **Skipped (not cleared) and not-yet-logged sets on a removed level: same rule as logged sets?** Their level is a pre-filled value, not something you did. — Recommendation: yes, the same rule: show the set's own level, marked, and keep it unless changed. Criterion 1 doesn't separate them, it is simpler, and it matches the live workout, which also keeps a pre-filled level until a chip is tapped. Mark not skipped then restores the set exactly as it was. — Safe default: yes.
3. **Skill-hold Quality: the same problem?** The dropdown lists `QUALITIES` ('Clean', 'Wobbly', 'Wall touch') and falls back to 'Clean' when the set has none. The app only ever writes those three values (live log, hold-flow chips, Correct set sheet), and quality values can't be renamed or removed. So a stored quality outside the list could come only from a hand-edited backup file. A set with no quality (unlogged or cleared) shows Clean and saves Clean when logged, which is intended. — Recommendation: out of scope, no change, no backlog item. — Safe default: yes.
4. **Weighted edit page: any similar silent rewrite?** No. The weight and reps boxes show the stored values as typed (`set.weight ?? 0`, `set.reps ?? 0`), so an untouched Save writes them back unchanged. Only small, visible things remain, none of which changes a value you didn't touch:
   - an unreadable number saves as 0;
   - the note is trimmed of spaces at the ends;
   - Save on a skipped set logs it (documented: "Saving marks it done").
   — Recommendation: mention only, no change. — Safe default: yes.
5. **Where the other removed-level effects go (criterion 6).** — Recommendation: a new **Idea** entry, not a Bug. These are known, quiet effects that the ladder-level rename accepted, and fixing them needs a decision on how a removed level should rank. Add it after "Level-up history on the exercise" with this text:
   > ### Sets on a removed level in history (added 2027-01-01)
   > - When a level is removed from a bodyweight ladder or skill-hold in Edit exercise, past sets logged on it keep the removed name (decided in the ladder-level rename fix). Those sets rank below the easiest level, so the next workout can get a false PR and gold Level-up, and Exercise History's trend line dips. An open workout that still targets a removed level logs it unless a level chip is tapped. And if another level is later renamed to a removed level's name, those old sets join the renamed level in history (rare, two separate edits; QA round 1 note 1, accepted). The Edit set page already keeps a removed level on Save (edit-set-removed-level, 2027-01-01).
   — Safe default: yes.
6. **Only the dropdown label, or also a note on the page?** Criterion 1 asks only for the choice to be marked. — Recommendation: the label only, unless the ux-designer marks a note as required. The marked choice already explains itself and stays visible while you edit. — Safe default: yes.
7. **Code vs docs:** none found. The docs don't describe the edit page's current silent rewrite anywhere outside the backlog, so the Final step only adds the new behaviour.
