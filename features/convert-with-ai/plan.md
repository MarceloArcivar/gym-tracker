# Plan — Convert with AI prompt helper

Data model change: no. Nothing is written. No Dexie bump, no migration, no data rewritten or lost. The button only puts a fixed piece of text on the clipboard.
App code files touched: 4 — `ui.js`, `programs.js`, `plan-import.js`, `plan-import-screen.js` (each step touches 3 or fewer; plus 2 dev-check files the app never loads: `plan-import-test.html` and a new `plan-prompt-test.js`). If Question 1 is answered "copy, don't share", the count drops to 2 (`plan-import.js`, `plan-import-screen.js`).
Other files touched: `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/architecture.md`, `docs/backlog.md`, `CLAUDE.md`. `sw.js` is unchanged: no file the app loads is new, so `CACHE_NAME` stays `gym-tracker-v14` (changed files show on the second reload, as usual).
Mid-build check: none. Nothing here touches the engine or stored data. The one real risk (does an AI chat follow the prompt? criterion 4) is a text-only fix and is tested at Gate 2.
Screen changes: yes. A new action with a one-line explanation on the import paste screen (Program tab and onboarding "Paste my own plan"), its confirmation notice and a copy-by-hand fallback sheet.

## What and why (plain language)
The import paste screen gets a button that copies a ready-made instruction ("prompt") for any AI chat. The owner pastes it into the AI chat of their choice, pastes their messy plan under it, copies the AI's answer and pastes that back into the app.
The app never talks to an AI: it only copies text. No internet, no account, no key, nothing stored. The AI chat the owner already uses does the work, on its own site or app.
The prompt spells out the import format exactly as the parser reads it, so it lives next to the parser in `plan-import.js`, and a dev check page proves its example lines read cleanly.
The "copy, or show a box to copy by hand" code already exists for Copy my plan as text; this plan moves it into `ui.js` so both buttons share one copy (Question 1).

## Files to change
- `ui.js` — (Step 1) a new shared helper that writes text to the clipboard straight from the tap and, on success, shows a notice; if the browser refuses or has no clipboard, opens the "copy it by hand" sheet. The wording for both comes from the caller. It is the existing `copyPlan` / `copyByHand` logic from `programs.js`, moved and given parameters.
- `programs.js` — (Step 1) "Copy my plan as text" uses the shared helper. Its two early notices ("Couldn't copy your plan", "Nothing to copy") stay in `programs.js`. Everything the owner sees stays word for word the same.
- `plan-import.js` — (Step 2) two new exports next to `FORMAT_EXAMPLE`: the prompt's example plan and the full prompt text (which contains the example). The header comment says the prompt, the parser and `planToText` must change together.
- `plan-import-screen.js` — (Step 3) the new action and its explanation line on the paste screen (`renderPaste`), wired to the shared helper with the prompt.
- `plan-import-test.html` + new `plan-prompt-test.js` (dev only, not in `SHELL_FILES`) — (Step 2) a "Prompt example" section that reads the prompt's example with `parsePlan` and shows PASS/FAIL per line, and shows the whole prompt in a box. Loaded with `<script type="module" src="plan-prompt-test.js">`, like `plan-export-test.js`; the page's existing inline script is left as is (2026-12-29 decision).

## The prompt (draft; every format rule checked against `plan-import.js`)

The ux-designer may reword the plain sentences. The format forms (everything that looks like `4x5`, `+10 kg`, `BW – Tuck`, `Day 1 – …`) must stay exactly as below, or be re-checked against the parser. The example block is its own constant so the dev page can test it.

