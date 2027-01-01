# QA report — edit-set-removed-level — round 2

Overall: PASS

## Test data (do this first)
On http://localhost:8000 (it has the 76 starter exercises and no programs). **Reload twice** after the update so the new `set-editor.js` and `util.js` are served.
1. Welcome → **Build my own** → create a program (goal 3).
2. Exercises → **New exercise**:
   - "Test Ladder", Bodyweight ladder, levels "Easy", "Medium", "Hard".
   - "Test Hold", Skill-hold, levels "Tuck", "Straddle", "Full".
   - "Quote Ladder", Bodyweight ladder, levels `Top "X" & <Y> 'Z'` first, then `Easy`. Type the first level exactly like that (double quotes, ampersand, angle brackets, single quotes).
3. Program → add "Day A" with Test Ladder (target Easy, 3 sets × 5) and Test Hold (target Tuck, 2 sets × 20 s). Add "Day B" with Quote Ladder only (Add exercise gives the target `Top "X" & <Y> 'Z'` × 5).
4. **Workout 1:** Today → start Day A.
   - Test Ladder: tap the "Hard" chip, log set 1 (Hard carries to sets 2 and 3), log set 2, don't log set 3.
   - Test Hold: on the setup screen pick "Straddle", log one hold; leave the second.
   - Tap **Finish workout** (set 3 and the leftover hold become skipped, still holding their levels).
5. **Workout 2:** start Day A again, log all 3 Test Ladder sets on "Medium", finish.
6. **Workout 3:** start Day B. The level chip `Top "X" & <Y> 'Z'` is chosen; log 1 set (you may tap the chip; with the fix it stores the full name). Add a note to that set: `felt "easy" & <fast>`. Finish.
7. Exercises → Test Ladder → Edit exercise → × on "Hard" → Save exercise (no sheet; no day targets Hard).
8. Exercises → Test Hold → Edit exercise → × on "Straddle" → Save exercise.
9. Exercises → Quote Ladder → Edit exercise. First check the first level box reads the whole `Top "X" & <Y> 'Z'` (round 1 would have shown only `Top `). Then × on that first box → Save exercise → the "Remove … from Quote Ladder?" sheet appears (Day B targets it) → **Remove level**.
10. Exercise History for Test Ladder, Test Hold and Quote Ladder still shows rows reading "Hard", "Straddle" and `Top "X" & <Y> 'Z'`. That's the starting point.

## Acceptance criteria

