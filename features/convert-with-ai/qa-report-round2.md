# QA report — Convert with AI prompt helper — round 2

Overall: PASS

Round 1's only failure, the example's exercise count in the docs, is fixed. Both docs now say 13, which matches the code. The "(slow lowering)" change is the same in the prompt's example and the dev check, and no doc quotes the old note. The fix commit (44d8f96) changed only `plan-import.js`, `plan-prompt-test.js`, `docs/requirements.md` and `CLAUDE.md`. The full diff still touches the same 12 files as in round 1, and criteria 1–7 are unchanged passes.

## Test data (do this first)
The local copy at http://localhost:8000 starts with none of the phone's data. Use a **new private browser window** so it starts empty. The starter list is added on first open, then you see the welcome screen. On a computer there's no Add to Home Screen step.
1. Open a private window, go to http://localhost:8000 and reload twice. You're on the welcome screen. Do owner tests A and B below **first**, while there are 0 programs.
2. Welcome → **Build my own** → create a program (any name, e.g. "Empty test") and save it without adding any exercise. This is the "no exercises" program for test D (Copy my plan as text with nothing in it should still say "Nothing to copy", as before).
3. After test D: Program tab → **Import a new program from text** → **Show the format** → **Copy example** → **Paste** → **Read my plan** → **Save as new program**. The active program now has exercises, which test E and test F need.
4. For the fallback tests (F), open the app on the same computer at its network address instead, e.g. `http://192.168.x.x:8000`. That address has no clipboard and its own empty data, so first do welcome → **Start with a sample** → any sample.
5. For the real AI check (test G), you need the messy sample plan under criterion 4 and any AI chat you like.

## Acceptance criteria
### 1. "The import paste screen (reached from Program → "Import a new program from text" and from onboarding → "Paste my own plan") has a "Copy a prompt for an AI chat" action (final wording from the ux-designer), with a short line explaining what to do: copy, paste into any AI chat with your plan, copy the answer, paste it back here."
- Code check: PASS. The button is in `plan-import-screen.js:56` (id `pi-ai`, "Copy instructions for an AI chat"), in its own row with its note, between Paste / Clear and Show the format. The fix round didn't touch this file.
- Since last round: unchanged pass.
- Owner test (A, then again later from the Program tab):
  1. Welcome → **Paste my own plan**. Below Paste / Clear you should see a full-width soft button **Copy instructions for an AI chat**, with a small gap above it.
  2. Under the button is the grey line "Plan written another way? Paste these instructions and your plan into any AI chat, then copy its answer into the box above."
  3. Open **Show the format**. Its last bullet reads "Plan written another way? Use **Copy instructions for an AI chat** above."
  4. Later, Program tab → **Import a new program from text** shows the same thing.

### 2. "Tapping it copies a ready-made prompt to the clipboard and shows a short confirmation with the next steps."
- Code check: PASS. The tap calls `copyTextOrShow(AI_PROMPT, …)` straight away, with no `await` before it (`plan-import-screen.js:112-113`). `copyTextOrShow` is in `ui.js:236`. The pasted-instructions guard uses `AI_PROMPT.slice(0, 50)` (`plan-import-screen.js:14,130`). The prompt's first 50 characters didn't change in the fix, so the guard still works.
- Since last round: unchanged pass.
- Owner test (A):
  1. Type "hello" in the plan box, then tap **Copy instructions for an AI chat**. You should see the sheet **Instructions copied**, which says "Now open any AI chat, paste them in, … The app only copied text and sends nothing anywhere."
  2. Tap **OK**. "hello" is still in the box.
  3. Paste into Notes or any text field. The whole instructions are there, starting "Rewrite my training plan (at the end of this message)…" and ending with the line "MY PLAN:". In the EXAMPLE part, the third exercise line reads `Lat pulldown (slow lowering) | 3x10-12 | - | 90s`.
- Guard test:
  1. Clear the box, then long-press → Paste the instructions into the box and tap **Read my plan**.
  2. You should see **That's the AI instructions**, saying that nothing was changed.
  3. After OK you're still on the paste screen with your text kept, and no review screen opens.

### 3. "The prompt describes the import format completely and exactly as the parser reads it (Flow 6) … It ends with a clear place for the user's plan."
- Code check: PASS. The only change to the prompt since round 1 is the example note "slow negatives" → "slow lowering" (`plan-import.js:32`). A note in brackets after the name goes through `splitNote` as before. The rules text (`plan-import.js:46-90`) is unchanged, and it still ends "MY PLAN:". The fix also settles round 1's question 3: the example no longer uses "negatives", a word the name rule (`plan-import.js:58`) lists as a level, as a plain note.
- Since last round: unchanged pass.
- Owner test: covered by test H (the dev page) and test G (a real AI chat).