```
Rewrite my training plan (at the end of this message) into the plain-text format my gym app imports. Reply with only the plan text: no introduction, no comments, no headings, no tables, no bullet points or numbering, no bold, no markdown and no code block. Don't ask me questions; where something is unclear, follow these rules and leave out what you can't tell.

LINES
- Each training day starts with its own line: Day 1 – <day name>, then Day 2 – <day name>, and so on. If a day has no name, write just Day 1.
- Then one line per exercise: Exercise name | sets x target | load | rest
- Every line is a day line or an exercise line. Any line without | starts a new day, so write nothing else (no program title, no section titles, no notes on their own line). Leave one empty line between days.
- Use | only between the parts of an exercise line, at most 4 parts.
- Leave out general warm-up, cardio and stretching.

EXERCISE NAME
- Keep my exercise names as I wrote them. One exercise per line. No labels like A1 or B2.
- Anything extra (tempo, RPE, percentage, pause, superset, each side, the original rep scheme) goes in one pair of brackets right after the name, like Back squat (RPE 8). Never use brackets anywhere else.

SETS x TARGET (always the number of sets, then x)
- Reps: 4x5. A rep range: 3x8-10.
- Per side: 3x8/leg (also /side, /arm, /hand).
- A timed hold or timed work: 3x40s or 1x5 min.
- Attempts: 1x10 attempts.
- Reps that change from set to set (like 12, 10, 8): one range, 3x8-12, with the original in brackets.
- A timed hold done on each side: 3x30s with (each side) after the name. Never write 30s/side.
- As many reps as possible, with no number given: 3x5 with (max reps) after the name.
- Supersets and circuits: one line per exercise, in order.

LOAD
- Weight in kg: 60 kg. Decimals with a dot: 62.5 kg.
- Weight in pounds: convert to kg, rounded to the nearest 0.5 kg.
- Added to bodyweight: +10 kg
- One dumbbell or kettlebell in each hand: 20 kg per hand
- Bodyweight: BW. Bodyweight at a level or progression: BW – Tuck
- Resistance band: Medium band (any words with "band").
- A weighted exercise with no weight given: write - (don't guess a weight; the app will ask me). Bodyweight exercises always get BW.

REST (last part, optional)
- 90s, 2 min or 1:30. For a range like 2-3 min, write the longer time.
- No rest given: end the line after the load.
- Write - only when the plan says no rest.

EXAMPLE
Day 1 – Pull
Weighted pull-up | 4x5 | +10 kg | 150s
Barbell row | 3x8-10 | 62.5 kg | 2 min
Lat pulldown (slow negatives) | 3x10-12 | - | 90s
Dumbbell curl | 3x12 | 12.5 kg per hand | 1:30
Pull-up | 3x8 | BW
Tuck front lever hold | 4x8s | BW – Tuck | 80s
Band-assisted muscle-up | 2x3 | Medium band | 150s

Day 2 – Legs
Back squat (RPE 8) | 5x5 | 100 kg | 3 min
Bulgarian split squat | 3x10/leg | 20 kg per hand | 90s
Pistol squat | 3x5/leg | BW – Assisted | 90s
Side plank (each side) | 3x30s | BW | 30s
Handstand practice | 1x5 min | BW | -
Kick-up to handstand | 1x10 attempts | BW

MY PLAN:
```

