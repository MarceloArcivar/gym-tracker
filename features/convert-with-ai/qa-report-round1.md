# QA report — Convert with AI prompt helper — round 1

Overall: FAIL

The only failure is in the docs: they say the prompt's example has 14 exercises, but it has 13. It's a one-word fix in two docs. The code passes on every criterion, and so do all UX required changes.

## Test data (do this first)
The local copy at http://localhost:8000 starts with none of the phone's data. Use a **new private browser window** so it starts empty: the starter list is added on first open, then you see the welcome screen. On a computer there's no Add to Home Screen step.
1. Private window → http://localhost:8000 → reload twice. You're on the welcome screen. Do owner tests A and B below **first**, while there are 0 programs.
2. Welcome → **Build my own** → create a program (any name, e.g. "Empty test"), save it without adding any exercise. This is the "no exercises" program for test D.
3. After test D: Program tab → **Import a new program from text** → **Show the format** → **Copy example** → **Paste** → **Read my plan** → **Save as new program**. The active program now has exercises (for test E).
4. For the fallback tests (F): on the same computer, open the app at its network address instead, e.g. `http://192.168.x.x:8000`. That address has no clipboard and its own empty data, so first do welcome → **Start with a sample** → any sample.
5. For the real AI check (test G): the messy sample plan under criterion 4, and any AI chat you like.

## Acceptance criteria

### 1. "The import paste screen (reached from Program → "Import a new program from text" and from onboarding → "Paste my own plan") has a "Copy a prompt for an AI chat" action (final wording from the ux-designer), with a short line explaining what to do: copy, paste into any AI chat with your plan, copy the answer, paste it back here."
- Code check: PASS. The action is in `plan-import-screen.js:55-58` (`renderPaste`): its own `btn-row`, a `btn btn-soft` with id `pi-ai` and the label "Copy instructions for an AI chat" (Gate 1 answer 2), then a `.note` that covers all four steps. It sits between the Paste / Clear row (51-54) and "Show the format" (59). Both entry points reach it: Program uses `renderPlanImportScreen` (`programs.js:25`) and onboarding renders the same screen, which is unchanged.
- Owner test (A, then again later from the Program tab): welcome → **Paste my own plan**. Below Paste / Clear you should see a full-width soft button **Copy instructions for an AI chat**, with a 10 px gap above it. Under it is the grey line "Plan written another way? Paste these instructions and your plan into any AI chat, then copy its answer into the box above." Open **Show the format**: its last bullet reads "Plan written another way? Use **Copy instructions for an AI chat** above." Later, Program tab → **Import a new program from text** shows the same thing.

### 2. "Tapping it copies a ready-made prompt to the clipboard and shows a short confirmation with the next steps."
- Code check: PASS. The click handler at `plan-import-screen.js:112-125` calls `copyTextOrShow(AI_PROMPT, …)` right away, with no `await` before it. `copyTextOrShow` (`ui.js:236-252`) calls `navigator.clipboard.writeText` as its first statement. When the write succeeds, it shows `noticeSheet` "Instructions copied", with the exact UX message. The tap doesn't touch `pastedText`, the text box or Read my plan.
- Owner test (A): type "hello" in the plan box, then tap **Copy instructions for an AI chat**. You should see the sheet **Instructions copied**, which says "Now open any AI chat, paste them in, … The app only copied text and sends nothing anywhere." Tap **OK**. "hello" is still in the box. Paste into Notes (or any text field): the whole instructions are there, starting "Rewrite my training plan (at the end of this message)…" and ending with the line "MY PLAN:".
- Also check the pasted-instructions guard (Gate 1 answer 1, `plan-import-screen.js:130-136`). Clear the box, long-press → Paste the instructions into the box, tap **Read my plan**. You should see **That's the AI instructions** ("The box has the instructions for the AI chat, not a plan. …Nothing was changed."). After OK you're still on the paste screen with the text kept, and no review screen.

