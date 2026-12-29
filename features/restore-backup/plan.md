# Plan — Restore from a backup file

Data model change: no schema change, no Dexie version bump, no migration. But restore **deletes and rewrites all data on the device**: every row in all 7 tables (`programs`, `workouts`, `exercises`, `ladderPresets`, `sessions`, `sets`, `bodyMetrics`) is replaced by the file's records, which are written exactly as saved (same `id`, same `modifiedAt`, nothing added or bumped). It only runs after a typed confirmation, in one transaction. This is the third thing that removes Set rows (after "Erase all my data" and `deleteEmptySession`). Nothing can shift because the whole database is replaced at once.
App code files touched: 4 — `backup.js` (new), `settings.js`, `db.js`, `library-check.js`   (each step touches ≤ 3)
Other files touched: `sw.js` (add `./backup.js` to `SHELL_FILES`, `CACHE_NAME` `gym-tracker-v9` → `gym-tracker-v10`), `docs/requirements.md`, `docs/user-flows.md`, `docs/data-model.md`, `docs/architecture.md`, `docs/design-spec.md`, `docs/backlog.md`
Mid-build check: after Step 3. It's the first step that overwrites the whole database. The owner should restore a real backup on the local copy, check that every screen matches, and run the "nothing changes when it fails" test before the docs step.
Screen changes: yes (Settings → Backup gets two new actions, plus a new restore review page and confirmation)

## What and why (plain language, 3–6 lines)
Today the full JSON backup can only be downloaded from inside Check my library, and it can't be loaded back, so it's only a safety net on paper. This feature adds two things to Settings → Backup:
1. A plain "download a full backup" button.
2. A "restore from a backup" action. You pick the file and the app checks it is a real gym-tracker backup. It then shows what's in the file next to what's on the phone now, offers to save the phone's current data first, and asks you to type a word. Only then does it replace everything in one go: either it all works, or nothing changes.

After a restore the app reloads, the same way it does after Erase all, so every screen shows the restored data.

## Files to change
- `backup.js` (new): everything about the backup file, with no screen code.
  - The list of the 7 table names (written once).
  - `downloadFullBackup()`, moved here unchanged from `library-check.js`.
  - A function that reads a picked file and checks it. It returns either the parsed backup or a reason it was refused.
  - A function that counts what a backup holds and what the device holds, using the same counts for both.
- `db.js`: new `replaceAllData(data)` next to `eraseAllData`. In one Dexie transaction over all 7 tables it clears each table and `bulkPut`s the file's records exactly as they are. A failure anywhere rolls the whole thing back.
- `library-check.js`: remove `downloadFullBackup` (it now lives in `backup.js`) and the `todayString` import that only it used.
- `settings.js`:
  - In the "Backup" card: the download button and the restore button.
  - A hidden file picker.
  - A new restore review view (like the existing `view === 'check'` sub-view), the typed confirmation, then the write, a success notice and a reload.
  - Check my library's "1. Download a backup" now imports `downloadFullBackup` from `backup.js`.
- `sw.js`: add `'./backup.js'` to `SHELL_FILES` and bump `CACHE_NAME` to `gym-tracker-v10`. Without this the app breaks offline.

## Steps

### Step 1 — Shared backup file + "Download a full backup" in Settings
- Files: `backup.js` (new), `library-check.js`, `settings.js` (+ `sw.js` cache bump)
- What to do:
  - Create `backup.js`. Move `downloadFullBackup` into it from `library-check.js` without changing what it does: same file name `gym-tracker-backup-YYYY-MM-DD.json`, same `{ app: 'gym-tracker', schema: 1, savedAt, data }` shape. Export the table list (`BACKUP_TABLES`, the same 7 names as `const tables = [...]` inside `downloadFullBackup` today) and use it there.
  - In `library-check.js`, delete `downloadFullBackup` and drop `todayString` from its `import { MODES, todayString } from './util.js'` line.
  - In `settings.js`:
    - Change `import { checkLibrary, downloadFullBackup, convertLibrary } from './library-check.js'` so `downloadFullBackup` comes from `./backup.js`.
    - In `render()`, inside the card under `<div class="section-label">Backup</div>`, add a download-full-backup button with a one-line note (wording from the ux-designer). The note should say it saves everything on the device as one file that can be restored later. On tap, call `downloadFullBackup()` in try/catch. On failure show `noticeSheet` (nothing changed) and send the detail to `console.error`, following the `st-export` handler.
  - `sw.js`: add `'./backup.js'` to `SHELL_FILES`, `CACHE_NAME` → `'gym-tracker-v10'`.
