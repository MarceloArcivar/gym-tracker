# Story — restore-backup

Source: `docs/backlog.md` → Ready → "Restore from a backup file" (copied exactly below).

## The backlog item
### Restore from a backup file
- Settings → Check my library can download a full JSON backup (`{ app: 'gym-tracker', schema: 1, savedAt, data: { <table>: [...] } }`), but there is **no way to load it back**. Today the file is only a safety net.
- Known requirements: show what the file contains and what will be replaced, require an explicit typed confirmation (it overwrites everything on the device), and check `app` / `schema` before loading.

## Lead's note (found while setting up)
The full JSON backup can today **only** be downloaded inside Settings → Check my library, as step 1 of the library conversion (`downloadFullBackup` in `library-check.js`). Settings' own "Backup" section only offers CSV export, which can't be restored. The architect should say whether a plain "Download a full backup" button belongs in this feature (recommended: yes, since a restore you can only feed from a hidden spot is hard to use, and it lets restore offer "back up what's on this phone first").

## Acceptance criteria (draft approved by the owner at Gate 1, 2026-12-29)
The backlog item has no numbered criteria; these are the lead's recommended draft, written from it.

1. Settings has a way to **download a full backup** (the same JSON file Check my library makes) and a **Restore from a backup** action, both in the Backup section.
2. Restore lets the owner pick a file from the phone. If the file is not a gym-tracker backup (wrong `app`, unknown `schema`, not valid JSON, or missing tables), a notice says so and **nothing is changed**.
3. For a valid file, before anything is written, the app shows **what the file contains** (when it was saved; how many programs, days, exercises, workouts, logged sets and body measurements) next to **what is on this device now** (same counts), and says plainly that everything on the device will be **replaced**, not merged.
4. The restore only runs after a **typed confirmation** (like Erase all my data's "ERASE"), and the review offers downloading a backup of this phone first (required when the phone has data).
5. Restoring replaces **every table** with the file's contents **in one step**: if anything fails partway, the device data is left exactly as it was before (nothing half-restored), and a notice says it failed.
6. After a successful restore, the app shows the restored data everywhere (Today, Progress, Program, Exercises, Body, Past workouts) with the restored active program, and a short confirmation says it worked.
7. Records come back **exactly as saved** in the file (same ids, same `modifiedAt`), so restored old workouts don't become resumable and history, PRs and progression read the same as when the backup was made.
8. The docs describe the feature (`requirements.md`, `user-flows.md`, `data-model.md` backup format, `design-spec.md` Settings) and the item is removed from `docs/backlog.md`.

## Out of scope
- Merging a backup into existing data (restore is replace-only).
- Restoring CSV exports.
- Automatic or scheduled backups; any cloud or sync.

## Gate 1 answers (2026-12-29, all recommendations accepted)
Data: approved — restore deliberately deletes and rewrites all data on the device (all 7 tables), in one transaction, after a typed RESTORE confirmation and a required backup of the phone's current data (when it has any). No schema change.
App files: 4 (`backup.js` new, `settings.js`, `db.js`, `library-check.js`), kept as one feature; no step over 3. `sw.js`: add `./backup.js`, `CACHE_NAME` → v10. Mid-build check after Step 3.
UX: all 7 required changes; no optional ones.
1. Add "Download a full backup" to Settings → Backup: yes.
2. Move `downloadFullBackup` into shared `backup.js`: yes.
3. File check: strict on shape (valid JSON, app, schema === 1, all 7 tables as lists, every record has a text id), lenient on extra fields/tables; deeper problems rolled back by the transaction.
4. Back up this phone first: required when the phone has data; skipped when empty.
5. Review is a page inside Settings; final yes is confirmSheet with requireText RESTORE. Criterion 4 reworded accordingly.
6. After restore: success notice, then page reload.
7. Counts: programs, days, exercises, workouts, logged sets, measurements, ladder presets + active program's name, both sides.
8. Refuse files over 50 MB.
9. Restore from the welcome screen: not in this feature; add as a backlog Idea at the top of Ideas; workaround in Gate 2 checklist.
10. Fix the two stale comments in `db.js` and `library-check.js` in passing (removes two Housekeeping items).
11. New wording says "this phone"; existing "device" text stays (except the Erase note's backup reference).
12. Lead makes the five bad test files from the owner's local backup, outside git.