### 3. "The prompt describes the import format completely and exactly as the parser reads it (Flow 6) … It ends with a clear place for the user's plan."
- Code check: PASS. I traced every rule and example form in `AI_PROMPT` (`plan-import.js:46-90`) through `parsePlan` (`plan-import.js:254-307`):
  - **Day lines.** `Day 1 – Pull` is cleaned to `Day 1 - Pull`, `DAY_N` drops the "Day 1" and the dash, and the day reads as "Pull". A bare `Day 1` stays "Day 1" (`dayName`, 114-121).
  - **Parts.** More than 4 parts is flagged as unreadable. The prompt says at most 4 (279-281).
  - **Targets** (`parseTarget` / `durationSeconds`, 131-158). `4x5` and `3x8-10` read as reps and a range. `/leg`, `/side`, `/arm` and `/hand` set per side (a plural "s" is fine too). `3x40s`, `1x5 min` and `1:30` read as durations. `1x10 attempts` reads 10 reps with the note "attempts".
  - **Forms the prompt forbids** really would go wrong. `30s/side` and `30s each side` match neither target form, so they'd be unreadable. `AMRAP` / `max` are unreadable too. `40m` reads as **40 minutes** with no warning (line 134). So the rules "never m", "never 30s/side", "3x5 with (max reps) after the name" and "a distance as 3x1 with the distance in brackets" each steer around a real trap. The in-sentence example `Farmer carry (40 metres) | 3x1 | 24 kg per hand` reads as weighted, 3 × 1, 24 kg, label "per hand", note "40 metres".
  - **Load** (`parseLoad`, 179-196). `60 kg` and `62.5 kg` read as weights. `+10 kg` reads as 10 kg with the label "added". `20 kg per hand` reads as 20 kg with the label "per hand". `BW` becomes a ladder at the level "Bodyweight". `BW – Tuck` is checked before the band rule, so "BW – Red band" also reads as a level. "Medium band" / "Red band" become a band level. `-` makes the review ask "what weight?".
  - **Load traps.** Percent and RPE in the load would be misread as kg (`70%` → 70 kg, `8 RPE` → 8 kg), and "lb" makes the review ask about an unknown label. The prompt sends %, RPE and words like light/heavy into brackets and converts pounds.
  - **Rest** (`parseRest`, 198-206). `90s`, `2 min`, `1:30` and `150s` read fine. `-` means no rest timer. Leaving it out means the default rest. `2-3 min` can't be read, so the review asks about it; the prompt says to write the longer time.
  - **Brackets.** Only the name part is searched for brackets (`splitNote`, 124-129). Several pairs are joined into one note, and a bracket inside a bracket would leave a stray ")". That's why the prompt says "one pair, commas inside".
  - **Story wording.** Everything criterion 3 lists is in the prompt: only the plan text (no commentary, tables, markdown or code block), `-` for a weight that isn't given, `BW` always for bodyweight, rest left out when not given, pounds converted, rest ranges, AMRAP, warm-ups left out, supersets, holds done on each side, RPE / % / distance in brackets, full singular names, levels out of the name, only the first week, light/heavy. It ends with "MY PLAN:".
- Owner test: covered by test H (the dev page) and test G (a real AI chat).

### 4. "Works for real: a messy sample plan run through the prompt by an AI chat gives text that "Read my plan" reads with no unreadable lines (weight or level questions on the review are fine) (checked by the owner with one AI chat of their choice)."
- Code check: PASS on the code side. Every form the prompt teaches reads without red (see 3, and the dev check in 7). Whether an AI chat follows the prompt can only be shown by your test.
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

