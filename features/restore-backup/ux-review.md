# UX review — Restore from a backup file

I read `story.md`, `plan.md`, `docs/design-spec.md` (§2, §4, §6 *Settings* and *Library check*), `docs/user-flows.md` Flow 7, `settings.js`, `library-check.js` (`downloadFullBackup`), `ui.js` (`openSheet`, `confirmSheet` with `requireText`, `noticeSheet`) and `style.css`. `mockups.html` has no Settings or backup screen, so design-spec §6 and the Library check page are the reference.

I accept all ten of the architect's recommendations. None of them causes a design problem. Notes on Q4, Q5, Q7 and Q9 are under Questions.

**No new `style.css` class is needed.** Everything below uses existing classes: `back-btn`, `h-title`, `h-sub`, `section-label`, `card`, `note`, `check-line` + `.k`, `warn-note`, `btn`, `btn-soft`, `btn-ghost btn-clay`, `check-convert` (the 18px gap above the second button), and `.btn:disabled`.

## Required changes (the builder must do these)

1. **Each Backup action gets its own card, in this order: Download a full backup → Restore from a backup → Export data (CSV).** Each card has the button and a one-line `note` under it. Both new buttons are `btn btn-soft`, like the CSV one. Restore only opens the file picker, so it doesn't use clay here; the danger is shown on the review page and in the sheet. — Plan step: 1 (download card), 2 (restore card) — Why: design-spec §6 *Settings*: "Each action is a card with a one-line note under the button." The full backup goes first because it's the only one that can be loaded back. The CSV can't.

2. **Change the Erase all note so it points to the full backup, not the CSV.** Today it says "Export a backup first if you want to keep it", and the only thing above it is the CSV, which can't be restored. Wording is below. — Plan step: 1 (it already edits `render()` in `settings.js`) — Why: real usability problem. Once this feature exists, the note would steer the owner to a file that can't bring the data back.

3. **The review page shows the two sets of counts as two stacked cards, not side by side.** First the `section-label` "In the file" with a card of `check-line` rows, then the `section-label` "On this phone now" with a card of the same rows **in the same order**. The "Saved" row appears only in the file card. Rows with a count of 0 still show "0", never blank and never hidden. That way an empty side is obvious. — Plan step: 2 — Why: a three-column table won't fit a 360px phone with the existing `check-line` grid (96px label + value) and would need new CSS, which the plan rules out. Stacking with the same row order keeps the comparison easy.

4. **The replace button on the review page is a clay outline button (`btn btn-ghost btn-clay check-convert`), not the forest primary.** Disabled, it uses the existing `.btn:disabled` fade. — Plan step: 2 (render), 3 (wiring) — Why: design-spec §2: clay = "a destructive action". A forest primary would signal a safe next step. This matches Erase all, which is a clay outline on the page and a clay fill in the sheet.

5. **Show the full-width `warn-note` replace warning above the Restore card, always, on the review page.** If the file has 0 programs, add the extra sentence given below. — Plan step: 2 — Why: story criterion 3 ("says plainly that everything on the device will be replaced, not merged"). The plan's Risks section says restoring an empty backup lands on the welcome screen and "may surprise".

