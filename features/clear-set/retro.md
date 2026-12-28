# Retro — clear-set (first run of the AI team), 2026-12-28

## The run in numbers
| | |
|---|---|
| Change size | 2 app code files (~30 lines) + 8 docs |
| Agent runs | 8: architect ×2, ux-designer ×1, builder ×4, qa ×1 |
| Agent working time | ~11 minutes in total |
| Owner stops | 9: criteria, plan, UX review, step 1, step 2, step 3, docs, QA, push. 6 of them were a plain "yes, continue" |
| QA rounds | 1 (PASS, 7/7) |
| Estimated solo time | ~20 minutes with 2–3 stops |

**Main finding:** the wasted time was the owner waiting at gates, not the agents working.

## Per agent
| Agent | Did its job? | Did it improve the result? | Weak spots |
|---|---|---|---|
| architect | Yes: precise plan, 6 good questions | **Yes, clearly.** It found the "old workout revives as Resume" risk (now a backlog bug) and the "un-skip a cleared set gives an empty row" problem | Pointed at lines by number, which went stale; wrote a 4-sentence confirm message |
| ux-designer | Yes: short, specific required changes | **Yes, clearly.** It caught a confirm message that would print "null" and a one-tap 0 × 0 save that breaks a streak | None this run |
| builder | Yes: stayed inside the planned files and flagged its 3 extra doc edits | **Neutral.** Same code a single session would write; its value is discipline, not extra quality | Its test steps assumed the phone's data |
| qa | Mostly: thorough, found a real but harmless edge case with "Check my library" | **A little.** It found nothing that needed fixing | Can only read code; couldn't run `git diff` (no terminal); listed files it only read as if it had changed them |
| lead | Verified every report and file change | The checks found nothing wrong this time: cheap insurance | Didn't think about test data until step 1 |

## What we learned
1. **Quality came from reviewing before coding.** The architect and ux-designer caught problems on paper, where they cost nothing to fix.
2. **Docs got better.** Eight docs were updated and checked; a single session would likely have missed one or two.
3. **Code quality was about the same** for a change this small.
4. **The gates were the cost.** Most were confirmations, and each one could idle for minutes while the owner was busy elsewhere.
5. **The biggest gap is that nothing can be tested automatically.** QA reads code, and the owner tests by hand with fake data on the local copy, which has none of the phone's data.

## Changes made because of this retro
- **Two-gate flow** in `/build-feature`. A start packet holds all decisions, the team then works without waiting (the lead commits each step), and a review packet holds the results, any decisions made along the way, one test checklist and the push question. Hard stops are kept only for things that can't wait. Small safe-default questions are logged in `decisions.md`.
- **Light path:** no UX review when nothing on screen changes.
- **Architect:** cites quoted text, not line numbers; leaves on-screen wording to the ux-designer; adds "Test data needed", "Mid-build check" and "Screen changes" to every plan; every question carries a recommendation and says whether it has a safe default.
- **ux-designer:** writes all on-screen wording, word for word.
- **builder:** re-reads its changes before replying and lists anything beyond the plan.
- **qa:** gets the full diff (`changes.diff`, never committed); starts its checklist with test data.
- **Notification:** a sound and a Mac banner when Claude stops and waits.
- **No new agents.** Instead the backlog has an **engine test page**, so QA and the owner get a real check before the engine-heavy stories.

## What to compare at the next retro
- How many owner stops there were, and how long the owner waited in total.
- How many issues each agent caught that changed the result.
- Whether the decisions logged in `decisions.md` were ever reversed (a sign the safe defaults were unsafe).
- How many QA rounds it took.
