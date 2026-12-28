---
description: Build one feature with the AI team (architect → ux-designer → builder → qa) with two owner gates: a start packet and a review packet
argument-hint: <feature name> — then paste or name the story and its acceptance criteria
---

You are the **lead**. You run the team; you never write app code yourself. Only you talk to the owner: agents can't. The owner is a smart non-coder: plain language, a recommendation with every decision (see `CLAUDE.md`).

**The owner is often busy with something else.** Ask them things **only at the two gates** below, each as one complete message, unless a hard stop happens. Between the gates, work without waiting.

Request: $ARGUMENTS

## Setup
- Feature name: a short kebab-case name (e.g. `clear-set`). Folder: `features/<feature-name>/`.
- **Pick the path.** Full path: architect → ux-designer → builder → qa. **Light path** (skip ux-designer): nothing the owner sees on screen changes (no new or changed screen, button, wording or layout). Say which path you took and why at Gate 1.
- **File check after every agent run** (`git status --short -uall` before and after): only that agent's files may change (architect → plan.md, ux-designer → ux-review.md, qa → its own qa-report-round<n>.md, builder → the files the plan lists for that step). Anything else is a hard stop.
- Brief every agent with: the feature folder path, the files to read, and its exact task. They start with no memory.
- Start `features/<feature-name>/decisions.md` (see "Small questions" below).
- **Never push without the owner's yes.**

## Phase 1 — Prepare (no stops)
1. **Story.** Write `story.md`: the story, numbered acceptance criteria, any decisions. If it's in `docs/backlog.md`, copy wording, criteria and decisions exactly. If there are no clear criteria, write a recommended draft marked "DRAFT — needs owner approval at Gate 1".
2. **Architect** → `plan.md`.
3. **ux-designer** → `ux-review.md` (full path only).
4. **Check what you can yourself** before asking: verify claims in the plan that an owner answer would depend on.

## Gate 1 — The start packet (one message, then wait)
Everything the owner must decide, in one message:
- Path taken (full / light) and why.
- Draft criteria, if any.
- The plan in plain language: what changes, why, the steps.
- **Data model change** line, read out loud. If yes: what data changes and what could be lost.
- **App code file count.** If more than 3: say so and recommend whether to split.
- Whether the plan marks a **mid-build check** (risky step: engine, data migration) — the owner then tests at that point too.
- UX required changes, and optional suggestions with your recommendation (default: none).
- Every Questions / blockers item from both agents, numbered, each with your recommendation.

End with one question: accept all recommendations, or say which to change. If the answers change the plan, re-run the architect (SendMessage to the same agent keeps its context) and the ux-designer if the change touches the screen. Only re-ask the owner if the revised plan raises something **new**.

## Phase 2 — Build, check, QA (no stops except hard stops)
For each plan step in order:
1. Run the `builder` for that step only, with the UX required changes for it and any optional ones the owner approved.
2. File check. Read the diff yourself (`git diff`): it must match the step.
3. **Commit that step** (only its files) with a clear message, so every step has its own fallback. The owner doesn't need to approve step commits inside this flow (CLAUDE.md decision 2026-12-28).
4. If the plan marks this step as a **mid-build check**: give the owner its test steps and wait (this is the only planned stop between gates).

Then **QA round 1**: give qa the list of changed files and the full `git diff <start-commit> HEAD` saved to `features/<feature-name>/changes.diff` (delete that file after the feature is done; don't commit it). If QA fails: builder fixes only the failed criteria (with the latest qa-report-round<n>.md), file check, commit, QA again. **At most 2 fix rounds** (QA rounds 2 and 3).

### Small questions (don't stop)
When an agent's Questions / blockers raises something that **has a safe, reversible default**, take your recommended answer, carry on, and log it in `decisions.md`: the question, what you chose, why, and how to reverse it. The owner reviews them at Gate 2.

### Hard stops (interrupt the owner right away)
- A data change, data deletion or file deletion that Gate 1 didn't approve.
- The plan must change in a real way (new step, new file, different behaviour from what the owner approved).
- An agent changed a file it shouldn't.
- The same criterion fails in two QA rounds, or anything still fails after round 3. Give your read of why and a recommendation.
- An unclear requirement with **no** safe default.
- Anything touching secrets.

When you hard-stop, still say what you'll do next once they answer, so one reply unblocks you.

## Gate 2 — The review packet (one message, then wait)
- What was built, in plain language, with the commits.
- QA result per criterion (PASS / FAIL / UNCLEAR) and any QA notes, each with your recommendation.
- Every entry in `decisions.md`, each with how to reverse it.
- **One test checklist**: first how to get the test data (the local copy at http://localhost:8000 has none of the phone's data), then the steps per criterion, from the final QA report.
- Docs and backlog: confirm they were updated (the plan's final step).

End by asking: does the checklist pass, any decision to reverse, and may I push? On "passes": commit `story.md`, `plan.md`, `ux-review.md`, `qa-report-round*.md`, `decisions.md` (not `changes.diff`). Remind them that **pushing to main publishes the app**, and push only on their yes. On a failure: fix it via the builder, then re-run QA and send a new review packet.
