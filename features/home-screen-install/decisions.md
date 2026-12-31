# Decisions — home-screen-install

Small questions the lead answered between the gates, with how to reverse each. Reviewed by the owner at Gate 2.

## 1. architecture.md cache version (Step 2 builder question 1)
- **Chose:** the final docs step sets "currently `gym-tracker-v13`" (and later versions if bumped again) when it adds `install-guide.js` to the file layout.
- **Why:** `architecture.md` wasn't a Step 2 file; doc only.
- **Reverse:** n/a (doc must match code).

## 2. Settings sheet uses its own box for the instructions (Step 2 builder question 2)
- **Chose:** Step 4 passes `renderInstallInstructions` a separate container inside the sheet, so the "Moving what's here" hint, the backup button and Done aren't wiped when it redraws.
- **Why:** `renderInstallInstructions` replaces its container's contents.
- **Reverse:** n/a (correctness).

## 3. install-guide.js exports its pieces (Step 2, beyond the plan)
- **Chose:** keep the extra exports (`installStepsHtml`, `installButtonHtml`, `wireInstallButton`) next to `renderInstallInstructions`.
- **Why:** UX required change 2/3 puts Install app in the bottom button area on the first-run step, apart from the steps card; the wording still lives in one file.
- **Reverse:** fold them back into one function if Step 3 ends up not needing them.

## 4. Welcome mark shared as one constant (Step 3, beyond the plan)
- **Chose:** keep `MARK_HTML` in `onboarding.js`, used by the welcome and install screens (same markup as before).
- **Why:** avoids a second copy of the SVG; no visible change.
- **Reverse:** inline the SVG again in `renderWelcome`.

## 5. A notice from inside the install sheet replaces the sheet (Step 4 builder question 1)
- **Chose:** keep it. If the sheet's backup fails, or the Android install box fails to open, the notice replaces the sheet (one sheet at a time, as everywhere in the app); the person reopens it from Settings.
- **Why:** existing app-wide behaviour; nothing is lost.
- **Reverse:** a stacked-sheet change in `ui.js` (bigger, app-wide).

## 6. settings.js header comment left as is (Step 4 builder question 2)
- **Chose:** no comment change; `architecture.md`'s settings.js line is updated in the final docs step.
- **Why:** CLAUDE.md default is no comments.
- **Reverse:** add a line to the header.

## 7. Shared backup helper in settings.js (Step 4, beyond the plan)
- **Chose:** keep `downloadBackupOrNotify()`, used by the Settings backup card and the sheet's backup button (same notice text).
- **Why:** the approved "same failure notice" lives in one place.
- **Reverse:** inline it back into the two click handlers.

## 8. QA round 1 notes (no change now)
- **Chose:** (2) keep hiding Chrome's own Android mini-banner (`preventDefault`): install stays available from our step, Settings and Chrome's ⋮ menu. (3) Add a "superseded 2026-12-31" note next to the 2026-07-08 bookmark line in CLAUDE.md the next time CLAUDE.md is edited (Feature 2). (4) `?device=` test addresses work online only. (5) The steps list may not be announced as a list by iPhone VoiceOver (the words still read in order).
- **Why:** none affects friends' use or data; all are small.
- **Reverse:** (2) remove `preventDefault()` in `install-guide.js`; (5) add `role="list"` to the `<ol>`.