SKILLS (Fri)
tuck FL holds 5x10s
HS practice 10 min, no rest
pistol progression - assisted 3x5 per leg
ring dips 3x5 +5kg, 2min
stretch 10 min at the end
```
  3. Copy the chat's whole answer. Back in the app, open the import paste screen, tap **Paste**, then **Read my plan**.
  4. What you should see: **no red (unreadable) lines**, and 3 days (about Upper A, Lower, Skills), each starting `Day N – …`. Check these:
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
     - **Farmer carry as 3 × 1** (weighted, 32 kg per hand), **not** a 40:00 hold. A 40-minute hold would be the silent misread the "never m" rule guards against.
     - Hanging leg raise 3 × 5 with "max reps".
     - Front lever as a hold at the level Tuck, 5 × 10 s.
     - Handstand practice as a 10-minute hold with no rest timer.
     - Pistol squat 3 × 5 per leg at the level "Assisted".
  5. Questions on the review are fine: weights (lateral raise, back squat, maybe tricep pushdown and calf raise) and levels (e.g. Pistol Squat: the starter ladder has "Assisted pistol", not "Assisted"). If you see any red line, a day named after a title line, or a stray sentence or "```" from the chat, note the exact line for round 2. Don't save.

### 5. "If the browser refuses the clipboard, the prompt is shown in a box to copy by hand (the same pattern as "Copy my plan as text"). Nothing fails silently."
- Code check: PASS. In `ui.js:237-251`, a missing `navigator.clipboard` (which throws at once) and a rejected write both log to the console and open `copyByHandSheet`. The sheet (`ui.js:254-276`) has a `.sheet-msg`, a `.field` with a `.fl` label, a read-only `.pi-text` box (10 rows) holding the whole text, and a `.sheet-note`. It also has a primary **Done**; touches in the box don't drag the sheet closed, and the text is selected after 320 ms. This is the same code Copy my plan as text used before the move. The wording for both uses is passed in (`plan-import-screen.js:118-123`, `programs.js:533-538` in the diff) and matches the UX text word for word. Every path ends in a sheet, so nothing fails silently.
- **Copy my plan as text is unchanged.** Comparing the old and new strings in `changes.diff`:
  - "Plan copied" keeps the same message, with `plural`.
  - "Copy it by hand" keeps the same message, the label "Your plan", the same note and "Done".
  - "Couldn't copy your plan" and "Nothing to copy" are untouched (`programs.js:162-169`).
  - The click still calls `copyPlan` straight from the tap (`programs.js:125`), with no `await`.
  - The only difference: the sheet's fixed texts now pass through `escapeHtml` (apostrophes look the same on screen) and its ids are `cbh-text` / `cbh-done` (lead decision 1; no other file uses them).
- Owner test (F): on the network address, first do Program tab → **Copy my plan as text**. You should see **Copy it by hand** with "Your browser didn't let the app copy. Your whole plan is in the box below: …", the label "Your plan", the plan selected in the box, and the note "Nothing was changed. The program name and weekly goal aren't in the text." Scroll inside the box: the sheet stays. **Done** closes it. Then **Import a new program from text** → **Copy instructions for an AI chat**. You should see **Copy it by hand** with "…The instructions are in the box below: …", the label "Instructions for the AI chat", the whole instructions in the box (scroll to the end: "MY PLAN:"), and the note "Nothing was changed. Paste them into any AI chat, add your plan after MY PLAN:, then copy its answer back into the box on this screen." **Done** closes it.

### 6. "No network, no keys, writes nothing: the app makes no network call, stores no key, and changes no data. Works offline."
- Code check: PASS. The changed app code has no `fetch`, XHR or beacon. The only `fetch` in the repo is the offline cache's existing one in `sw.js:73`. The helper and the pasted-instructions check use no Dexie, `localStorage` or `sessionStorage`, and they return before `db.exercises.toArray()` (`plan-import-screen.js:130-136`). No new file is loaded by the app. `ui.js`, `plan-import.js` and `plan-import-screen.js` are already in `SHELL_FILES` (`sw.js:30,40,41`).
- Owner test (C): on localhost, open the import paste screen once. Then DevTools → Network → tick **Offline** and reload. The paste screen (or the welcome screen) still opens. Tap **Copy instructions for an AI chat**: "Instructions copied" appears, and the Network list shows no new request from the tap.

