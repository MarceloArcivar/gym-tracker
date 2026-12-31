# Open Questions Log — Personal Gym Tracker

Questions that shaped the app, and the ones still open. Decisions about **backlog items** are recorded on the item itself in `backlog.md`. The full dated decision log is in `CLAUDE.md`. When a question comes up, add it here with a recommendation and the reason, then record the owner's answer.

## Still open

None right now.

## Resolved

1. **PWA installability** — **A goal since 2026-12-31** (was "not a goal, bookmark the URL", 2026-07-08). Friends are guided on first run to add the app to their Home Screen (iPhone steps, Android Install app button); Settings shows the steps again. `manifest.json` and `icons/` give it a name, icon and full-screen launch. On iPhone the Home Screen app keeps its data separate from Safari, so the step comes before setup; moving data across is backup → restore.
2. **Offline** — Built (2026-08-06): a minimal service worker caches the app shell. Needs a hosted `https://` URL, not `file://`.
3. **Tech stack** — Plain HTML/CSS/JS + Dexie/IndexedDB, native ES modules, no build step.
4. **Build strategy** — Clean rewrite (2026-07-08), done.
5. **Build structure** — Phased with checkpoints; all phases done. New work: `backlog.md`, one confirmed step at a time.
6. **Editable past sets** — Built (Phase 4).
7. **CSV export** — Originally deferred, then **built** (2026-08-06); it lives in Settings.
8. **Progression: same exercise on two days** — Streaks counted **separately per workout day** (`progression-engine.md` §3).
9. **Progression: skipped set** — A session with a skip **doesn't count** and **doesn't reset** (§4).
10. **Progression: swapped-in exercise** — Its sets **count** toward the new exercise on that day (§5).
11. **Level-up UX** — Loud one-time takeover; plateau/regression quiet, history view only (§6).
12. **Friction target** — ≤ 2 taps to log one weighted set; met (1 tap when pre-filled).
13. **Program revision/versioning** — Still deferred; a backlog idea. The schema carries `version`/`previousVersionId`; the UI is a disabled stub.
14. **Git** — Commit after each confirmed step.
15. **Scope items** (mid-session swap, body metrics, onboarding + samples, rest timer, stopwatch, exercise merge, ladder presets) — all built **except exercise merge**, which is a low-priority backlog item (2026-12-28).
16. **`.env`** — Irrelevant to a no-build static app; never read/printed/committed; listed in `.gitignore` (2026-12-28).
17. **`Exercise.muscles` single vs. multi** — **Single primary muscle** (the array keeps multi-tag possible later). Reconfirmed for Story 4 (2026-12-28).
18. **Progression thresholds** — 3 clean sessions = Ready, 5 = Plateau (2026-12-21).
19. **Heavier or harder sets** — Count as on target; every set is checked (2026-12-28, `progression-engine.md` §1).
20. **Samples vs. import name matching** — Left as is on purpose (2026-12-28, `data-model.md`).
21. **Old planning docs** (`Specs.md`, `Milestones.md`, `keyfeatures.md`) — No longer in the project. Nothing to do.
22. **Hosting** — **GitHub Pages**, from the `gym-tracker` GitHub repo (the `origin` remote); deployed since 2026-08. Pushing to `main` publishes the app, so a push needs the owner's yes. (Recorded 2026-12-28 from the repo setup and `architecture-explainer.html`.)
