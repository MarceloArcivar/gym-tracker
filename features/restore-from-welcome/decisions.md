# Decisions — restore-from-welcome

Small questions the lead answered between the gates, with how to reverse each. Reviewed by the owner at Gate 2.

## 1. Final docs step: extra doc lines kept (builder, beyond the plan)
- **Chose:** keep the builder's extra doc updates: `architecture.md` (restore.js line, "Shared page" bullet, onboarding.js line name the welcome screen), `design-spec.md` *Restore review* bullet (both ways in, both notes), `requirements.md` Add to Home Screen bullet (new move-your-data wording).
- **Why:** each sentence described Settings-only restore or the old Build my own route, so it no longer matched the code.
- **Reverse:** revert those lines in the final docs commit (docs only).

## 2. Older CLAUDE.md decision entries left as history
- **Chose:** the 2026-12-29 Restore and 2026-12-31 Home Screen install entries still say "not built" / "via Build my own → gear"; not edited. The new 2026-12-31 entry says which earlier answers it supersedes.
- **Why:** the decision log is dated history; rewriting old entries would blur what was decided when.
- **Reverse:** add "*(superseded 2026-12-31)*" notes to those two entries.

## 3. CLAUDE.md "Next: the backlog's Ready items; the owner picks." kept
- **Chose:** keep it under the new Current focus line.
- **Why:** still true; Feature 3 is an Idea, the owner picks.
- **Reverse:** reword the line.

## 4. QA round 1 notes
- **Chose:** (1) `docs/data-model.md` "Restoring a JSON backup" still named only Settings: the owner approved the one-line docs fix at Gate 2 and it went in before the push. (2) An edit put back exactly counts as untouched again: accepted (Gate 1 answer 2). (3) Real iPhone Home Screen app check after the push. (4) Starter list failed to load → "nothing on it yet" note: correct, no change.
- **Why:** none affects behaviour or data.
- **Reverse:** n/a.