### 7. "The prompt's format description and the parser stay in step: the prompt lives next to `FORMAT_EXAMPLE` in `plan-import.js` …, and the docs say they must be changed together; the Prompt example check on `plan-import-test.html` passes."
- Code check: PASS.
  - **Where the prompt lives.** `AI_PROMPT_EXAMPLE` and `AI_PROMPT` sit right after `FORMAT_EXAMPLE` (`plan-import.js:29-90`), and the header comment gives the keep-in-step rule (11-13). `FORMAT_EXAMPLE` is unchanged.
  - **Where the docs say so.** `requirements.md` ("Keep in step"), `architecture.md` (`plan-import.js` and `plan-prompt-test.js` lines) and CLAUDE.md (Build / test / run, and the decision entry).
  - **The dev check, line by line.** I traced all 15 example rows (2 day lines, 13 exercise lines) and the 4 extra lines in `plan-prompt-test.js:344-367` against the parser: every expected field matches what `parsePlan` returns. Both checks on the whole prompt hold: the example is there word for word after "\nEXAMPLE\n", and the last line is "MY PLAN:". So the page should show **21 / 21 as expected**.
  - **How the check is loaded.** It comes in as an external module (`plan-import-test.html`), never imports `db.js` or Dexie, and isn't in `SHELL_FILES`.
- Owner test (H): open http://localhost:8000/plan-import-test.html and reload it **twice**. At the bottom, under **Prompt example**, you should see "21 / 21 as expected". Every row says PASS: 15 example lines, 4 extra lines (/side, /arm, /hand, rest - on a weighted line) and 2 prompt checks. Below them is the whole prompt in a tall box, with its character count (about 3,400). The parser table and **Round trip** above still look as before.

### 8. "The docs describe the action (`requirements.md`, `user-flows.md` Flow 6, `design-spec.md` if the layout is described there) and the item is removed from `docs/backlog.md`."
- Code check: **FAIL**.
  - **What's done.** All three docs describe the action, the notice, the by-hand sheet and the pasted-instructions guard with the exact wording. Flow 6's opening sentence says the app still calls no AI. `architecture.md` is updated. The backlog item is removed ("None ready right now.").
  - **What's wrong.** Two docs give the wrong size for the example: `docs/requirements.md:112` says "an example plan of 2 days and 14 exercises (`AI_PROMPT_EXAMPLE`)", and the new decision entry at `CLAUDE.md:162` says "2 days, 14 exercises". The code's example (`plan-import.js:29-44`) has **13** exercises: 7 on Day 1 and 6 on Day 2. The dev check agrees: its 15 example rows are 2 day lines plus 13 exercise lines.
- How to see it: open `plan-import.js` and count the exercise lines of `AI_PROMPT_EXAMPLE` (the lines with `|`): 13. Then read `docs/requirements.md`, the "Copy instructions for an AI chat" paragraph: it says 14. What it should say: "2 days and 13 exercises" (and "2 days, 13 exercises" in CLAUDE.md).
- Owner test: none needed beyond the fix. It's a doc-only correction.

## Rule checks
- **UX required changes all done: yes.**
  - R1: own `btn-row`, a soft button, a `.note`, id `pi-ai`, no icon, not primary.
  - R2: all wording is word for word (button, note, notice, by-hand sheet).
  - R3: Copy my plan as text keeps its strings word for word.
  - R4: the example uses `Front lever | … | BW – Tuck` and `Muscle-up | … | Medium band`.
  - R5: the full, singular names rule.
  - R6: "each side" is no longer in the bracket list, and the prompt adds "Never write each side in brackets for reps".
  - R7: the distance rule and "never m".
  - R8: the plain band sentence.
  - The approved optionals are in too: 1 (first week, `plan-import.js:54`), 2 (light/heavy, `:80`) and 4 (the Show the format pointer, `plan-import-screen.js:69`). Also UX Q1, the pasted-instructions notice, with its exact wording.
