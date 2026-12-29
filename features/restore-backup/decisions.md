# Decisions — restore-backup

Small questions decided by the lead between the gates (safe, reversible defaults). The owner reviews these at Gate 2.

## 1. settings.js header comment left as is in Step 1
- **Question (builder):** the header comment of `settings.js` still lists only "(CSV export, erase everything)".
- **Chose:** leave it for now; the builder of Step 3 (which also edits `settings.js`) is asked to bring it up to date in passing, comments only.
- **Why:** comment-only, no behaviour; keeps Step 1 to the plan.
- **How to reverse:** none needed; if not done, add it to Housekeeping.

## 2. Double-tapping "Replace" can open a second confirmation (Step 3)
- **Question (builder):** tapping Replace twice quickly while the write runs could open a second typed-confirmation sheet.
- **Chose:** leave it.
- **Why:** each restore still needs RESTORE typed; a second restore of the same file is harmless; the reload follows at once. Same as Erase all and Convert today.
- **How to reverse:** disable the button while the restore runs (a few lines in `settings.js`).

## 3. Builder extra: `deleteEmptySession` comment updated (Step 3)
- The `db.js` comment said "The only delete of set rows besides eraseAllData"; restore made that untrue, so it now names `replaceAllData` too. Comment only, accepted.
- **How to reverse:** restore the old comment wording.

## 4. Table list written twice
- `replaceAllData` in `db.js` lists the 7 tables itself rather than importing `BACKUP_TABLES` from `backup.js` (keeps `db.js` free of imports from feature files). Accepted. If a table is ever added, both lists (and `eraseAllData`) must change.
- **How to reverse:** export the list from `db.js` and have `backup.js` import it.

