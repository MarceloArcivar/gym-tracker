# Story — muscle-groups

Source: `docs/backlog.md` → Owner stories → "Story 4 — Muscle groups for imported exercises" (copied exactly below; the backlog stays the official list until this is built).

## The story (from the backlog)
*As a lifter importing my plan, I want each exercise tagged with its muscle group automatically, with a chance to correct it, so that my progress screen can show where my training volume goes.*

## Acceptance criteria
Criteria 1–4 are the owner's (copied exactly). Criteria 5–7 come from the backlog's note and decisions for this story (accepted by the owner, 2026-12-28).

1. On the import review screen, each new exercise shows a suggested muscle group based on its name (e.g. "Weighted pull-up" → Back, "Back squat" → Legs). Exercises it can't place show "Pick muscle."
2. I can change the suggestion in one tap, choosing from the app's existing muscle list.
3. Exercises already imported without a muscle group get a one-time prompt to tag them. Their logged history is untouched.
4. Untagged exercises still save; they just show as "Untagged" in Story 1.
5. Opening an untagged exercise in **Edit exercise** no longer pre-selects Chest: it shows an empty "Pick muscle" choice, so saving it for another reason doesn't silently tag it.
6. The one-time prompt is a card on Today ("3 exercises have no muscle group — tag them") that opens a quick tagging sheet and disappears once none are left. Settings → Check my library also has a line for it, so it can be found later.
7. One primary muscle per exercise, from the existing list (Chest, Back, Shoulders, Arms, Legs, Core, Full body). The docs describe the feature, and Story 4 is removed from the backlog.

## Notes from the code (from the backlog)
- **Imports have no muscle today:** `createProgramFromPlan` in `db.js` saves new exercises with `muscles: []`. Exercises made by hand or from samples have one.
- **Rule-based suggestion:** it can be a word list in `plan-import.js` (pull/row → Back, squat/lunge → Legs, …), offline with no AI, which matches how the importer already works.
- **No data-model change:** `muscles` is already an array on every exercise, so there's no schema change and no Dexie bump.

## Decisions (owner, 2026-12-28)
- **Where the one-time prompt lives.** A card on Today that opens a quick tagging sheet and disappears once none are left, plus a line in Settings → Check my library. "One-time" simply means it stops once everything is tagged.
- **Tagging the 2nd muscle of a compound lift.** One primary muscle only, as the rest of the app does today (`open-questions.md` #17).

## Out of scope
- The Progress screen itself (Story 1) — "Untagged" is only shown there.
- More than one muscle per exercise.
