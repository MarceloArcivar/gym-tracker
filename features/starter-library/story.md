# Story — starter-library

Source: owner request in chat (2026-12-29), not a backlog item. Plan agreed in chat before this flow started (`/Users/marceloarcivar/.claude/plans/actually-what-i-would-eager-micali-of-2ce6984f-10aa-4872-b4e8-077eaccb366c.md`, summarised below).

## The owner's words (paraphrased)
"I want to send this to a couple of gym friends so they start using it. Onboarding must be as easy as possible. Today there's no default set of exercises: you must load all your exercises first. I want a list of the most common gym exercises and the most common calisthenics exercises, so people have a base to start from: not 1,000, the most common ones. They can choose from it and build their plan, or upload their own plan."

## Story
As a new user (a friend of the owner), when I first open the app I already have a library of about 75 common exercises (gym lifts and calisthenics with ready-made levels), so I can build a plan by picking instead of typing every exercise first.

## Owner answers already given (chat, 2026-12-29)
- **When:** automatically the first time the app opens with an empty library, **plus** an "Add common exercises" button in the Exercises tab for phones that already have exercises (the owner's). The button adds only names not already there (same case- and punctuation-blind match as import, `normalizeName` in `plan-import.js`) and never changes an existing exercise.
- **Size:** about 75 (≈50 gym, ≈25 calisthenics/skill). Every exercise has a muscle group; ladders have rungs, holds have rungs, weighted ones have a weight step.
- **Process:** `/build-feature`. Gate 1 shows the full list so the owner can edit it before building.

## Acceptance criteria (draft approved by the owner at Gate 1, 2026-12-29)
1. On a phone with **no exercises and no programs**, opening the app adds the starter list (about 75 exercises) before the welcome screen's choices are used; nothing else is written.
2. Every starter exercise has a name, a mode (Weighted / Bodyweight ladder / Skill-hold) and one muscle group from the app's list; weighted ones have a weight step, ladders and holds have at least two levels (rungs).
3. After "Build my own", the day editor's exercise picker lists the starter exercises and search works on them.
4. "Start with a sample" (each of the 4 samples) on a fresh phone leaves **no duplicate** exercise names in the library (case and punctuation ignored), and each sample's target levels exist on its exercises' ladders.
5. "Paste my own plan" on a fresh phone matches plan exercises to starter exercises by name as it does today (the library's mode wins); unmatched names are created as new.
6. The Exercises tab offers an "Add common exercises" action. It first says how many would be added; on confirm it adds only starter names not already in the library, and **never changes or removes** an existing exercise, program, workout or set. When nothing is missing, it says so and adds nothing. Running it twice adds 0 the second time.
7. Works offline (the new file is in the offline cache; `CACHE_NAME` bumped).
8. No schema change; the progression engine is untouched.
9. Docs describe the feature (`requirements.md`, `user-flows.md`, `data-model.md`, `design-spec.md` if the Exercises tab layout changes) and the CLAUDE.md decision log has an entry.

## Out of scope
- Exercise descriptions, pictures or videos.
- Changing programs already loaded on any phone.
- Friend-readiness follow-ups (iPhone storage persistence, restore from the welcome screen, first-workout hints): they go in `docs/backlog.md` as Ideas.

## Gate 1 answers (2026-12-29, all recommendations accepted)
Path: full. Data: no schema change; only adds exercises. App files: 4 (`starter-exercises.js` new, `router.js`, `exercises.js`, `seed.js`), one feature, each step ≤ 3. Mid-build check after Step 2. UX: all 5 required changes.
1. Sample tidy (all renames and ladder changes in plan.md *Sample tidy*): yes.
2. Advanced sample targets: L-sit Hold and Hollow Hold → Full; Handstand Hold → Wall-assisted.
3. Starter list accepted, plus **Machine Shoulder Press** (Weighted, Shoulders, 2.5) and **Hip Adduction** (Weighted, Legs, 2.5) → 76. Level renames: Handstand Push-up "Pike" → "Pike push-up"; Dead Hang "Active" → "Active hang". Other designer list suggestions not taken.
4. The confirm lists the names to be added (all if ≤ 10, else first 8 + "and {N-8} more"); helper returns the missing names.
5. Extra level question on import for matched ladders: accepted; reword import acceptance.
6. Restore on a fresh phone asks for a phone backup first: accepted; noted on the Restore-from-welcome idea.
7. Starter list comes back after Erase all: yes.
8. First-open load failure: console only, welcome works, button is the fallback.
9. Owner-phone near-duplicates from the button: accepted.
10. Fix the "two choices" line in user-flows.md Flow 5.
11. Library mode wins on import (Pull-up +10 kg): accepted. Designer ideas "search matches level names" and "New exercise pre-filled from search" go to backlog Ideas.