- How the owner tests it:
  1. Reload the local copy twice.
  2. Today → gear → Settings. The Backup section shows the new download button next to Export data (CSV).
  3. Tap it. A file named `gym-tracker-backup-<today>.json` downloads.
  4. Settings → Check my library. If it shows a "Convert" card, tap "1. Download a backup": it still downloads the same kind of file and "2. Convert" unlocks. (If there's nothing to convert, skip this part.)

### Step 2 — Pick a file, check it, show the review (writes nothing)
- Files: `backup.js`, `settings.js`
- What to do:
  - **Picking the file (CSP-safe):** `settings.js` creates an `<input type="file" accept="application/json,.json">` from JS, keeps it hidden, adds it to the section, and a restore button in the Backup card triggers `.click()` on it. Listen for `change`, read the file with `await file.text()` (no inline script, no network, so the CSP is fine), then clear the input's value so the same file can be picked again. Pressing Cancel in the picker does nothing.
  - **Checking it (`backup.js`), strict about the shape, light on content:**
    1. Refuse a file larger than a sanity cap (recommend 50 MB; see Questions) before reading it.
    2. `JSON.parse` fails → refused: "not a backup file".
    3. `app !== 'gym-tracker'` → refused: "not a gym-tracker backup".
    4. `schema !== 1` → refused. Newer or older both mean "this app can't read this backup". Only schema 1 has ever existed.
    5. `data` missing, or any of the 7 tables missing or not an array → refused: "incomplete backup".
    6. Every record in every table must be an object with a non-empty string `id` → otherwise refused: "damaged backup".
    7. Extra top-level fields and extra keys inside `data` that aren't one of the 7 tables are ignored and never written (see Questions).
    8. `savedAt` isn't required. When it's missing or not a number, the review says the date is unknown.
    9. No deeper checks: links between tables, or field shapes by mode. A file this app wrote is always consistent, and anything the database itself rejects gets rolled back in Step 3.
  - A refused file shows one `noticeSheet`. It says what was wrong (in plain words, from the ux-designer) and that nothing was changed. The parse error goes to `console.error` only.
  - **Counts (`backup.js`, one function used for both sides):**
    - programs (`programs.length`)
    - days (`workouts.length`)
    - exercises
    - workouts (`sessions.length`)
    - logged sets (sets with `done === true`)
    - body measurements (`bodyMetrics.length`)
    - ladder presets (see Questions)
    - The active program's name, if any (see Questions).
    - The device side reads the same tables from Dexie with `toArray()` and counts the same way.
  - **Review view in `settings.js`:** add a third view next to `'check'`. In `render()`, `if (view === 'check') return renderCheck(onBack);` gets a sibling for the restore view. Keep the parsed backup in a module-scoped `let` and reset it in `renderSettingsScreen` alongside `backupFile` / `convertResult`. It shows:
    - a back button to Settings;
    - when the file was saved (human date and time from `savedAt`);
    - the file's counts next to this device's counts;
    - a plain statement that everything on this device is **replaced, not merged**;
    - a "download a backup of this phone first" button (reuses `downloadFullBackup`; afterwards the note names the saved file, like Check my library's `backupFile` note);
    - the "replace everything" button. In this step it does nothing yet (or shows a `noticeSheet` that says it's coming), because Step 3 wires it up.
  - Reuse existing classes (`.card`, `.note`, `.section-label`, `.check-line` with `.k`, `.btn`, `.btn-soft`, `.btn-danger` / `.btn-clay`). No `style.css` change. If the ux review needs new styling, that is a plan change: add `style.css` as a file.
- How the owner tests it (test files under *Test data needed*):
  1. Reload twice. Settings → the restore button opens the phone/computer file picker. Cancel → nothing happens.
  2. Pick `not-json.json` → notice saying it isn't a backup, nothing changed.
  3. Pick `wrong-app.json` → notice: not a gym-tracker backup.
  4. Pick `schema-2.json` → notice: this version of the app can't read it.
  5. Pick `missing-table.json` → notice: incomplete.
  6. Pick the real backup from Step 1 → the review page shows the saved date and time, and the file's counts equal this device's counts (it's the same data). Back returns to Settings.
  7. Pick an older backup (from before logging the extra workout) → the file's counts are lower than the device's.
  8. Nothing on Today, Program, Exercises, Body or Past workouts has changed after any of this.

### Step 3 — The restore itself (mid-build check after this step)
- Files: `db.js`, `settings.js`
- What to do:
  - `db.js`: add `replaceAllData(data)` next to `eraseAllData`. Inside one `db.transaction('rw', <all 7 tables>, async () => { ... })`, for each table `await db[t].clear()` then `await db[t].bulkPut(data[t])`.
    - Records are written exactly as in the file: no `newId()`, no `now()`, no field changes.
    - **Don't catch errors inside the transaction.** An uncaught error is what makes Dexie roll everything back.
    - **Don't await anything that isn't Dexie inside it** (file reading and parsing happen before, in Step 2). Other awaits can make IndexedDB commit early.
    - Add a short comment on the why: one transaction, so a failure leaves the device as it was.
    - Take the table list as the explicit 7 tables, like `eraseAllData`. `db.js` must not import `backup.js`, because `backup.js` imports `db.js`.
  - `settings.js`, the "replace everything" button:
    1. If the device has any data (any count above 0) and the "download this phone first" button hasn't been used on this review, the button stays disabled. This is the same lock as Check my library's "2. Convert" (see Questions; recommended: required).
    2. On tap: `confirmSheet({ ..., danger: true, requireText: <a word, like Erase's 'ERASE'; the ux-designer picks it> })`. The message repeats that everything on the device will be replaced.
    3. When confirmed: `await replaceAllData(backup.data)` in try/catch.
       - **Failure:** `console.error` + `noticeSheet` saying the restore failed and the device is exactly as before; stay on the review.
       - **Success:** `await noticeSheet(...)` saying the restore worked (and maybe what came back). When it closes (OK or backdrop), `location.reload()`.
  - **Why a reload, not a re-render:** after the restore, many screens hold module-scoped state that points at ids that may no longer exist: `exercises.js` `historyExerciseId` / `historyReturn`, `past-workouts.js` `openSessionId`, `programs.js` `currentWorkoutId`, `progress-screen.js` `cachedStates`, `home.js` `lastArgs`, `body.js` `formDate`, `onboarding.js` `step`. A reload wipes all of it, runs the router's normal start (welcome screen if the file had no programs, otherwise Today), and is exactly what "Erase all my data" already does (`await eraseAllData(); location.reload();`). The success notice is shown **before** the reload, so no flag has to survive it (the app uses no `localStorage` / `sessionStorage`, and that stays true).
  - **A live workout:** Settings can only be reached from Today. Leaving the session screen goes through `leaveSessionScreen`, which removes the `beforeunload` handler and stops the timers, so the reload isn't blocked and no session timer runs during a restore. A workout that was open on the device is simply replaced. A workout that was open in the file stays open only if its last activity is under 12 h ago, which is the existing rule applied to the saved `modifiedAt`.
- How the owner tests it (**mid-build check**):
  1. On the local copy, with the test data below: Settings → download a full backup (call it backup A). Then log one more set in a new workout and add a body measurement for today.
  2. Settings → restore → pick backup A. The review shows the file's counts one workout, a few logged sets and one measurement lower than the device's.
  3. The replace button is locked. Tap download-this-phone-first (backup B downloads) → the replace button unlocks.
  4. Tap replace → the confirmation asks you to type the word. Until it's typed exactly, the button stays disabled. Type it → confirm.
  5. A notice says it worked → OK → the app reloads to Today.
  6. Check that the extra workout and today's measurement are gone. Past workouts, Progress, Program (same active program), Exercises and Body match how they were when backup A was made. Exercise History shows the same PRs. No old workout shows "Resume".
  7. Restore backup B the same way → the extra workout and measurement are back.
  8. **Nothing-changes-on-failure test:** pick `duplicate-body-date.json` (the lead makes it; see below). It passes the review, but the restore fails because two measurements share a date. Expected: a notice says it failed, and every screen is exactly as before (B's data still there).

### Final step — Docs and backlog
- Files: `docs/requirements.md`, `docs/user-flows.md`, `docs/data-model.md`, `docs/architecture.md`, `docs/design-spec.md`, `docs/backlog.md`
- What to do:
  - `requirements.md`, under "### Settings ✅": add the download-full-backup and restore bullets. Restore covers: the file checks, the review with both sets of counts, download first, the typed word, all-or-nothing, the reload.
  - `user-flows.md`, "## Flow 7: Settings": add the download step, and the restore flow step by step (pick → refused notice / review → download first → replace → typed confirmation → success notice → reload; or failure notice, nothing changed).
  - `data-model.md`, "## Files the app produces": the JSON backup is now also made from Settings → Backup and can be restored. Replace "There is no restore yet (`backlog.md`)" with the restore rules: `app`/`schema` checks, all 7 tables required, unknown keys ignored, records written exactly as saved (same ids and `modifiedAt`), one transaction. In "### Set" → "How set rows behave", the sentence "Set rows are removed in only two cases" becomes three cases, adding restore (whole database replaced). Same for the Session note "Apart from this, only "Erase all my data" removes sessions."
  - `architecture.md`:
    - file layout: add `backup.js`. Change the `library-check.js` line ("preview, JSON backup, calisthenics conversion"; the backup moved) and the `settings.js` line.
    - "Files leave the device only when…": the JSON backup is now in Settings → Backup as well as Library check. Add that a backup file can be read back in by restore (still no network).
    - In "Rules every change must follow", the "Never delete a Set row" bullet: add `replaceAllData` as a whole-database replace, like Erase all.
    - Change "currently `gym-tracker-v9`" to v10.
  - `design-spec.md`: the "*Settings*" line gets the new Backup actions, and a new "*Restore review*" line describes the page's layout.
  - `backlog.md`: remove "### Restore from a backup file" from Ready. If the owner wants restore from the welcome screen (see Questions), add it as an Idea.
  - The lead: add a CLAUDE.md decisions-log entry. Also add restore to the "Never delete a Set row" hard-rule paragraph, which today names only `deleteEmptySession` and Erase all.
- How the owner tests it: nothing new on screen. Skim `docs/user-flows.md` Flow 7 and check it matches what you did.

## Test data needed
On the local copy (http://localhost:8000; it has none of the phone's data):
1. Load a sample program (if the local copy is empty: welcome → Start with a sample → pick one → Start).
2. Log two workouts: start a day, log at least 3 sets, Finish. Do this twice (two different days, or the same day twice).
3. Body tab → log one measurement (any values).
4. Settings → download a full backup (after Step 1) = **backup A**. Keep it in Downloads.
5. For the Step 3 test: log one more workout and a measurement after making backup A.
6. **Bad files for Step 2**: the lead creates them (not committed, e.g. in the session scratchpad or the git-ignored part of `features/restore-backup/`), each a copy of backup A with one change:
   - `not-json.json`: the text cut off halfway.
   - `wrong-app.json`: `"app"` changed to something else.
   - `schema-2.json`: `"schema": 2`.
   - `missing-table.json`: the `"sets"` table removed.
   - `duplicate-body-date.json`: a second `bodyMetrics` record with a new `id` but the same `date` as the existing one. Valid shape, so it reaches the write and fails there (unique `&date` index). This is the rollback test.

## Docs the next agents should read
- `features/restore-backup/story.md`
- `docs/data-model.md` (all tables; "## Files the app produces"; "How set rows behave")
- `docs/architecture.md` ("State management", "Rules every change must follow", "Offline")
- `docs/user-flows.md` Flow 7 and `docs/design-spec.md` the "*Settings*" and "*Library check*" lines (ux-designer, builder)
- Code: `settings.js`, `library-check.js`, `db.js` (`eraseAllData`), `ui.js` (`openSheet`, `confirmSheet` `requireText`, `noticeSheet`), `sw.js`

## Risks
- **Overwriting the real phone's data.** The local copy can't test the real phone data. The first restore on the phone after going live is the risky moment. The required download-first lock (Step 3) protects against it. Also recommend the owner downloads a backup on the phone right after the push, before trying restore.
- **iPhone file picker.** `accept="application/json,.json"` can grey out `.json` files on some iOS versions, and this can only be tested on the phone after the push (localhost isn't reachable from the phone). Fallback if it happens: drop the `accept` filter. The file check in Step 2 still refuses anything that isn't a backup. That would be a one-line fix after Gate 2.
- **The rollback depends on two coding rules in `replaceAllData`:** no try/catch inside the transaction, and no awaits that aren't Dexie inside it. Breaking either can leave a half-restored database. The mid-build duplicate-date test proves the rollback works.
- **Hand-edited or foreign files** with the right shape but broken links (a set pointing at a missing session) would load, because the checks are deliberately light. Only files this app wrote are expected.
- **Restoring an empty backup** (0 programs) reloads to the welcome screen. That's correct, but it may surprise. The review's counts show it beforehand.
- **Size/performance:** not a real concern. A year of training is roughly 5,000 sets, about 1–2 MB of JSON. Parsing it and writing in one transaction takes well under a few seconds on a phone. The size cap only stops someone picking a huge wrong file by mistake.
- **A restore from a fresh, empty device isn't directly reachable.** With 0 programs the router shows the welcome screen, which has no gear, so Settings can't be opened. Workaround that adds no data: welcome → "Build my own" → tap the Today tab → gear → Settings → restore. See Questions.
- **Stale comments:** the `db.js` comment above `eraseAllData` says "see body.js" (the erase is in `settings.js`). The `library-check.js` header says "Nothing in this file writes to the database" (but `convertLibrary` writes). Both files are touched by this plan; see Questions.

## Questions / blockers
1. **Add a plain "Download a full backup" button to Settings → Backup in this feature?** — Recommendation: yes. A restore that can only be fed from a button hidden inside Check my library is hard to use, and the same button powers "back up this phone first" on the review. Cost: one button, no new logic. — Safe default: yes
2. **Move `downloadFullBackup` into a new shared `backup.js` (instead of importing it from `library-check.js` or copying it)?** — Recommendation: move it. Backup and restore then share one table list and one file format in one place. Copying would let the two drift apart, and importing from `library-check.js` ties restore to an unrelated feature. Cost: one more app file (4 instead of 3) and a new file in `sw.js` (cache bump to v10). — Safe default: yes
3. **How strict should the file check be?** — Recommendation:
   - **Strict on shape:** valid JSON, `app === 'gym-tracker'`, `schema === 1` (refuse any other number, newer or older), all 7 tables present as lists, every record has a text `id`.
   - **Lenient on the rest:** extra fields and unknown tables are ignored and not written, and a missing `savedAt` shows as unknown.
   - **No deep content checks.** Anything the database itself rejects is rolled back.
   - This catches every realistic mistake (wrong file, cut-off download, a future version's file) without false alarms on real backups. — Safe default: yes
4. **"Download this phone's data first": required or optional?** — Recommendation: **required whenever the device has any data** (the replace button stays locked until it's tapped, like Check my library's "2. Convert"), and skipped when the device is empty. Restore destroys everything on the device, and one extra tap is cheap insurance against restoring the wrong file. On an empty phone there's nothing to save, so no lock. — Safe default: yes (it can be loosened to optional later)
5. **Review as a page or a sheet?** The draft criterion 4 says "the sheet offers downloading a backup first". — Recommendation: a **review page inside Settings** (like Library check) for the two sets of counts and the download-first button, then the existing `confirmSheet` with a typed word for the final yes. A side-by-side comparison is cramped in a bottom sheet, `confirmSheet` already does typed confirmation, and this reuses both patterns instead of building a new kind of sheet. Criterion 4 would then read "the review offers…". — Safe default: yes
6. **After a successful restore: reload the page or re-render the screens?** — Recommendation: **reload** (`location.reload()`), with the success notice shown just before it. It's what Erase all already does. It's the only way to be sure no screen still holds a pointer to old data (several modules keep ids in module `let`s), and it needs no storage flag. Cost: a one-second reload. — Safe default: yes
7. **What counts to show?** — Recommendation: the six in the draft criteria (programs, days, exercises, workouts = sessions, logged sets = `done` sets, body measurements), plus **ladder presets** (they're replaced too, and the hard rule says show what will be lost), plus **the active program's name** on each side (the quickest way to recognise which backup it is). "Workouts" counts every session, including empty ones, so the two sides are counted the same simple way. — Safe default: yes
8. **A size cap on the picked file?** — Recommendation: refuse files over 50 MB with the "not a backup" notice. Real backups are around 1–2 MB, so a cap only stops an accidental huge pick from freezing the phone. — Safe default: yes
9. **Restore from the welcome screen (fresh or erased phone)?** With 0 programs the app shows the welcome screen and Settings can't be reached, yet a new phone is the main reason to restore. — Recommendation: **not in this feature** (it touches `onboarding.js` and the router, and the screen design). Use the workaround (welcome → "Build my own" → Today tab → gear → Settings → restore, which creates nothing). Add "Restore from the welcome screen" to the backlog as an Idea in the final step. If you want it now, it's a plan change: one more step and about 2 more files. — Safe default: yes
10. **Fix two out-of-date code comments in files this plan already touches?** The `db.js` comment above `eraseAllData` says "see body.js", but the erase is in `settings.js`. The `library-check.js` header says "Nothing in this file writes to the database", but `convertLibrary` writes. — Recommendation: yes, fix both in the step that touches the file (Step 1 for `library-check.js`, Step 3 for `db.js`). They're comments only, with no behaviour change. — Safe default: yes
