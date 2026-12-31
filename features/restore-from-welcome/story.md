# Story — restore-from-welcome

Source: `docs/backlog.md` → Idea → "Restore from the welcome screen" (copied exactly below). Feature 2 of the first-time guide.

## The backlog item
### Restore from the welcome screen (high value — added 2026-12-29)
- With 0 programs the app shows the welcome screen, which has no gear, so Settings (and Restore from a backup) can't be reached. Yet a new or erased phone is the likeliest time to restore. Left out of restore-backup (Gate 1 answer 9, 2026-12-29) because it touches `onboarding.js`, the router and the welcome screen's design.
- **Today's workaround** (creates nothing): welcome → **Build my own** → tap the **Today** tab → gear → Settings → **Restore from a backup**.
- **Friend-relevant** (noted 2026-12-29, starter library): a new phone is where a friend restores. A fresh phone now has the starter list of 76 exercises, which counts as data, so restore asks for "Back up this phone first" before it unlocks (accepted at the starter library's Gate 1).
- **Next up: Feature 2 of the first-time guide** (noted 2026-12-31, Home Screen install). It is now also how an iPhone user moves what they set up in Safari into the Home Screen app, which starts empty (backup in Safari, restore in the Home Screen app). When it's built, update the sentence in the Settings Add to Home Screen sheet (`settings.js`, "Moving what's here") that says "on the welcome screen tap Build my own, then the gear on Today". Also consider treating a phone that holds only the untouched starter list as empty, so restore there doesn't ask for a phone backup first (Home Screen install Gate 1 answer 6).

## Acceptance criteria (draft approved by the owner at Gate 1, 2026-12-31)
The backlog item has no numbered criteria; these are the lead's recommended draft, approved as written.

1. The welcome screen (0 programs) has a clearly secondary way to **restore from a backup**, below the existing choices. It does not appear once a program exists (Settings is the place then).
2. Tapping it lets the person pick a backup file and then shows the **same review page** as Settings → Restore from a backup (file check with the same notices, "In the file" vs "On this phone now", replace warning, typed RESTORE). Bad files change nothing, exactly as in Settings.
3. Going **back** from that review returns to the welcome screen, not to Settings or Today.
4. A phone that holds **only the untouched starter list** (the 76 starter exercises exactly as added, and nothing else: no programs, workouts, sets, measurements or presets) counts as **empty**, so restore there does not ask for "Back up this phone first". Any change (an edited or extra exercise, any program, workout, measurement, preset) means it has data and the backup is still required. This applies wherever restore is opened (welcome screen and Settings).
5. After a successful restore the app reloads and opens on the restored data (Today with the restored active program; the welcome screen again only if the file had no programs).
6. If the first-run Home Screen step is showing, the restore way is reachable without first choosing a program (from the welcome choices after Continue in the browser, or in the Home Screen app, which goes straight to the welcome choices).
7. The Settings Add to Home Screen sheet's "Moving what's here" sentence no longer sends people through Build my own; it points at the welcome screen's restore.
8. Nothing is written to the phone until the typed RESTORE confirmation (opening the review, backing out or picking a bad file writes nothing). The restore itself is the existing one-step replace (`replaceAllData`), unchanged.
9. The docs describe the feature (`requirements.md`, `user-flows.md`, `design-spec.md`, `architecture.md` as needed), CLAUDE.md's 2026-07-08 bookmark line gets its "superseded 2026-12-31" note (Home Screen install decision 8), and the item is removed from `docs/backlog.md`.

## Out of scope
- Merging a backup into existing data (restore stays replace-only).
- Restoring CSV exports; any cloud, sync or automatic backup.
- The first-workout hint (Feature 3).

## Gate 1 answers (2026-12-31, all recommendations accepted)
Data: no schema change. Behaviour change approved: a phone with only the untouched starter list counts as empty, so restore skips the phone-backup step there.
App files: 6 (`restore.js` new, `settings.js`, `backup.js`, `starter-exercises.js`, `onboarding.js`, `style.css`), kept as one feature; no step over 3. `sw.js`: add `./restore.js`, `CACHE_NAME` → v14. Mid-build check after Step 2.
UX: all 4 required changes (text button after Build my own + spacing rule; back label "Back"; starter-only note; new iPhone "Moving what's here" text). No optional ones.
1. Shared `restore.js` (not the router opening Settings): yes.
2. Untouched = content match of all 76, `modifiedAt` ignored, other tables empty: yes.
3. Restore button on the welcome choices only, not the Home Screen step: yes.
4. No lead-in line above the button: yes.
5. Separate notes for starter-only vs truly empty phone: yes.
6. Builder writes the CLAUDE.md superseded note + decision entry in the final step; lead checks: yes.
7. `user-flows.md` starter-only sentence reversed on purpose in Step 2: noted.