### 4. "Works for real: a messy sample plan run through the prompt by an AI chat gives text that "Read my plan" reads with no unreadable lines (weight or level questions on the review are fine) (checked by the owner with one AI chat of their choice)."
- Code check: PASS on the code side. Every form the prompt teaches reads without red (see criteria 3 and 7). Whether an AI chat follows the prompt can only be shown by your test.
- Since last round: unchanged pass (code side). You haven't run the real AI test yet.
- Owner test (G):
  1. Tap **Copy instructions for an AI chat** and paste them into an AI chat.
  2. On the line after "MY PLAN:", paste this messy plan and send it:
```
UPPER A (Monday)
Warm up: 10 min rower + band dislocates
A1) DB bench 4 x 8-10 @ 60lbs each, rest 90-120 sec
A2) chin ups 4 x AMRAP
OHP 3x6 135 lbs, 2-3 min rest
lat raises 3 sets 15,12,10 light
tricep pushdown 3x12-15 superset w/ hammer curls 3x12 (25lb DBs)
copenhagen plank 3 x 20s each side

LOWER (Wed)
5 min bike, then leg swings
Back squat 5x5 @ 80% 1RM, RPE 8, rest 3-4 min
RDL 3x8 100kg tempo 3-1-1
walking lunges 3 x 12/leg w/ 20kg DBs
farmer carry 3 x 40m with 32kg kbs
hanging leg raises 3xmax
calf raises 4x15 slow
nordic curls 3x5 negatives

SKILLS (Fri)
tuck FL holds 5x10s
HS practice 10 min, no rest
pistol progression - assisted 3x5 per leg
ring dips 3x5 +5kg, 2min
stretch 10 min at the end
```
  3. Copy the chat's whole answer. Back in the app, open the import paste screen, tap **Paste**, then **Read my plan**.
  4. You should see **no red (unreadable) lines**, and 3 days (about Upper A, Lower and Skills), each starting `Day N – …`. Check these:
     - No warm-up, bike or stretch lines.
     - Dumbbell bench press at 27 kg per hand, rest 2:00.
     - Chin-up as 4 × 5 with a "max reps" note.
     - Overhead press at about 61 kg, rest 3:00.
     - Lateral raise as a range 3 × 10–15, asking for a weight, with "light" in its note.
     - Tricep pushdown and hammer curl on separate lines (hammer curl about 11.5 kg per hand).
     - Copenhagen plank as a hold, 3 × 20 s, with an "each side" note.
     - Back squat asking for a weight, with "80% 1RM, RPE 8" in its note, rest 4:00.
     - Romanian deadlift at 100 kg.
     - Walking lunge 3 × 12 per leg.
     - **Farmer carry as 3 × 1** (weighted, 32 kg per hand), **not** a 40:00 hold. A 40-minute hold would be the silent misread that the "never m" rule guards against.
     - Hanging leg raise 3 × 5 with "max reps".
     - New this round: **Nordic curl** as 3 × 5, most likely at a level like "Negatives" (the app then asks which of the starter ladder's levels it means, e.g. "Partial negatives" or "Full negatives"). That's a question, which is fine. Only a red line is a failure.
     - Front lever as a hold at the level Tuck, 5 × 10 s.
     - Handstand practice as a 10-minute hold with no rest timer.
     - Pistol squat 3 × 5 per leg at the level "Assisted".
  5. Questions on the review are fine: weights (lateral raise, back squat, maybe tricep pushdown and calf raise) and levels (e.g. Pistol Squat: the starter ladder has "Assisted pistol", not "Assisted"). Also check that no **weighted** exercise was turned into a level (e.g. nothing like "Lat pulldown | … | BW – Negatives"). If you see any red line, a day named after a title line, or a stray sentence or "```" from the chat, write down the exact line. Don't save.

### 5. "If the browser refuses the clipboard, the prompt is shown in a box to copy by hand (the same pattern as "Copy my plan as text"). Nothing fails silently."
- Code check: PASS. `copyTextOrShow` / `copyByHandSheet` in `ui.js` and both callers (`plan-import-screen.js:113`, `programs.js:170`) are unchanged since round 1. Copy my plan as text still calls it straight from the tap (`programs.js:160-170`).
- Since last round: unchanged pass.
- Owner test (F), on the network address:
  1. Program tab → **Copy my plan as text**. You should see **Copy it by hand**, with "Your browser didn't let the app copy. Your whole plan is in the box below: …", the label "Your plan", the plan selected in the box, and the note "Nothing was changed. The program name and weekly goal aren't in the text."
  2. Scroll inside the box: the sheet stays open. **Done** closes it.
  3. **Import a new program from text** → **Copy instructions for an AI chat**. You should see **Copy it by hand**, with "…The instructions are in the box below: …", the label "Instructions for the AI chat", and the whole instructions in the box (scroll to the end: "MY PLAN:"). The note reads "Nothing was changed. Paste them into any AI chat, add your plan after MY PLAN:, then copy its answer back into the box on this screen."
  4. **Done** closes it.

### 6. "No network, no keys, writes nothing: the app makes no network call, stores no key, and changes no data. Works offline."
- Code check: PASS. The fix commit only changed a text string in `plan-import.js`, a dev file and docs. No `fetch`, storage or Dexie write was added. The app loads no new file.
- Since last round: unchanged pass.
- Owner test (C):
  1. On localhost, open the import paste screen once.
  2. Open DevTools → Network, tick **Offline**, and reload.
  3. The paste screen (or the welcome screen) still opens.
  4. Tap **Copy instructions for an AI chat**. "Instructions copied" appears, and the Network list shows no new request from the tap.

### 7. "The prompt's format description and the parser stay in step: the prompt lives next to `FORMAT_EXAMPLE` in `plan-import.js` …, and the docs say they must be changed together; the Prompt example check on `plan-import-test.html` passes."
- Code check: PASS.
  - The new Lat pulldown line is the same in both files: `plan-import.js:32` and `plan-prompt-test.js:19` (the expected line and `note: 'slow lowering'`). `checkEntry` (`plan-prompt-test.js:82-93`) compares the line text and every field, so any mismatch would show as a FAIL. The parser reads the line as: weighted, 3 × 10, top 12, no weight (asks for a weight), note "slow lowering", rest 90. That matches what the check expects.
  - "The prompt contains the example word for word" still holds, because `AI_PROMPT` builds the example in with `${AI_PROMPT_EXAMPLE}` (`plan-import.js:88`). "Ends with MY PLAN:" still holds too.
  - There are still 15 example rows, 4 extra rows and 2 prompt checks, so the page should show 21 / 21.
- Since last round: unchanged pass.
- Owner test (H):
  1. Open http://localhost:8000/plan-import-test.html and reload it **twice**.
  2. At the bottom, under **Prompt example**, you should see "21 / 21 as expected", with every row PASS: 15 example lines (the Lat pulldown row shows `note "slow lowering"`), 4 extra lines and 2 prompt checks.
  3. Below them is the whole prompt in a tall box, with its character count (about 3,400; one character fewer than before).
  4. The parser table and **Round trip** above still look as before.

### 8. "The docs describe the action (`requirements.md`, `user-flows.md` Flow 6, `design-spec.md` if the layout is described there) and the item is removed from `docs/backlog.md`."
- Code check: PASS.
  - `docs/requirements.md:112` now says "an example plan of 2 days and 13 exercises (`AI_PROMPT_EXAMPLE`)", and `CLAUDE.md:162` says "2 days, 13 exercises".
  - Counted in `plan-import.js:29-44`, the example has 7 exercise lines under Day 1 and 6 under Day 2, which makes 13. That matches the docs and the dev check's 13 exercise rows.
  - No doc in `/docs` or CLAUDE.md quotes the Lat pulldown note. I searched the repo outside `features/` for "slow negatives", and the only hits are the rule's level list and the starter Nordic Curl levels, both correct.
  - Everything else from round 1 still holds: Flow 6, design-spec and architecture are updated, and the backlog item is removed.
- Since last round: **fixed**.
- Owner test: none needed (docs only).

## Rule checks
- UX required changes all done: yes. R1–R8 and the approved optionals are as in round 1. The fix touched only the example's note text, and the UX review didn't set that wording.
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok. The fix added no code logic.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a. The app loads no new file, and `plan-prompt-test.js` is a dev file, correctly not cached. `CACHE_NAME` stays `gym-tracker-v14`.
  - The old example is cached, though. Because the cache is served first, the on-phone prompt shows the new note from the **second** reload after going live. This is harmless: both notes read the same.
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok. The full diff touches the same 12 files as round 1, all planned. The fix commit changed only the 4 files the lead named, and `decisions.md` entry 9 records the note change with how to reverse it.

## Questions / blockers
1. **`plan.md` and `ux-review.md` in the feature folder still show "(slow negatives)"** (`features/convert-with-ai/plan.md:68,102`, `ux-review.md:107`). These are the planning record, not the docs that describe the code, and decision 9 logs the change. Recommendation: leave them as they are, as history. Safe default: yes.
2. Round 1's questions 2, 4, 5, 6 and 7 still stand, all as notes and none as failures:
   - reps that change from set to set become a range, so a pyramid never counts as a clean session;
   - timed work with a weight becomes a hold;
   - a weighted pull-up can land on the Pull-up ladder;
   - the story's "(max reps)" shorthand differs from the prompt, and the prompt is correct;
   - the distance example isn't on the dev page.

   Recommendation: accept all five, as in round 1. Safe default: yes.
3. Round 1's question 3 (negatives) is settled by decision 9. I added a "nordic curls … negatives" line to the test G sample so your real AI check also covers a level written as "negatives". Recommendation: if test G shows a weighted exercise turned into a `BW – …` level, add "(on a bodyweight exercise)" to the level rule in a later tidy. Safe default: yes.
