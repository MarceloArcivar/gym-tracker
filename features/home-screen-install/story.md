# Story — home-screen-install

Source: owner request in chat (2026-12-31), Feature 1 of 3 in the approved first-time-guide plan (`/Users/marceloarcivar/.claude/plans/actually-what-i-would-eager-micali-of-2ce6984f-10aa-4872-b4e8-077eaccb366c.md`). Features 2 (restore from welcome) and 3 (first-run tour) are separate, later runs.

## The owner's words (paraphrased)
"Guide the user when they use the app for the first time: hey, welcome, this is a web application, click here to put it on your Home Screen, like it's an app."

## Owner answers already given (2026-12-31)
- Devices: **iPhone + Android**; nothing shown on computers.
- Icon: **yes, made from the welcome screen's arrow-in-circle mark**, forest green; shown to the owner at Gate 1.
- This **replaces** the 2026-07-08 decision "hosted at a URL, bookmarked — not installed" (`open-questions.md` #1, `architecture.md` manifest line, CLAUDE.md tech stack).

## Facts (checked by the lead)
- iPhone has no install button a page can trigger, only instructions (Share → Add to Home Screen). Android Chrome offers a one-tap install prompt (`beforeinstallprompt`).
- On iPhone a Home Screen app keeps its data **separately** from Safari, so the step must come **before** setup.
- `manifest.json` has no icons; `index.html` has no `apple-touch-icon`.
- Data added to the Home Screen is not subject to Safari's 7-day clearing.

## Story
As a friend opening the link for the first time on my phone, I'm shown — before I set anything up — how to put Gym Tracker on my Home Screen so it opens like an app and my data is kept safe; and once I open it from the Home Screen, it looks like a real app with its own icon.

## Acceptance criteria (draft approved by the owner at Gate 1, 2026-12-31)
1. On first open **in a phone browser** (iPhone/iPad Safari, Android Chrome) with no programs, an "Add to Home Screen" step shows **before** the welcome choices can be used.
2. **iPhone/iPad:** the step shows the exact taps (Share icon → Add to Home Screen → Add), with the Share icon drawn so it's recognisable.
3. **Android Chrome:** the step has an **Install app** button that opens the browser's own install prompt; if that prompt isn't available, the step shows the menu steps instead.
4. The step always offers **Continue in the browser**, which says briefly that data then stays in this browser only, and goes on to the welcome choices.
5. When the app is **opened from the Home Screen** (standalone), the step never shows. On a **computer** it never shows.
6. The app has a proper icon (from the welcome mark, forest green) on the iPhone and Android Home Screen, and the Home Screen app opens full screen with the app's name.
7. **Settings** has a way to see the Add to Home Screen instructions again (shown only when not already running from the Home Screen).
8. Writes no data; no schema change; engine untouched; works offline (new files in `SHELL_FILES`, `CACHE_NAME` bumped).
9. Docs updated: CLAUDE.md (decision log + tech-stack line), `open-questions.md` #1, `architecture.md`, `requirements.md`, `user-flows.md` Flow 5, `design-spec.md`; backlog "Keep the phone's data on iPhone" updated or removed.

## Out of scope
- Restore from the welcome screen (Feature 2) and the app tour (Feature 3).
- Moving existing Safari data into the Home Screen app automatically (not possible; it's backup → restore).

## Gate 1 answers (2026-12-31, all recommendations accepted)
Path: full. Data: no change, nothing written. App files: 7, kept as one feature (each step ≤ 3). No mid-build check. UX: all 8 required changes.
Optional UX approved: (1) icon ring brighter (~45%, lead regenerates); (2) a "Download a full backup" soft button in the iPhone Settings sheet under the data-move hint (existing `downloadFullBackup`, same failure notice); (3) Settings sub-line → "Your data lives only on this phone, in this app." Not approved: (4) welcome-screen link.
Questions: 1 Continue not remembered (module `let`); 2 no `navigator.storage.persist()` (stays in backlog); 3 iPhone sheet data-move hint yes; 4 ship `?device=iphone|android` switch; 5 iOS Chrome/Firefox get the iPhone steps; 6 Restore still asks for a phone backup in the Home Screen app (Feature 2 revisits); 7 keep the Build-my-own route sentence, Feature 2 updates it; 8 owner checks the iPhone steps on a real iPhone after the push.
Extra owner request (2026-12-31): add a backlog Idea for a **full code review by the architect** to find duplicated values/logic built up over features and simplify, keeping the app fast. Not now; goes into `docs/backlog.md` in the final docs step.
