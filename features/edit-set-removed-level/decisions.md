# Decisions — edit-set-removed-level

Small questions the lead answered between the gates (safe, reversible defaults). The owner reviews these at Gate 2.

## 1. CLAUDE.md "Next:" line (final step)
- **Question:** with this bug fixed, Bugs is empty, but the "Next:" line still said the owner picks "from the Bugs, Housekeeping and Ideas".
- **Chosen:** the lead changed it to "from Housekeeping and the Ideas (no open Bugs)" in the docs commit.
- **Why:** docs must describe what's true; wording only.
- **How to reverse:** restore the old sentence in CLAUDE.md "Current focus".

## 2. Double quote in a level name (QA round 1 fail, owner decided)
- **Question:** `escapeHtml` in `util.js` didn't escape `"`, so a removed level like `Top "X"` saved back as `Top ` (criterion 2). Fixing it in `util.js` added a second app file: a hard stop.
- **Owner's answer (2027-01-01):** option A, fix `escapeHtml` in `util.js` so it also escapes `"` (fixes every attribute spot at once).
- **How to reverse:** remove the `"` replacement from `escapeHtml` in `util.js`.

## Gate 2 (2027-01-01)
Owner: checklist passes, both decisions accepted, push approved.