6. **Errors outside the planned file checks also get a notice.** If `file.text()` throws (the file can't be opened), or reading this phone's counts from Dexie fails while the review is being built, show the notices below. The detail goes to `console.error`. Stay on Settings and change nothing. — Plan step: 2 — Why: CLAUDE.md: "Errors use `noticeSheet`". Without this, an unexpected error does nothing visible, and the owner can't tell whether something changed.

7. **The "backed up this phone" state belongs to one review only.** Back to Settings and picking a new file both clear it, so the replace button is locked again. The note after the download names the file saved on this review. — Plan step: 2 (state reset), 3 (lock) — Why: the plan says "hasn't been used on this review". This makes sure a backup made for an earlier file can't unlock a later one.

## Optional suggestions (the builder ignores these unless the owner says yes)

1. Add a "File" row at the top of the "In the file" card with the picked file's name (for example `gym-tracker-backup-2026-12-20.json`). — Why: it's the quickest way to see you picked the file you meant. The name is already on the `File` object in Step 2, so it costs one module `let`.
2. After "Download a full backup" on the main Settings page, show "Saved as <b>gym-tracker-backup-….json</b>." in that card's note, like Library check does. — Why: on iPhone the download is easy to miss. It would need a small module `let`, so it's not required.
3. Later, align the older "this device" wording on Settings and Library check with "this phone". — Why: one word everywhere. It's out of scope here (see Question 1).

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. Not on the logging path. Settings can only be reached from Today, never mid-set.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok once Required 1, 3 and 4 are done. Clay only on the destructive button, the warn-note and the confirm button. No gold. Existing classes only.
- Empty, error and offline states covered: ok once Required 5 and 6 are done. Empty phone: no lock, wording below. Empty file: extra warning line. Every refused file gets its own notice. A failed write leaves everything as it was and shows a notice. Offline: everything is local, no network.
- Reduced-motion respected for any animation: ok. No new animation, only the existing sheet slide-ups.
- Wording is plain and matches existing labels: ok. It reuses the Library check pattern ("1. … / 2. …", "Saved as …", "Check it's in your Files / Downloads") and Erase's typed word. New text says "phone". See Question 1.

## Wording

The builder uses these exactly. `<…>` is filled in by code. **Bold** in a note means `<b>`. ✓ is `icon('check')`, as in Library check.

### Date format for "saved at"
`humanDate(dateString(new Date(savedAt)))` + `" at "` + 24-hour `HH:MM` (`toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })`). Examples: "Today at 18:42", "Sun 20 Dec at 09:05", "Sun 20 Dec 2025 at 09:05". Below this is called `<saved>`. If `savedAt` is missing or not a number, `<saved>` is "Unknown".

### Settings → Backup (main page)
Card 1
- Button: **Download a full backup**
- Note: "Saves everything on this phone as one file that you can restore later."

Card 2
- Button: **Restore from a backup**
- Note: "Replaces everything on this phone with a backup file. You'll see what's in the file before anything changes."

Card 3 (unchanged)
- Button: **Export data (CSV)**
- Note: "Downloads your full workout log and body measurements as two CSV files."

Danger zone, Erase all note (changed; Required 2):
- "Permanently deletes every program, workout, exercise, logged set and measurement on this device. Download a full backup first if you want to keep it."

Download failed (Settings page):
- Title: "Couldn't create the backup"
- Message: "Nothing was changed. Please try again."

### File-check notices (`noticeSheet`, one per refused file; nothing is written)
| Case | Title | Message |
|---|---|---|
| Too large (over the cap) | That isn't a backup file | It's far too big to be a gym tracker backup. Nothing was changed. |
| Not valid JSON | That isn't a backup file | It couldn't be read. It may be the wrong file, or a download that didn't finish. Nothing was changed. |
| Wrong `app` | That isn't a gym tracker backup | It was made by something else. Pick a file whose name starts with gym-tracker-backup. Nothing was changed. |
| `schema` isn't 1 | This backup can't be read | It was made by a different version of this app. Nothing was changed. |
| `data` or a table missing / not a list | This backup is incomplete | Part of the data is missing, so it can't be restored. Nothing was changed. |
| A record that isn't an object or has no text `id` | This backup is damaged | Some of its records can't be read, so it can't be restored. Nothing was changed. |
| `file.text()` throws (Required 6) | Couldn't open that file | Nothing was changed. Please try again. |
| Reading this phone's counts fails (Required 6) | Couldn't open the backup | Nothing was changed. Please try again. |

### Review page (Settings sub-view)
- Back button: `icon('chevronLeft')` + "Settings"
- Title (`h-title`): "Restore a backup"
- Sub-line (`h-sub`): "Check this is the right file. Nothing changes until you confirm."

`section-label`: **In the file**
Card of `check-line` rows (`.k` label, then value):
| Label | Value |
|---|---|
| Saved | `<saved>` |
| Active program | the active program's name, or "None" |
| Programs | `<n>` |
| Days | `<n>` |
| Exercises | `<n>` |
| Workouts | `<n>` |
| Logged sets | `<n>` |
| Measurements | `<n>` |
| Ladder presets | `<n>` |

`section-label`: **On this phone now**
A card with the same rows, minus "Saved", in the same order.

Replace warning (`warn-note`, always shown, full width, just after the phone card):
- "Restoring replaces everything on this phone with what's in the file. Nothing is merged: anything on this phone that isn't in the file, such as workouts logged after this backup was saved, is deleted."
- Added at the end only when the file has 0 programs: " This file has no programs, so the app will open on the welcome screen afterwards."

`section-label`: **Restore**
Card, **when this phone has any data** (any count above 0):
- Button 1 (`btn btn-soft`): "1. Back up this phone first". After a download on this review: "Back up this phone again"
- Note under it, before: "Saves what's on this phone now as one file, so you can put it back if this turns out to be the wrong backup."
- Note under it, after: "✓ Saved as **<filename>**. Check it's in your Files / Downloads before replacing."
- Button 2 (`btn btn-ghost btn-clay check-convert`, disabled until button 1 is used): "2. Replace everything on this phone"
- Note under it: "You'll type RESTORE to confirm."

Card, **when this phone is empty** (every count 0): no button 1 and no numbering.
- Button (`btn btn-ghost btn-clay`): "Restore this backup"
- Note under it: "This phone has nothing on it yet, so there's nothing to back up first. You'll type RESTORE to confirm."

Back-up-this-phone failed (review page):
- Title: "Couldn't create the backup"
- Message: "Nothing was changed. Replace stays locked until a backup of this phone is downloaded."

Step 2 only (temporary, until Step 3 wires the button):
- Title: "Not built yet"
- Message: "Restoring is added in the next step. Nothing was changed."

### Typed confirmation (`confirmSheet`, `danger: true`)
- Title: "Replace everything on this phone?"
- Message, when `<saved>` is known: "Everything on this phone will be deleted and replaced with the backup saved <saved>: <programs>, <workouts> and <logged sets>. This can't be undone."
- Message, when `<saved>` is "Unknown": "Everything on this phone will be deleted and replaced with this backup: <programs>, <workouts> and <logged sets>. This can't be undone."
  - The counts use `plural()`: "2 programs", "1 workout", "812 logged sets" (singular at 1, "0 programs" at 0).
- `requireText`: `RESTORE`. The sheet itself shows "Type RESTORE to confirm".
- `confirmLabel`: "Replace everything"
- `cancelLabel`: "Cancel" (the default)

### After the write
Success (`noticeSheet`, then `location.reload()` when it closes):
- Title: "Backup restored"
- Message: "This phone now has exactly what was in the backup. The app reloads when you close this."

Failure (`noticeSheet`, stay on the review page):
- Title: "Couldn't restore the backup"
- Message: "Nothing was changed. Everything on this phone is exactly as it was."

## Questions / blockers

1. **"Phone" or "device" in the new text?** The existing Settings and Library check text says "this device". The owner asked for "On this phone now". — Recommendation: all new restore and backup text says "this phone". It's how the owner talks about it, and the app is only used on a phone. Existing "device" text stays as it is (only the backup reference in the Erase note changes) to keep this feature small. Aligning the rest is Optional 3. — Safe default: yes

2. **Plan Q5 (review as a page, not a sheet):** agree, from a design view too. Two count cards plus a two-step lock are too much for a bottom sheet. — Recommendation: accept, and reword criterion 4 to "the review offers downloading a backup of this phone first". — Safe default: yes

3. **Plan Q4 (download first required when the phone has data):** agree. It mirrors Library check's "1. Download a backup / 2. Convert", which the owner already knows. The empty-phone card above drops the step cleanly. — Recommendation: accept. — Safe default: yes

4. **Plan Q7 (which counts):** agree with the seven counts plus the active program's name. I label body measurements "Measurements" so it fits the 96px label column. — Recommendation: accept. Optionally add the file name row (Optional 1). — Safe default: yes

5. **Plan Q9 (restore from the welcome screen):** agree it's out of scope, but note that a new or erased phone is the most likely time to restore, and the workaround (welcome → Build my own → Today tab → gear → Settings) is hard to discover. — Recommendation: accept deferring, and when the final step adds the backlog Idea, put it at the top of Ideas as "high value". Until then, write the workaround into the Gate 2 test checklist. — Safe default: yes
