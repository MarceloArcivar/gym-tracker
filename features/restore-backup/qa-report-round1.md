# QA report — Restore from a backup file — round 1

Overall: PASS

## Test data (do this first)
The local copy (http://localhost:8000) doesn't need a backup of its own. Use the test files already in `Downloads/gym-restore-test/`:
- `test-backup.json`: a good backup. Active program "Restore Test Program", 2 programs, 1 day ("Test Day A"), 3 exercises (Test Bench Press, Test Pull-up, Test Handstand), 2 workouts (20 Dec and 23 Dec, all 8 sets logged in each = 16 logged sets), 2 measurements, 1 ladder preset ("Test Ladder").
- `not-json.json`, `wrong-app.json`, `schema-2.json`, `missing-table.json`, `duplicate-body-date.json`: the bad copies.

Steps:
1. Start the local copy and open http://localhost:8000. Reload twice so the new offline cache (v10) is used.
2. If the welcome screen shows, tap Start with a sample, pick any sample, tap Start. You now have some phone data: one program, its days and exercises.
3. Optional (makes the comparison clearer): start a day on Today, log 3 sets, tap Finish. Body tab: log one measurement for today.

## Acceptance criteria

### 1. "Settings has a way to **download a full backup** (the same JSON file Check my library makes) and a **Restore from a backup** action, both in the Backup section."
- Code check: PASS. `settings.js:79-91` puts three cards under "Backup" in the order the UX review asked for: Download a full backup, Restore from a backup, Export data (CSV). `st-backup` calls the shared `downloadFullBackup` (`settings.js:120-127`, with an error notice). `backup.js:6-21` is the function moved unchanged from `library-check.js` (same file name, same `{ app, schema: 1, savedAt, data }` shape, same 7 tables through `BACKUP_TABLES`). Check my library's "1. Download a backup" uses the same import (`settings.js:8`, `settings.js:312-321`).
- Owner test: Today → gear. Under Backup you see three cards: **Download a full backup**, **Restore from a backup**, **Export data (CSV)**, each with a one-line note. Tap Download a full backup: a file `gym-tracker-backup-<today>.json` downloads. The Erase all note at the bottom now ends "Download a full backup first if you want to keep it."

### 2. "Restore lets the owner pick a file from the phone. If the file is not a gym-tracker backup (wrong `app`, unknown `schema`, not valid JSON, or missing tables), a notice says so and **nothing is changed**."
- Code check: PASS.
  - The hidden file input is created from JS, not inline HTML (`settings.js:106-115`). Its value is cleared so the same file can be picked again, and Cancel does nothing because there's no file.
  - `readBackupFile` checks in this order (`backup.js:53-82`): size over 50 MB, file can't be read, not JSON, `app`, `schema === 1`, `data` an object, all 7 tables are lists, every record is an object with a non-empty text `id`. It returns a reason and never touches the database.
  - On any refusal, `pickBackupFile` shows the matching notice and returns before anything else runs (`settings.js:51-56`). Every reason has an entry in `REFUSED` (`settings.js:20-28`).
  - A failed phone-count read also stops with a notice (`settings.js:57-64`). `countPhoneData` only reads (`backup.js:98-102`).
  - No refusal path reaches `replaceAllData`. That is only called from the confirmed Replace button (`settings.js:227`).
- Owner test: Settings → **Restore from a backup**.
  1. In the file picker tap Cancel. Nothing happens, and you stay on Settings.
  2. Pick `not-json.json`. Notice: "That isn't a backup file / It couldn't be read…". OK.
  3. Pick `wrong-app.json`. Notice: "That isn't a gym tracker backup".
  4. Pick `schema-2.json`. Notice: "This backup can't be read".
  5. Pick `missing-table.json`. Notice: "This backup is incomplete".
  6. Each notice ends "Nothing was changed." Afterwards, Today, Program, Exercises and Body still show the sample program exactly as before.

### 3. "For a valid file, before anything is written, the app shows **what the file contains** (when it was saved; how many programs, days, exercises, workouts, logged sets and body measurements) next to **what is on this device now** (same counts), and says plainly that everything on the device will be **replaced**, not merged."
- Code check: PASS. `renderRestore` (`settings.js:162-197`) shows two stacked cards: "In the file" (Saved + counts) and "On this phone now" (the same rows, in the same order, from `countRowsHtml`, `settings.js:150-160`). Both sides are counted by one function, `countBackupData` (`backup.js:84-96`). Zeros show as "0". The always-shown `warn-note` says that nothing is merged, plus the extra sentence when the file has 0 programs (`settings.js:181`). Nothing is written while the review is built.
- Owner test: Settings → Restore from a backup → pick `test-backup.json`. The **Restore a backup** page shows:
  - **In the file:** Saved "<a date around 24 Dec> at HH:MM", Active program "Restore Test Program", Programs 2, Days 1, Exercises 3, Workouts 2, Logged sets 16, Measurements 2, Ladder presets 1.
  - **On this phone now:** your sample program's name and its counts. Logged sets is 0 unless you did step 3 of the test data.
  - A clay warning saying everything is replaced and nothing is merged.
  - Tap back ("Settings"). You return to Settings and nothing has changed.

### 4. "The restore only runs after a **typed confirmation** (like Erase all my data's "ERASE"), and the review offers downloading a backup of this phone first (required when the phone has data)."
- Code check: PASS.
  - When the phone has any data, the Replace button is `disabled` until `phoneBackupFile` is set (`settings.js:184-191`). The click handler checks the lock again (`settings.js:213`).
  - `phoneBackupFile` is cleared on every Settings opening (`settings.js:35`), on every new file (`settings.js:66`) and on Back (`settings.js:165`), so an unlock lasts one review only (UX Required 7).
  - A failed download leaves the button locked, with a notice (`settings.js:201-210`).
  - The final yes is `confirmSheet` with `danger: true` and `requireText: 'RESTORE'` (`settings.js:216-225`). Its OK button stays disabled until the trimmed input equals RESTORE exactly (`ui.js:163-166`).
  - An empty phone gets a single "Restore this backup" button with no backup step (`settings.js:192-196`).
- Owner test, continuing from criterion 3 (pick `test-backup.json` again if you went back):
  1. The Restore card shows **1. Back up this phone first**. **2. Replace everything on this phone** is faded and does nothing when tapped.
  2. Tap 1. A backup of the phone downloads. The note changes to "✓ Saved as **gym-tracker-backup-….json**…", the button now reads "Back up this phone again", and 2 is no longer faded.
  3. Tap Back, then pick `test-backup.json` again. Button 2 is faded again (the lock reset).
  4. Tap 1 again, then tap 2. A sheet titled "Replace everything on this phone?" mentions "2 programs, 2 workouts and 16 logged sets". **Replace everything** stays disabled while you type "restor" or "restore" in lowercase. It enables only on RESTORE.
  5. Tap Cancel. Nothing changes and you stay on the review.

### 5. "Restoring replaces **every table** with the file's contents **in one step**: if anything fails partway, the device data is left exactly as it was before (nothing half-restored), and a notice says it failed."
- Code check: PASS. `replaceAllData` (`db.js:336-344`) opens one `rw` transaction over all 7 tables, and for each table it awaits `clear()` and then `bulkPut(data[t])`. Inside the transaction there is no try/catch and no await that isn't Dexie. The file was already read and parsed in `pickBackupFile`.
  - In the bundled Dexie (3.2.7, `lib/dexie.mjs:1245`), a failing `bulkPut` (for example the unique `&date` on `bodyMetrics`, `db.js:14`) rejects with a BulkError. Uncaught, that rejects the transaction's scope, and Dexie aborts it, which rolls back the clears already done.
  - The error is caught only outside, in `settings.js:226-232`. That shows the "Couldn't restore the backup / Nothing was changed…" notice and stays on the review.
  - The table list in `db.js:337` is the same 7 tables as `BACKUP_TABLES` (`backup.js:4`), and `readBackupFile` guarantees all 7 are arrays.
  - The owner's mid-build duplicate-date test confirmed the rollback in practice.
- Owner test: Settings → Restore from a backup → pick `duplicate-body-date.json`. The review appears. Back up this phone first → Replace everything → type RESTORE → Replace everything. You get the notice "Couldn't restore the backup / Nothing was changed. Everything on this phone is exactly as it was." and stay on the review. Tap back to Settings, then back to Today. The sample program, its days, any workout you logged and your measurement are all still there, unchanged.

### 6. "After a successful restore, the app shows the restored data everywhere (Today, Progress, Program, Exercises, Body, Past workouts) with the restored active program, and a short confirmation says it worked."
- Code check: PASS. On success, `settings.js:233-234` awaits the "Backup restored" notice (it resolves on OK, backdrop tap or swipe; `ui.js:175-187`, `ui.js:100-111`) and then calls `location.reload()`. The reload clears every screen's module state, and the router's normal start shows Today, or the welcome screen when the file has no programs. `isActive` is written as saved, so the file's active program is the active one after the reload.
- Owner test: pick `test-backup.json` → 1. Back up this phone first → 2. Replace everything → type RESTORE → Replace everything. A notice says "Backup restored… The app reloads when you close this." Tap OK. The app reloads to Today, and:
  - Today shows "Restore Test Program" / Test Day A.
  - Program: "Restore Test Program" is active, and "Old Test Program" is under Other programs.
  - Exercises: Test Bench Press, Test Pull-up, Test Handstand. Each one's history shows the 20 Dec and 23 Dec workouts.
  - Body: 2 measurements.
  - Past workouts (from Today): exactly the two workouts, 20 Dec and 23 Dec.
  - Progress: shows the restored exercises.
  - The sample program you loaded earlier is gone.

### 7. "Records come back **exactly as saved** in the file (same ids, same `modifiedAt`), so restored old workouts don't become resumable and history, PRs and progression read the same as when the backup was made."
- Code check: PASS. `replaceAllData` passes the file's record objects straight to `bulkPut`, with no `newId()`, no `now()` and no field changes (`db.js:339-342`). The app registers no Dexie hooks or middleware (searched all `.js` files for `.hook(` / `.use(`: none), so nothing rewrites records on write. `readBackupFile` keeps each table's array as parsed (`backup.js:73`) and only drops unknown top-level keys. Whether a workout is open is still decided by `isSessionOpen` from the saved `modifiedAt` values (`db.js:190-192`). In the test file both workouts are fully logged and older than 12 h, so neither can be resumed.
- Owner test, after the restore in criterion 6:
  - Today offers **Start**, not **Resume**.
  - Past workouts: neither workout shows "In progress".
  - Test Bench Press → its history shows the same sets and PR tags as the file's two workouts (60 kg sets on 20 Dec and 23 Dec).
  - Finally, restore the phone backup you downloaded in criterion 6 step 1 (it has 0 or 1 logged workouts). Your sample program and anything you logged in the test-data steps come back, and a workout you finished doesn't show Resume.

### 8. "The docs describe the feature (`requirements.md`, `user-flows.md`, `data-model.md` backup format, `design-spec.md` Settings) and the item is removed from `docs/backlog.md`."
- Code check: PASS.
  - `docs/requirements.md` Settings has the two new bullets.
  - `docs/user-flows.md` Flow 7 has items 1–2 with the refusal notices, the review, the lock, RESTORE, success and failure.
  - `docs/data-model.md` has the JSON backup line and a new "Restoring a JSON backup" bullet; set rows are now removed in "three cases", and the Session note is updated.
  - `docs/design-spec.md` has the Settings line, a new *Restore review* line, and the confirm sheet mentions RESTORE.
  - `docs/architecture.md` has the file layout, how files leave and come in, the Set-row rule and v10.
  - `docs/backlog.md`: the Ready item is removed, the "Restore from the welcome screen" Idea is at the top of Ideas, and the two comment-fix Housekeeping items are removed (both fixes are in the diff: `db.js` "see settings.js", and the `library-check.js` header).
  - Every wording I checked matches the code.
- Owner test: skim `docs/user-flows.md` Flow 7, item 2, and check it matches what you just did.

## Rule checks
- UX required changes all done: yes. 1: card order and soft buttons (`settings.js:79-91`). 2: Erase note (`settings.js:102`). 3: stacked cards, same row order, 0 shown (`settings.js:150-179`). 4: Replace is `btn btn-ghost btn-clay check-convert` (`settings.js:190`). 5: warn-note always shown, plus the sentence for a file with no programs (`settings.js:181`). 6: "Couldn't open that file" and "Couldn't open the backup" notices (`settings.js:27`, `settings.js:61-62`). 7: lock reset per review (`settings.js:35, 66, 165`). All wording matches the UX review exactly.
- CLAUDE.md coding standards: ok.
  - Helpers reused: `escapeHtml`, `plural`, `humanDate`, `dateString`, `confirmSheet`, `noticeSheet`, `icon`.
  - No `alert` / `confirm`.
  - The only write is `replaceAllData`, straight to Dexie, followed by a reload.
  - No Set row is deleted outside the approved whole-database replace (now listed in the CLAUDE.md hard rule).
  - No cross-tab imports: `settings.js` imports `backup.js`, `db.js`, `ui.js`, `util.js`, `library-check.js` and `muscle-tagging.js`, none of them a tab.
  - No inline scripts: the file input is built in JS and its listeners are attached with `addEventListener`.
  - File-provided text shown on screen is escaped: the active program name via `escapeHtml` (`settings.js:152`), which uses `textContent` and is safe for any value type (`util.js:35-39`). Saved date: `settings.js:174`. Phone file name: `settings.js:188`. The confirm message is escaped by `confirmSheet` (`ui.js:155`). Counts are numbers.
- New files added to SHELL_FILES and CACHE_NAME bumped: ok. `./backup.js` added, `CACHE_NAME` is `gym-tracker-v10` (`sw.js`).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok. All 12 files are in the plan. CLAUDE.md is the lead's planned decisions-log and hard-rule edit. The extra `deleteEmptySession` comment edit in `db.js` is comment-only and logged in `decisions.md` #3.

## Questions / blockers
No blockers. Notes, none of them failures:
1. **A file with the same `id` twice in one table** would load without complaint (`bulkPut` keeps the last copy), so that table would come back one record short. Files the app writes can never contain this, and Gate 1 chose a light check on purpose. Recommendation: leave it. Safe default: yes.
2. **Double-tapping Replace** can open a second confirmation while the first restore runs (`decisions.md` #2). It is harmless: RESTORE must be typed again, and it restores the same file. Recommendation: leave it as logged. Safe default: yes.
3. **Untested by hand:** the 50 MB cap, "Couldn't open that file", "Couldn't open the backup" and "This backup is damaged" (there's no test file with a record missing its `id`). By code reading they all stop before any write (criterion 2). Recommendation: no extra test needed. If you want one, the lead can make a copy of `test-backup.json` with one `"id"` renamed to `"idx"`; it should show "This backup is damaged". Safe default: yes.
4. **iPhone file picker** (plan Risks): `accept="application/json,.json"` may grey out `.json` files on some iOS versions. This can only be checked on the phone after the push. Recommendation: right after going live, first tap Download a full backup on the phone, then try Restore from a backup → Cancel to check that the file can be picked. If it's greyed out, the fix is a one-line removal of `accept` (`settings.js:108`). Safe default: yes.
5. **Restore on a fresh or erased phone** needs the workaround in the backlog Idea: welcome → Build my own → Today tab → gear → Settings → Restore from a backup. That creates nothing, so the phone still counts as empty and gets the single "Restore this backup" button. Recommendation: include it in the Gate 2 checklist as planned. Safe default: yes.
6. Already true before this feature: **Erase all** has no try/catch around `eraseAllData` (`settings.js:145`). Not part of this feature and not a criterion. Recommendation: add it to backlog Housekeeping if wanted. Safe default: yes.