**Why each rule is there (checked in `plan-import.js`):**
- **Day lines:** `parsePlan` treats every non-empty line without `|` as a new day. `dayName()` drops one leading weekday or `Day N` plus the dash after it, so `Day 1 – Pull` reads as "Pull" and a bare `Day 1` reads as "Day 1". This is the same form `planToText` writes. A stray title line becomes an empty day that the review leaves out, which is harmless but messy, hence "write nothing else". A bold `**Day 1**` would not lose the `**`, hence "no bold, no markdown". A code-fence line would become an empty day.
- **Parts:** more than 4 `|` parts → unreadable ("More than 4 parts"). A missing name or an unreadable target → unreadable.
- **Sets first:** `parseScheme` needs `N x` on the first piece; `5` or `3 sets of 8` is unreadable. `×` and spaces around `x` are fine (`cleanLine`).
- **Targets:** `parseTarget` reads `5`, `8-10` (top ≥ bottom), `/side|leg|arm|hand` (also "per side", "each leg", plural s), optional `reps` / `attempts` (attempts becomes a note), and durations `40s`, `40 sec`, `5 min`, `1.5 min`, `1:30`. `30s/side` matches neither form → unreadable, so per side on a hold goes in a note. `AMRAP` / `max` is unreadable, hence the 3x5 rule (5 is also the review's own fallback when reps are missing; Question 5). A `+` in the target makes a two-exercise "combo" that the review asks about, so supersets get one line each.
- **Loads:** `BW` / `body weight` / `bodyweight` → ladder at "Bodyweight"; `BW – <level>` (also `:` or `·`) → that level; anything containing "band" → that band as the level; a number with optional `kg` and `+` → weighted, with any words after it kept as a lower-case label ("per hand"); a dot or a comma decimal both read, the prompt asks for a dot. `-` or nothing → weighted with the question "what weight? (no load was written)", so "-" means "ask me". **Leaving the load out of a bodyweight exercise would make it weighted**, hence "Bodyweight exercises always get BW". `lb` / `pound` words read as an unknown label (the review asks "what weight is …?"), so pounds are converted (Question 3). **Quirks the prompt steers around:** `70%` reads as 70 kg (label "%") and `8 RPE` as 8 kg, so percentages and RPE go in the name's brackets; a duration target always makes a skill-hold, whatever the load says.
- **Rest:** nothing → default rest; `-`, `none`, `no rest`, `0` → no rest timer; digits only → seconds; `90s`, `2 min`, `1:30` → seconds. `2-3 min` can't be read and the review asks "use the default?", hence "write the longer time" (Question 4).
- **Notes:** only the name part is searched for `(...)`; each pair becomes a note, several are joined. A bracket inside a bracket leaves a stray `)` in the name, hence "one pair of brackets". Brackets in the load would end up in the weight label.
- **The prompt itself is not import text.** Its rule lines contain `|`, so pasting the whole prompt into the app by mistake gives red lines; that is expected and not checked.

**What the example reads as** (the dev check's expected values):

| Line | Status | Reads as |
|---|---|---|
| Day 1 – Pull | day | "Pull" |
| Weighted pull-up \| 4x5 \| +10 kg \| 150s | ok | weighted, 4 × 5, 10 kg, label "added", rest 150 |
| Barbell row \| 3x8-10 \| 62.5 kg \| 2 min | ok | weighted, 3 × 8, top 10, 62.5 kg, rest 120 |
| Lat pulldown (slow negatives) \| 3x10-12 \| - \| 90s | question (weight) | weighted, 3 × 10, top 12, no weight, note "slow negatives", rest 90 |
| Dumbbell curl \| 3x12 \| 12.5 kg per hand \| 1:30 | ok | weighted, 3 × 12, 12.5 kg, label "per hand", rest 90 |
| Pull-up \| 3x8 \| BW | ok | ladder, level "Bodyweight", 3 × 8, default rest (null) |
| Tuck front lever hold \| 4x8s \| BW – Tuck \| 80s | ok | skill-hold, level "Tuck", 4 × 8 s, rest 80 |
| Band-assisted muscle-up \| 2x3 \| Medium band \| 150s | ok | ladder, level "Medium band", 2 × 3, rest 150 |
| Day 2 – Legs | day | "Legs" |
| Back squat (RPE 8) \| 5x5 \| 100 kg \| 3 min | ok | weighted, 5 × 5, 100 kg, note "RPE 8", rest 180 |
| Bulgarian split squat \| 3x10/leg \| 20 kg per hand \| 90s | ok | weighted, 3 × 10 per leg, 20 kg, label "per hand", rest 90 |
| Pistol squat \| 3x5/leg \| BW – Assisted \| 90s | ok | ladder, level "Assisted", 3 × 5 per leg, rest 90 |
| Side plank (each side) \| 3x30s \| BW \| 30s | ok | skill-hold, level "Bodyweight", 3 × 30 s, note "each side", rest 30 |
| Handstand practice \| 1x5 min \| BW \| - | ok | skill-hold, level "Bodyweight", 1 × 300 s, rest 0 (no timer) |
| Kick-up to handstand \| 1x10 attempts \| BW | ok | ladder, level "Bodyweight", 1 × 10, note "attempts", default rest |

Every form the rules name appears in the example except `/side`, `/arm`, `/hand` and the rest `-` meaning "no rest" on a weighted line. The dev check adds one extra line for each of those four (e.g. `Wall shift | 3x8/side | BW`, `Plate pinch | 3x20s | 10 kg per hand | -`), so every form the prompt teaches is read at least once.

## Steps

### Step 1 — Shared "copy or show it" helper
- Files: `ui.js`, `programs.js`.
- What to do:
  - In `ui.js`, add one exported helper that takes the text plus the wording for the success notice and for the by-hand sheet (title, message, box label, note). It is the body of `copyPlan` from `let writing;` onwards plus `copyByHand`, moved as is: `navigator.clipboard.writeText` is called **straight from the tap, with no `await` before it** (keep the comment that iPhone Safari refuses otherwise); a synchronous throw (no clipboard at all) or a rejected write opens the by-hand sheet and logs the error to the console; success shows `noticeSheet`. The sheet keeps everything `copyByHand` does today: `.sheet-msg`, a `.field` with a label and a read-only `.pi-text` textarea (10 rows), `.sheet-note`, a primary Done, the `touchstart` stop so scrolling inside the box doesn't drag the sheet closed, and the select-all after the sheet opens. Give the box and Done button ids that no screen already uses.
  - In `programs.js`, `copyPlan` keeps its "Couldn't copy your plan" and "Nothing to copy" checks and then calls the helper with today's exact "Plan copied" and "Copy it by hand" wording (title, message, "Your plan" label, note). Remove `copyByHand` from `programs.js`; tidy the `ui.js` import list (keep `openSheet` only if something else in the file still uses it).
  - No wording changes in this step.
- How the owner tests it:
  1. On http://localhost:8000 (reload twice), Program tab → **Copy my plan as text** → the "Plan copied" notice with the same text as before → OK. Paste into Notes: the plan text is there.
  2. On a program whose days are all empty, tap it → "Nothing to copy", as before.
  3. Fallback: on the computer, open the app at its network address instead (e.g. `http://192.168.x.x:8000`, the address `python3 -m http.server` is reachable on; the browser then has no clipboard). This address has its own empty data, so first load a sample program there. Program tab → Copy my plan as text → the "Copy it by hand" sheet, same words as before, the whole plan in the box and selected. Scroll inside the box: the sheet stays. Done closes it.

### Step 2 — The prompt text and its dev check
- Files: `plan-import.js`, `plan-import-test.html`, new `plan-prompt-test.js` (the last two are dev only).
- What to do:
  - In `plan-import.js`, just after `FORMAT_EXAMPLE`, add the prompt's example plan as its own export and the full prompt as a second export built around it, exactly as drafted under *The prompt* above (with the ux-designer's sentence wording, if changed). Keep `FORMAT_EXAMPLE` unchanged. Extend the file's header comment: the prompt describes this parser's format, so a change to `parsePlan`, `planToText` or the prompt must be checked against the other two (dev page). The prompt contains no backticks.
  - New `plan-prompt-test.js`: imports `parsePlan` and the two new exports only (no `db.js`, no Dexie). It reads the example with `parsePlan` and compares each line with the table *What the example reads as* (status, mode, sets, reps / seconds, top of range, per side, weight, label, level, note, rest, and the two day names), then the four extra lines for `/side`, `/arm`, `/hand` and rest `-` on a weighted line. It also checks that the full prompt contains the example word for word and ends with the "MY PLAN:" line. It shows one summary line ("N / N as expected"), a table with PASS/FAIL per line, and the whole prompt in a read-only box.
  - `plan-import-test.html`: a "Prompt example" heading, an output `div` and `<script type="module" src="plan-prompt-test.js"></script>` at the end, after the round trip.
- How the owner tests it:
  1. Open http://localhost:8000/plan-import-test.html and reload it **twice** (the offline cache serves the old `plan-import.js` on the first reload).
  2. Scroll to "Prompt example": the summary says every line is as expected (15 example lines and 4 extra lines, plus the two prompt checks), every row says PASS, and the whole prompt is shown below. The parser check and the round trip above it still look as before.
  3. Nothing in the app itself has changed yet.

### Step 3 — The button on the paste screen
- Files: `plan-import-screen.js`.
- What to do:
  - In `renderPaste`, add the action and a one-line explanation (copy this, paste it into any AI chat with your plan, copy the answer, paste it here). Recommended place: between the Paste / Clear row (the `btn-row` holding `pi-paste` and `pi-clear`) and the "Show the format" `<details>`, using existing classes only (e.g. a soft or text button plus `.note`), so `style.css` doesn't change (Question 7; the ux-designer decides the look and words).
  - Wire it to the Step 1 helper with the prompt from `plan-import.js`, **called straight from the click handler, no `await` first**. Success notice: says the prompt is copied and gives the next steps, and that the app itself sends nothing anywhere. By-hand sheet: says the browser didn't allow the copy and how to select it, the box holds the whole prompt, a note that nothing was changed, Done. Wording from the ux-designer.
  - The tap doesn't change `pastedText`, the text box, or the Read my plan button. Nothing is written. No network call.
  - The onboarding entry needs no change: onboarding renders the same `renderPlanImportScreen`.
- How the owner tests it:
  1. localhost, reload twice. Program tab → **Import a new program from text** → the new action and its line are on the paste screen. Tap it → the confirmation notice with the next steps. Paste into Notes: the whole prompt is there, ending with "MY PLAN:".
  2. Type something in the plan box first, then tap the action: the text you typed is still there after the notice.
  3. Onboarding path: on a local copy with no programs (see *Test data needed*) → welcome → **Paste my own plan** → the same action works.
  4. Fallback: on the network address (Step 1, test 3) → Import → the action → the by-hand sheet with the whole prompt in the box; Done closes it.
  5. Offline: load the page once, then turn the computer's Wi-Fi off (or DevTools → Network → Offline) and reload: the action still copies. In DevTools → Network, tapping it makes no request.
  6. Real check (criterion 4): paste the prompt into any AI chat, add the messy sample from *Test data needed* below, send. Copy the answer, paste it into the app's plan box, **Read my plan**: no red (unreadable) lines. Weight questions for exercises that had no weight, and level questions, are expected and fine.

### Final step — Docs and backlog
- `docs/requirements.md`, *Import a plan from text*: a paragraph on the AI prompt action (where it is, what it copies, confirmation, by-hand fallback, writes nothing, no network, no key; the app doesn't talk to any AI); the prompt lives in `plan-import.js` next to `FORMAT_EXAMPLE` and must be changed with the parser; the prompt's rules in short (Day N lines, `-` for an unknown weight, pounds converted, rest range → longer, AMRAP → 3x5 with a note, warm-ups left out). The *Copy my plan as text* paragraph stays as is (behaviour unchanged).
- `docs/user-flows.md` Flow 6: the paste screen line gains the action, its notice and the by-hand sheet, with the final wording; the opening sentence "Rule-based and offline — no AI, no network." gets a clause that the app still calls no AI itself, and the prompt is only copied for the owner's own AI chat. Flow 9's Copy my plan as text stays word for word (only the code moved).
- `docs/design-spec.md`, *Import from text (Flow 6)* → *Paste your plan*: the action, its place and classes, the notice and the by-hand sheet (same layout as "Copy it by hand" on the Program tab). The *Program* paragraph needs no change beyond, at most, noting the sheet is now shared.
- `docs/architecture.md`: `ui.js` line lists the shared copy helper (Copy my plan as text and the AI prompt); `plan-import.js` line mentions the AI prompt and its example (keep in step with the parser); dev section lists `plan-prompt-test.js` (the prompt-example check on `plan-import-test.html`).
- `docs/backlog.md`: remove *"Convert with AI" prompt helper* from Ready (the section then says none, in the file's usual way).
- `CLAUDE.md`: a 2027-01-01 decision entry (what was built, the Gate 1 answers, "no schema change, writes nothing, no network, no `sw.js` change, `CACHE_NAME` stays gym-tracker-v14", the keep-in-step rule), and update the *Current focus* paragraph; the 2026-12-27 entry's "Next (not built)" stays as history.

## Test data needed
- **localhost, a program with exercises** (Steps 1 and 3): Welcome → Start with a sample → any sample (or keep one from earlier tests).
- **localhost, a program with no exercises** (for "Nothing to copy"): Program tab → Import a new program from text is not suitable (it needs exercises), so create one: make a program with one day and no exercises via the create-program form (the "No program yet" screen's **Create a program**, or any way the app offers), test, then switch back with Other programs → **Make active**.
- **localhost with 0 programs** (onboarding path): a private browser window on localhost starts empty; or Settings → Erase all my data on the local copy only (type ERASE).
- **Network address** (`http://<computer's address>:8000`, for the fallback tests): its own data is empty; load any sample program there.
- **Messy sample for the AI check** (paste under the prompt in the AI chat):
```
PUSH DAY (Mon)
- Bench press 4 sets of 6-8 @ 80kg, rest 2-3 mins
- Incline DB press 3x10 w/ 30lb dumbbells
- Dips: 3 x max
- Lateral raises 3x15 light
- Plank 3 x 45 sec, 1 min rest

Wednesday - pull
A1 pull ups 4x8 bodyweight
A2 barbell rows 4x8 60 kg
face pulls 3x15 on the cable
side plank 30s each side x3
tuck front lever holds 5x10 sec

Friday legs
warm up: 5 min bike
squat 5x5 100kg 3min rest
RDL 3x8-10 (slow down, 3 sec)
bulgarian split squats 3x10 each leg holding 20 kg dumbbells
pistol squat progression: assisted, 3x5 per leg
```
  Good result: 3 days (Push, Pull, Legs or similar), 15 exercise lines, no warm-up line, no red lines; incline press in kg (30 lb ≈ 13.5 kg per hand), dips as 3x5 with a max-reps note, rest 3 min on bench, side plank as 3x30s with an each-side note, lateral raises and face pulls asking for a weight.

## Docs the next agents should read
- `docs/user-flows.md` Flow 6 and Flow 9
- `docs/requirements.md`, *Import a plan from text* and *Copy my plan as text*
- `docs/design-spec.md`, *Import from text (Flow 6)* and the *Program* paragraph (the "Copy it by hand" sheet layout)
- `docs/architecture.md` (file list, rules)
- Code: `plan-import.js`, `plan-import-screen.js` (`renderPaste`), `programs.js` (`copyPlan`, `copyByHand`), `ui.js` (`openSheet`, `noticeSheet`), `plan-import-test.html`, `plan-export-test.js` (as the model for the new dev file)

## Risks
- **AI chats vary.** Some add a sentence before the plan, a code block, bold day names or bullets despite the prompt. Effects: a stray sentence or code-fence line becomes an empty day the review leaves out (harmless); bold or bulleted lines keep the `**` or `- ` in the day or exercise name (the library match still works for exercises, because matching ignores punctuation, but a new exercise would be saved with the stray characters). The owner can fix names on the review. Only real use shows how often this happens; the prompt is a text constant and cheap to tighten.
- **Parser quirks** (`70%` read as 70 kg, `8 RPE` as 8 kg, a timed carry becoming a hold) are avoided only if the AI follows the "brackets after the name" rule. The parser is not changed (out of scope).
- **The clipboard write must stay directly in the tap.** An `await` before it (in the helper or the caller) silently breaks iPhone Safari and drops everyone into the by-hand sheet. The Step 1 comment guards this.
- **Step 1 touches a built feature** (Copy my plan as text). Its wording must stay word for word; QA should compare the old and new strings.
- **Prompt and parser drift:** a later parser change could make the prompt wrong. The header comment, the docs note and the dev check reduce it; nothing enforces it.
- **Cache:** `plan-import.js` and the screens come from the offline cache first, so both the app and the dev page show changes on the second reload.
- If the ux-designer asks for new styling, `style.css` becomes a 5th app file (Step 3 would then touch 2 files, still fine).

## Questions / blockers
1. **Share the clipboard code or copy it?** Moving `copyPlan`'s write-and-fallback into a `ui.js` helper makes 4 app files (over the 3-file guideline, but each step ≤ 3); copying it into `plan-import-screen.js` keeps it at 2 but leaves two near-identical copies, which CLAUDE.md asks us to avoid ("don't invent parallels"). — Recommendation: share it in `ui.js` (Step 1), because it keeps one copy of the iPhone-sensitive clipboard code and the fallback sheet, and Step 1 can be tested on its own with the existing button. — Safe default: yes (internal only; nothing the owner sees changes in Step 1).
2. **Where the prompt lives.** — Recommendation: two exports in `plan-import.js` next to `FORMAT_EXAMPLE` (the example as its own constant, the prompt around it), with its own `Day N –` example instead of reusing `FORMAT_EXAMPLE` (which uses weekday headings), because the reader, the writer and the prompt of one format then sit in one file and the example matches what Copy my plan as text writes. — Safe default: yes.
3. **Pounds.** The app only knows kg; a pound weight left as is makes the review ask for every such weight. — Recommendation: the prompt tells the AI to convert to kg rounded to the nearest 0.5 kg, because it's arithmetic, not guessing, and saves a question per exercise; the owner sees every weight on the review. — Safe default: yes (the rule is one line of the prompt; a wrong weight is fixed in the day editor).
4. **Rest ranges like "2-3 min".** The parser can't read them (it asks "use the default?"). — Recommendation: the AI writes the longer time, because more rest never hurts a set and the rest bar can be skipped. — Safe default: yes.
5. **AMRAP / "max" with no number.** The parser can't read it (red line). — Recommendation: the AI writes `3x5` (the sets given, 5 reps, the same fallback the review uses when reps are missing) with "(max reps)" after the name, so the line reads cleanly and the note keeps the intent; the owner can change the reps in the day editor. Alternative: let it stay red and edit it on the review, which is exact but fails criterion 4's "no unreadable lines". — Safe default: yes.
6. **Warm-up, cardio and stretching.** "5 min bike" would be read as a hold. — Recommendation: the prompt tells the AI to leave them out, because the app tracks sets, not warm-ups; they can be added in the day editor if wanted. — Safe default: yes.
7. **Placement and style.** — Recommendation: between the Paste / Clear row and "Show the format", reusing existing classes (no `style.css` change), because someone with a messy plan should see it before trying to paste; the ux-designer decides button kind and words. — Safe default: yes.
8. **Dev check.** — Recommendation: the "Prompt example" section on `plan-import-test.html` from a new `plan-prompt-test.js` (Step 2), because it is cheap, runs on in-memory text only and proves every form the prompt teaches reads as claimed. — Safe default: yes.
9. **Draft criteria wording.** — Recommendation: (a) criterion 3's "leave a load or rest out rather than guess" becomes "write `-` for a weight that isn't given (the app then asks for it), always `BW` for bodyweight, and leave the rest out when it isn't given", because a bodyweight exercise with its load left out would be imported as weighted; (b) criterion 4 adds "weight or level questions on the review are fine; only unreadable lines fail"; (c) criterion 3 also lists the extra rules (pounds, rest ranges, AMRAP, warm-ups, supersets, per-side holds, brackets for RPE / %); (d) criterion 7 adds "and the dev page's Prompt example check passes". — Safe default: yes.
10. **"Copy example" in Show the format** uses its own older pattern (notice only, no by-hand box). — Recommendation: leave it as is, because the example is on screen and can be long-pressed; switching it to the shared helper is a later tidy. — Safe default: yes.
11. **Language.** — Recommendation: the prompt is in English only, because the format words (BW, kg, min, attempts) are English and AI chats handle a plan in another language fine under an English prompt. — Safe default: yes.

No code/doc disagreement found for this feature. One note for the docs step: Flow 6's "no AI" sentence stays true (the app calls no AI) but should say so explicitly once the button exists, so it doesn't read as a contradiction.