### 1. "On the shared edit page (Exercise History or Past workouts → tap a set) of a bodyweight-ladder or skill-hold set whose level is no longer in the ladder, the level dropdown shows that set's own level name as the selected choice, marked plainly as no longer in the ladder (ux-designer writes the words), followed by the ladder's current levels."
- Code check: PASS — `set-editor.js:21` (`removedRung`: non-empty text, `rungPos` -1) and `set-editor.js:25` (one extra `selected` option first, label `{level} (removed)`, then the ladder's options). Unchanged since round 1; the `util.js` change only affects how the text is escaped, not what is shown.
- Since last round: unchanged pass
- Owner test: Exercises → Test Ladder → Past sessions → workout 1 → tap a logged "Hard" set. The Rung box reads **"Hard (removed)"**. Open it: "Hard (removed)" first, then Easy, Medium (Hard not listed again). Test Hold → the Straddle set: "Straddle (removed)" first, then Tuck, Full. Quote Ladder → workout 3's set: the box reads `Top "X" & <Y> 'Z' (removed)`, with every character shown as typed (no `&quot;`, `&amp;` or `&lt;` visible), then Easy. Repeat from Today → Past workouts → workout 1 → a Hard set: same.

### 2. "Saving changes without touching the level keeps the set's level exactly as logged. Only the fields I changed are different."
- Code check: PASS — `escapeHtml` (`util.js:38-42`) now ends with `.replace(/"/g, '&quot;')`, so the extra option's `value="…"` (`set-editor.js:25`) holds the whole name: `"` → `&quot;`, `&` → `&amp;`, `<` → `&lt;`, `>` → `&gt;`, `'` is left as is (safe inside a double-quoted attribute). The browser un-escapes the attribute, so `document.getElementById('es-rung').value` at Save (`set-editor.js:103` ladder, `:105` hold) returns the exact stored name, and `updateSet(…, { touch: false })` (`:108`) writes it back unchanged. The escaping order is right: `textContent`/`innerHTML` turns `&` into `&amp;` first, then the `"` replacement adds `&quot;`; the `&` of the new `&quot;` is not escaped again, so nothing is double-escaped. The note box (`set-editor.js:48`) is fixed the same way, so a note with `"` also saves back whole.
- Since last round: fixed
- Owner test:
  - On a Test Ladder "Hard" set change only the reps 5 → 6 → **Save changes**. The row reads "Hard × 6" (not "Easy × 6"). Tap it again: still "Hard (removed)".
  - On Test Hold's Straddle set change only the seconds → Save: the row still reads "Straddle · …s", quality unchanged.
  - On Quote Ladder's workout 3 set (the round 1 failure) change only the reps 5 → 6 → Save changes. The row reads `Top "X" & <Y> 'Z' × 6` and the note `felt "easy" & <fast>` is still whole. Tap it again: the box still reads `Top "X" & <Y> 'Z' (removed)` and the Note box shows `felt "easy" & <fast>` in full. (Round 1 would have saved the level as `Top ` and cut the note at the first `"`.)

### 3. "I can still pick one of the ladder's current levels instead; saving then stores that level."
- Code check: PASS — unchanged: picking a current option changes `es-rung`'s value; Save writes it (`set-editor.js:103`/`:105`); on reopening `removedRung` is false.
- Since last round: unchanged pass
- Owner test: on the other logged Hard set pick "Medium" → Save changes. The row reads "Medium × 5". Tap it again: Easy, Medium only, Medium chosen, no "(removed)" choice.

### 4. "Sets whose level is in the ladder work exactly as today (the dropdown shows only the ladder's levels, nothing new)."
- Code check: PASS — with `removedRung` false the select is the old line (`set-editor.js:25`). The only difference from before is the `util.js` fix, which changes nothing for names without `"` and makes names with `"` work where they used to be cut off (an improvement, nothing new on screen).
- Since last round: unchanged pass
- Owner test: open a workout 2 set ("Medium"). The list shows only Easy, Medium, Medium chosen. Save changes without touching anything: the row is unchanged.

### 5. "'Mark skipped', 'Mark not skipped' and 'Clear set' work as today. No set row is added or deleted; the set's `modifiedAt` follows today's edit rule (`touch: false`)."
- Code check: PASS — `set-editor.js:63-95` unchanged; Save still `{ touch: false }` (`:108`); no add/delete call. Cleared set: `rung` null → no extra choice (`:21`).
- Since last round: unchanged pass
- Owner test: workout 1's skipped Test Ladder set 3: the list shows "Hard (removed)". Tap **Mark not skipped**: the row shows "Not logged"; open it again: still "Hard (removed)". Tap **Mark skipped**. Then **Clear set** → confirm: the row shows Skipped. Open it again: no Mark/Clear pills, the cleared note, and the list starts on Easy with no "(removed)" choice. Tap Back without saving. Finally Today still shows **Start workout** for Day A and Day B, not Resume.

### 6. "The other removed-level effects listed in the backlog (false PR / Level-up, trend dip, open workout, rename-to-removed-name) are out of scope and stay in the backlog (architect says where they go)."
- Code check: PASS — `docs/backlog.md` Idea "Sets on a removed level in history (added 2027-01-01)" present, unchanged since round 1.
- Since last round: unchanged pass
- Owner test: open `docs/backlog.md` → Ideas: the entry is there.

### 7. "Engine untouched, no schema change."
- Code check: PASS — app files changed: `set-editor.js` and `util.js` (`escapeHtml` only, a display helper; not used by `progression-rules.js` or `progression.js` judging). No Dexie version change. No §7 scenario affected.
- Since last round: unchanged pass
- Owner test: optional: `engine-test.html`, reload twice, Run all scenarios → all pass.

### 8. "Docs (`requirements.md`, `user-flows.md`, anything describing the edit page) describe the new behaviour; the bug is removed from `docs/backlog.md`."
- Code check: PASS — docs unchanged since round 1 and still match; the `CLAUDE.md` entry now also records the `util.js` change and why. No doc describes `escapeHtml`'s escaping (`architecture.md:44` only lists the name), so nothing there is out of date.
- Since last round: unchanged pass
- Owner test: none needed.

## escapeHtml regression check (all 150 callers read)
- Every call puts the result into HTML that the browser parses: text between tags, a double-quoted attribute (`value`, `data-*`, `title`, `aria-label`), or a `<textarea>` body (`plan-import-screen.js:49`, `ui.js:261`, `session.js:616`, `plan-prompt-test.js:154`), where `&quot;` is decoded back to `"` as well. So `&quot;` never shows literally; the copy-by-hand box's text (the AI instructions and the plan text, full of `"`) still copies exactly.
- No caller compares the result with raw text, assigns it to `.value` / `.textContent`, uses it in a `querySelector` (the two template selectors, `router.js:51` and `session.js:672`, don't use it), or writes it to the CSV (`export.js:11` has its own CSV quoting) or the clipboard.
- No value is escaped twice (no `escapeHtml(escapeHtml(…))`, and no caller passes an already escaped text into `noticeSheet` / `confirmSheet` / `copyTextOrShow`, which escape their own inputs).
- `titleHtml` (`util.js:47`) runs its hyphen regex on the escaped text; `&quot;` has no hyphen and no space, so entities are never split (same as `&amp;` before).
- `data-rung` / `data-muscle` read back through `dataset` now return the full name for a `"` too (session chips, import chips): fixes the same weakness, no regression.
- Result: no regression found.

## Rule checks
- UX required changes all done: yes (none were required; wording used exactly).
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok — the fix is in the shared helper, not a local parallel.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a (no new file; `util.js` is already cached).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok — `util.js` is outside the plan's one file, but approved by the owner (decisions.md entry 2) and recorded in the `CLAUDE.md` entry.

## Questions / blockers
1. The cached copy: `util.js` changed but `CACHE_NAME` was not bumped. That matches the project rule (bump for a new file; the cache refreshes in the background, so a change shows on the second reload). Recommendation: no action; the owner reloads twice. Safe default: yes.
2. (From round 1, still true) Save on a skipped set logs it, now also on its removed level — documented. Recommendation: no action. Safe default: yes.
3. (From round 1, still true) A set on a removed level still ranks below the easiest level (covered by the new Idea). Recommendation: no action. Safe default: yes.