- **CLAUDE.md coding standards: ok.** `copyTextOrShow` reuses `openSheet` / `noticeSheet` / `escapeHtml`, and the old copy in `programs.js` is removed (`openSheet` was dropped from its imports, and nothing else there used it). No `alert` / `confirm`. Nothing is written. No Set rows involved. No cross-tab imports (`plan-import-screen.js` imports only `ui.js` / `util.js` / `plan-import.js` / `db.js`, as before). No inline script: the new dev script is a module file, and the dev page's existing inline script was left as is, per the 2026-12-29 decision.
- **New files added to SHELL_FILES and CACHE_NAME bumped: n/a.** The app loads no new file. `plan-prompt-test.js` is dev only and rightly not in `SHELL_FILES`. `CACHE_NAME` stays `gym-tracker-v14`.
- **Docs describe the new code; item removed from backlog: issue.** The example's exercise count is 14 in the docs and 13 in the code (criterion 8). Everything else matches, and the backlog item is removed.
- **Only planned files were changed: ok.** These app files: `ui.js`, `programs.js`, `plan-import.js`, `plan-import-screen.js`. These dev files: `plan-import-test.html`, new `plan-prompt-test.js`. These docs: `requirements.md`, `user-flows.md`, `design-spec.md`, `architecture.md`, `backlog.md`, `CLAUDE.md`. All of them are in the plan.

## Questions / blockers
1. **The docs' exercise count (criterion 8).** Recommendation: the builder changes "14 exercises" to "13 exercises" in `docs/requirements.md` and in the Convert with AI entry of `CLAUDE.md`. Safe default: yes (docs only).
2. **Reps that change from set to set become a range.** For example, "12, 10, 8" becomes `3x8-12`. The engine and the session count a range as on target only when **every** set reaches the top (12), so a pyramid plan would never count as a clean session. Nothing is unreadable; the original is kept in the note. Recommendation: accept for now; you can change the target in the day editor if progression matters for that exercise. Safe default: yes.
3. **"negatives" is listed as a level, but the example uses "(slow negatives)" as a note.** The name rule lists "negatives" as a level that goes in the load as `BW – <level>`, while the example has `Lat pulldown (slow negatives) | 3x10-12 | -`, a weighted exercise with the word as a note. An AI could write "Lat pulldown | 3x10 | BW – Negatives", which would turn a weighted exercise into a ladder. It's a possible misread, but you would see it on the review. Recommendation: accept now; if test G shows it, add "(on a bodyweight exercise)" after "Keep a level or progression" in a later tidy. Safe default: yes.
4. **Timed work with a weight becomes a hold.** For example, "farmer walk 3x30 sec 24 kg" becomes a skill-hold with "24 kg per hand" as a label. This is the parser's existing rule (a duration always means skill-hold) and is out of scope. When the name matches a weighted library exercise, the library's mode wins. Recommendation: accept. Safe default: yes.
5. **Weighted pull-ups could land on the Pull-up ladder.** "Write Pull-up, not pull ups" could lead an AI to write a weighted pull-up as `Pull-up | 4x5 | +10 kg`. On import that matches the Pull-up ladder and the added kg is lost (the 2026-12-29 decision, "library mode wins"). The example's `Weighted pull-up` line steers against this. Recommendation: accept; check in test G that weighted exercises keep "Weighted" in the name. Safe default: yes.
6. **The story's shorthand for AMRAP differs from the prompt.** Criterion 3 writes "`3x5 (max reps)`", but the prompt (correctly) puts "(max reps)" after the **name**. If the brackets were in the target, the line would be unreadable. No action is needed; it's noted only so nobody "fixes" the prompt to match the story. Safe default: yes.
7. **The distance example inside the rule sentence isn't on the dev page** (lead decision 3). I traced it by hand: it reads cleanly (weighted, 3 × 1, 24 kg per hand, note "40 metres"). Recommendation: leave it as is. Safe default: yes.
