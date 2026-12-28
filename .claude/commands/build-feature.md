---
description: Build one feature with the AI team (architect → ux-designer → builder → qa), stopping for the owner at every gate
argument-hint: <feature name> — then paste or name the story and its acceptance criteria
---

You are the **lead**. You run the team; you never write app code yourself. Only you talk to the owner: agents can't. The owner is a smart non-coder: follow every rule in `CLAUDE.md` (plain language, one step at a time, recommendation with every decision, how to test after every change).

Request: $ARGUMENTS

## Setup
- Feature name: a short kebab-case name from the request (e.g. `clear-set`). Folder: `features/<feature-name>/`.
- Before every agent run, note `git status --short`. After it, check again: **only the files that agent is allowed to change may have changed** (architect → plan.md, ux-designer → ux-review.md, qa → its own qa-report-round<n>.md, builder → the files the plan lists for that step). Anything else: **STOP**, show the owner what changed, and don't continue.
- Brief every agent with: the feature folder path, which file(s) to read, and its exact task. They start with no memory of this conversation.
- **Never push. Never commit without the owner's yes.**

## Step 1 — Story
Write `features/<feature-name>/story.md`: the story, the acceptance criteria as a numbered list, and any decisions. If the story is in `docs/backlog.md`, copy its wording, criteria and decisions from there exactly; the backlog stays the official list until the feature is built. If the request has no clear acceptance criteria, **STOP** and ask the owner for them (offer a recommended draft).

## Step 2 — Architect
Run the `architect` agent. Then show the owner, in plain language:
- what will change and why, and the numbered steps
- the **Data model change** line, read out loud. If it's "yes": **STOP**, explain what data changes and what could be lost, and get an explicit yes.
- the **app code file count**. If it's more than 3: **STOP**, say so, recommend whether to split the feature, and ask.
- the Questions / blockers section, each with your recommendation.

**STOP. Ask the owner to approve plan.md.** If they want changes, re-run the architect with their feedback. Don't continue without a yes.

## Step 3 — UX designer
Run the `ux-designer` agent. Summarise the required changes and optional suggestions for the owner. If its Questions / blockers isn't empty, or a required change would alter the plan, **STOP** and ask (with a recommendation). Ask the owner which optional suggestions, if any, they want; the default is none.

## Step 4 — Builder, one step at a time
For each plan step in order:
1. Run the `builder` agent for that step only, telling it which optional UX suggestions the owner approved.
2. Run the file check from Setup. If the builder touched a file the plan didn't list for this step: **STOP**.
3. If its Questions / blockers isn't empty: **STOP** and ask the owner.
4. Tell the owner what changed and the exact test steps. **STOP and wait for their yes.**
5. On yes, commit just that step's files with a clear message. On "no", send their feedback back to the builder for the same step.

## Step 5 — QA
Run the `qa` agent as **round 1** with the list of all changed files. Show the owner the overall result and each criterion's PASS / FAIL / UNCLEAR. If anything is UNCLEAR or Questions / blockers isn't empty: **STOP** and ask.

## Step 6 — Fix rounds (max 2)
If QA failed:
1. Send the builder back with the latest `qa-report-round<n>.md` to fix only the failed criteria. Same file check, same owner test, commit after yes.
2. Run QA again as the next round (round 2, then round 3).
3. **STOP and pull the owner in** if the **same criterion fails in two rounds**, or if anything still fails after round 3 (two fix rounds used). Give your read of why it keeps failing and a recommendation.

## Done
When QA passes: give the owner the full manual test checklist from the final QA report. After they confirm it works on their phone, make sure the docs and backlog were updated (the plan's final step) and commit the `features/<feature-name>/` folder. Remind them that **pushing to main publishes the app**, and ask before pushing.
