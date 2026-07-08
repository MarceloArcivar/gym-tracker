# Open Questions Log — Personal Gym Tracker (rebuild)

All build-affecting questions were resolved in the planning session on 2026-07-08. **Nothing here should block the rebuild.** Keep updating this file as new questions arise.

## Resolved (decisions that shape the build)

1. **PWA installability** — Not a goal. The owner **bookmarks** a hosted URL; nothing is installed. A `manifest.json` is added in Phase 5 only for a cleaner bookmark, not for install prompts.
2. **Offline** — **Kept**, but built **last (Phase 5) and isolated**: a minimal service worker caches the app shell for cold offline loads. Droppable without touching app logic. Requires a **hosted URL** (Cloudflare/Netlify/GitHub Pages); not run from `file://`.
3. **Tech stack** — Confirmed sound for a single-user local-first tracker: plain HTML/CSS/JS + Dexie/IndexedDB, **now using native ES modules** (no build step) so dependencies are explicit and broken imports fail loudly. This is the fix for the old silent load-order bugs.
4. **Build strategy** — **Clean rewrite** from these docs (not a file-by-file migration); reuse old logic where it already matches.
5. **Build structure** — **Phased with checkpoints** (see `BUILD-SPEC.md`), not a silent one-shot. Same single doc set; safe execution order.
6. **Editable past sets** — **In scope**, built with the engine (Phase 4).
7. **CSV export** — **Deferred** to a later phase. Set-record shape stays export-friendly.
8. **Progression: same exercise on two days** — Streaks counted **separately per workout day** (`progression-engine.md` §3).
9. **Progression: skipped set** — Session with a skip **doesn't count** toward the streak and **doesn't reset** it (§4).
10. **Progression: swapped-in exercise** — Its sets **count** toward the new exercise's streak on that day (§5).
11. **Level-up UX** — "Ready to progress" is a **loud, one-time celebration**; plateau/regression are **quiet**, history-view only (§6).
12. **Friction target** — Adopted as a real acceptance criterion: **≤ 2 taps** to log one weighted set; verify in Phase 2.
13. **Program revision/versioning** — Stays a **deferred stub**; schema already supports it.
14. **Git** — `git init` before Phase 0; commit at every phase boundary.
15. **Scope-creep features** (mid-session swap, body metrics, onboarding + samples, rest timer, stopwatch, exercise merge, ladder presets) — **kept** as final accepted scope.
16. **`.env`** — Irrelevant to a no-build static app; never read/printed/committed. Leave alone.
17. **`Exercise.muscles` single vs. multi** — Ship **single primary muscle** (schema keeps the array so multi-tag is a later, non-breaking add).

## Still open (non-blocking — decide later)

- **Hosting choice** — Cloudflare Pages vs. Netlify vs. GitHub Pages. Any works; pick when deploying (Phase 5). Not needed to start building.
- **Old planning docs** (`Specs.md`, `Milestones.md`, `keyfeatures.md`) — keep as historical reference or delete? Cosmetic; `BUILD-SPEC.md` + `requirements.md` are now the source of truth for priority regardless.
