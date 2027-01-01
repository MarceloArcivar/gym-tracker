# UX review — Convert with AI prompt helper

Read: `CLAUDE.md`, `story.md`, `plan.md`, `docs/design-spec.md` (Import from text, Program, components), `docs/user-flows.md` Flow 5 and Flow 6, `plan-import-screen.js` (`renderPaste`), `programs.js` (`copyPlan`, `copyByHand`), `ui.js` (`openSheet`, `noticeSheet`), `style.css` (`.btn`, `.btn-soft`, `.btn-row`, `.note`, `.card`, `.pi-format`), `plan-import.js` (`normalizeName`, `cleanLine`, `dayName`, `parseTarget`, `durationSeconds`, `parseLoad`, `parseRest`), `starter-exercises.js` (names). `mockups.html` has no import or paste screen, so the design spec and the code are the reference.

## Required changes (the builder must do these)

1. **Button look and placement, with no `style.css` change.** Put a full-width **soft** button (`btn btn-soft`, min height 52 px, above the 44 px minimum) with a `.note` under it, directly after the Paste / Clear `btn-row` and before the "Show the format" `<details>`. Wrap the button in its own `<div class="btn-row">` so it gets the usual 10 px gap below Paste / Clear. A bare `.btn` after a `div` gets no top margin, and a `.card` has none either, so it would sit flush against Paste / Clear. Then comes the `.note`, then the details card, which keeps its 12 px `pi-format` margin. No icon. Don't use a `btn-text`: a friend who has never done this wouldn't notice a quiet text link, and the button needs the same weight as the Program tab's **Copy my plan as text** (also a full-width soft button with a `.note` under it). It must not be primary (**Read my plan** is the primary). Use an id not used anywhere else, e.g. `pi-ai`. — Plan step: 3 — Why: the design spec's button kinds and 44 px tap targets, consistency with Copy my plan as text, and the plan's "existing classes only" rule (Question 7).

2. **Use the wording below word for word**: button, note, success notice, copy-by-hand sheet. The Step 3 draft asked the notice to say "the app itself sends nothing anywhere". It does, in plain words. The notice also warns people **not** to paste the instructions into the app's own box, because the Paste button sits right above the new button and tapping it next is the obvious mistake. — Plan step: 3 — Why: the architect leaves wording to the UX designer, and the notice sheet rule says to name what did and didn't happen.

3. **Step 1 keeps Copy my plan as text word for word.** When `programs.js` calls the shared helper it must pass exactly today's strings: notice title `Plan copied` and its message (with `plural(...)` for days and exercises, unchanged), sheet title `Copy it by hand`, message `Your browser didn't let the app copy. Your whole plan is in the box below: tap and hold inside it, choose Select All, then Copy.`, box label `Your plan`, note `Nothing was changed. The program name and weekly goal aren't in the text.`, and button `Done`. `Couldn't copy your plan` and `Nothing to copy` stay in `programs.js` unchanged. The shared sheet must keep the layout in the design spec's Program paragraph: `.sheet-msg`, `.field` with `.fl` label, read-only `.pi-text` 10 rows, `.sheet-note`, primary **Done**, no new motion. — Plan step: 1 — Why: behaviour of a built feature must not change. QA should diff these strings.

4. **Prompt: keep levels out of the exercise name.** The draft example teaches `Tuck front lever hold | 4x8s | BW – Tuck` and `Band-assisted muscle-up | 2x3 | Medium band`. An AI copies the example's style, so "tuck front lever holds" would become a new exercise "Tuck front lever hold", and the library's **Front Lever** ladder, with **Tuck** as a level, would not match. Each level would then be a separate exercise, and the level-up (the point of the app) could never move it to "Advanced tuck". Change the two example lines to `Front lever | 4x8s | BW – Tuck | 80s` and `Muscle-up | 2x3 | Medium band | 150s`, and add the name rule in the Wording below. Only the names change: every status, mode, set, target, level and rest value in the plan's "What the example reads as" table stays the same, so the dev check's expected values don't change (only the two line texts in its table). — Plan step: 2 — Why: real usability problem. Calisthenics progression works on one exercise moving through levels (CLAUDE.md: ladders, level-up).

5. **Prompt: write names out in full and in the singular.** Matching is case- and punctuation-insensitive only (`normalizeName`), so "Incline DB press" ≠ **Incline Dumbbell Press**, "pull ups" ≠ **Pull-up**, "RDL" ≠ **Romanian Deadlift**, "face pulls" ≠ **Face Pull**. On a friend's phone, which starts with the 76 common exercises, "keep my names as I wrote them" makes duplicates of the starter exercises, and the duplicates have the wrong mode (a new "pull ups" with `BW` becomes its own ladder, not the starter **Pull-up** ladder). The app's own naming already writes words out in full (the sample tidy renamed "Incline DB Press" and "DB Lateral Raise" to full names). Replace the draft's "Keep my exercise names as I wrote them" with the rule in the Wording below. — Plan step: 2 — Why: real usability problem (duplicate exercises split history and progression).

6. **Prompt: "each side" goes in the target for reps, not in brackets.** The draft's bracket list includes "each side" with no condition. An AI can then write `Bulgarian split squat (each side) | 3x10`, and the per-side flag is lost (only `3x10/leg` sets `perSide`). Keep "(each side)" only for timed holds, as the SETS rule already says. — Plan step: 2 — Why: the parser depends on `/side|leg|arm|hand` in the target (`parseTarget`).

7. **Prompt: distances must never be written with `m`.** `durationSeconds` reads `40m` as **40 minutes**, so a "3x40m farmer carry" would be imported silently as a 40-minute hold, with no red line and no question. Add the distance rule in the Wording below, which uses the ordinary reps form `3x1`. — Plan step: 2 — Why: silent wrong import, the worst kind of failure. It is flagged, not loosened: the parser stays as is.

8. **Prompt: plain band sentence.** `(any words with "band")` is a note for a developer and will confuse an AI. Replace it with the band line in the Wording below. The parser rule (any load containing "band" becomes that level) is unchanged. — Plan step: 2 — Why: clarity. The form itself stays the same.

## Optional suggestions (the builder ignores these unless the owner says yes)

1. **Only week 1 of a multi-week plan.** Many plans found online run 4–12 weeks with changing numbers, and an AI may write Day 1…Day 24. Add this line to LINES, after "Leave out general warm-up, cardio and stretching.": `If the plan changes from week to week, write only the first week.` — Why: keeps the review screen short. The program can be updated later in the day editor.
2. **Words instead of a weight.** Add to LOAD, after the "no weight given" line: `Words instead of a weight (light, heavy, moderate): write - and put the word in brackets after the name.` — Why: today "light" in the load becomes the review question "what weight is light?", which works but reads oddly. With the rule it becomes "what weight? (no load was written)" plus a "light" note.
3. **Name a few AI chats in the note**, e.g. "…into any AI chat (like ChatGPT, Gemini or Claude)…". — Why: makes the idea concrete for a friend who has never used one. Against it: brand names go stale, and the design spec asks for neutral microcopy. My lean is to leave them out.
4. **A pointer in "Show the format".** Add a last bullet: `Plan written another way? Use <b>Copy instructions for an AI chat</b> above.` — Why: someone who opens the format first (because the sub-line says "written in the format below") finds the easier route.
5. **Sub-line.** Change the paste screen's `h-sub` to: `Paste a plan written in the format below, or let an AI chat rewrite yours first. You'll check every line before anything is saved.` — Why: the current first sentence suggests you must already know the format. If taken, `design-spec.md`/`user-flows.md` quote it in the docs step.
6. **"Copy example"** could use the shared helper later (the plan's Question 10). Agree with leaving it for now.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. The paste screen only, far from logging. One tap copies.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok, with Required 1. Soft full-width button + `.note`, forest only, `noticeSheet` for success, the shared "Copy it by hand" sheet for refusal, no new classes.
- Empty, error and offline states covered: ok. The clipboard refusal and no-clipboard cases go to the by-hand sheet (Step 1 helper). Offline: the copy works with no network. Nothing can be empty (fixed text). One gap: pasting the instructions themselves into the box gives a believable draft of the example plan (see Question 1).
- Reduced-motion respected for any animation: ok. No new motion, only the usual sheet slide.
- Wording is plain and matches existing labels: ok, with the Wording below. "Instructions" instead of "prompt" (see Question 2). The by-hand sheet reuses the Copy my plan as text title and pattern.

## Wording

**Paste screen (`renderPaste`), button** (id e.g. `pi-ai`):
`Copy instructions for an AI chat`

**`.note` directly under it:**
`Plan written another way? Paste these instructions and your plan into any AI chat, then copy its answer into the box above.`

**Success notice** (`noticeSheet`):
- Title: `Instructions copied`
- Message: `Now open any AI chat, paste them in, and add your plan on the line after MY PLAN:. Send it, copy the chat's whole answer (most chats have a copy button under it), then come back here and tap Paste. Don't paste the instructions into this box: they're for the AI chat. The app only copied text and sends nothing anywhere.`
- Button: `OK` (the notice sheet's own)

**Copy-by-hand sheet** (shared helper from Step 1):
- Title: `Copy it by hand`
- Message (`.sheet-msg`): `Your browser didn't let the app copy. The instructions are in the box below: tap and hold inside it, choose Select All, then Copy.`
- Box label (`.fl`): `Instructions for the AI chat`
- Note (`.sheet-note`): `Nothing was changed. Paste them into any AI chat, add your plan after MY PLAN:, then copy its answer back into the box on this screen.`
- Button: `Done`

**Copy my plan as text:** unchanged, word for word (Required 3).

**The prompt** (Step 2; replaces the draft in plan.md; only the marked parts differ, every format form is as the architect checked it). Plain ASCII except the en dash `–` already in the draft; no backticks.

```
Rewrite my training plan (at the end of this message) into the plain-text format my gym app imports. Reply with only the plan text: no introduction, no comments, no headings, no tables, no bullet points or numbering, no bold, no markdown and no code block. Don't ask me questions; where something is unclear, follow these rules and leave out what you can't tell.

LINES
- Each training day starts with its own line: Day 1 – <day name>, then Day 2 – <day name>, and so on. If a day has no name, write just Day 1.
- Then one line per exercise: Exercise name | sets x target | load | rest
- Every line is a day line or an exercise line. Any line without | starts a new day, so write nothing else (no program title, no section titles, no notes on their own line). Leave one empty line between days.
- Use | only between the parts of an exercise line, at most 4 parts.
- Leave out general warm-up, cardio and stretching.

EXERCISE NAME
- One exercise per line, with its usual full name in the singular: write abbreviations out (DB = Dumbbell, BB = Barbell, RDL = Romanian deadlift, OHP = Overhead press) and write Pull-up, not pull ups. Otherwise keep my names. No labels like A1 or B2.
- Keep a level or progression (tuck, straddle, assisted, negatives, band) out of the name: it goes in the load as BW – <level>, like Front lever | 4x8s | BW – Tuck.
- Anything extra (tempo, RPE, percentage, pause, superset, the original rep scheme) goes in one pair of brackets right after the name, like Back squat (RPE 8). Separate several with commas inside the same brackets. Never use brackets anywhere else.

SETS x TARGET (always the number of sets, then x)
- Reps: 4x5. A rep range: 3x8-10.
- Reps on each side: 3x8/leg (also /side, /arm, /hand). Never write each side in brackets for reps.
- A timed hold or timed work: 3x40s or 1x5 min. Always write minutes as min, never m.
- Attempts: 1x10 attempts.
- Reps that change from set to set (like 12, 10, 8): one range, 3x8-12, with the original in brackets.
- A timed hold done on each side: 3x30s with (each side) after the name. Never write 30s/side.
- As many reps as possible, with no number given: 3x5 with (max reps) after the name.
- A distance (like a 40 m carry): 3x1 with the distance in brackets after the name, like Farmer carry (40 metres) | 3x1 | 24 kg per hand. Never put a distance in the target.
- Supersets and circuits: one line per exercise, in order.

LOAD
- Weight in kg: 60 kg. Decimals with a dot: 62.5 kg.
- Weight in pounds: convert to kg, rounded to the nearest 0.5 kg.
- Added to bodyweight: +10 kg
- One dumbbell or kettlebell in each hand: 20 kg per hand
- Bodyweight: BW. Bodyweight at a level or progression: BW – Tuck
- An assistance band: name the band with the word band in it, like Medium band or Red band.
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
Front lever | 4x8s | BW – Tuck | 80s
Muscle-up | 2x3 | Medium band | 150s

Day 2 – Legs
Back squat (RPE 8) | 5x5 | 100 kg | 3 min
Bulgarian split squat | 3x10/leg | 20 kg per hand | 90s
Pistol squat | 3x5/leg | BW – Assisted | 90s
Side plank (each side) | 3x30s | BW | 30s
Handstand practice | 1x5 min | BW | -
Kick-up to handstand | 1x10 attempts | BW

MY PLAN:
```

Notes for the builder on the prompt:
- The distance example line is inside a rule sentence, not in EXAMPLE, so the dev check's 15 + 4 lines are unchanged. It uses "metres" in the brackets on purpose: brackets are stripped into a note, and the word avoids any `m` look-alike if an AI copies it elsewhere.
- In the dev check (`plan-prompt-test.js`), the two renamed example lines keep exactly the expected values from the plan's table (Front lever: skill-hold, level "Tuck", 4 × 8 s, rest 80; Muscle-up: ladder, level "Medium band", 2 × 3, rest 150).
- Length is about 3,300 characters. Fine for any AI chat; don't trim rules to shorten it.
- Review of the rest of the draft: the day-line, parts, sets-first, rest and pounds rules are clear for an AI and match the parser as the plan explains. "Don't ask me questions" plus "Reply with only the plan text" is the right pair against chatty replies. "MY PLAN:" as the last line is a clear place to paste. The tone is direct, which is right for an AI instruction. It isn't shown to the person except in the by-hand box.

## Questions / blockers

1. **Someone pastes the instructions themselves into the app's box.** Paste sits right above the new button, so "Copy instructions" then "Paste" is a likely first try. The result is not an obvious error: the example lines read cleanly, so the review shows a believable "Pull / Legs" program with a few red rule lines, and a friend could save the example as their plan. The notice wording warns against it, but only after the fact and only if read. — Recommendation: in `readPlan` (`plan-import-screen.js`, already Step 3's file), before parsing, if the pasted text contains the prompt's first sentence `Rewrite my training plan (at the end of this message)`, show a notice and stop: title `That's the AI instructions`, message `The box has the instructions for the AI chat, not a plan. Paste them into an AI chat with your plan, then paste the chat's answer here. Nothing was changed.` The box keeps its text. It's a few lines, writes nothing, and can't misfire on a real plan. Because it adds behaviour the plan doesn't list, it needs the owner's yes. — Safe default: yes (same file, same step, writes nothing, removable in one edit).

2. **"Instructions" or "prompt" in the button.** The story drafted "Copy a prompt for an AI chat". — Recommendation: `Copy instructions for an AI chat`. A friend who has never done this knows what "instructions" means. "Prompt" is AI jargon, and the note already explains what to do with them. It fits one line at 360 px. — Safe default: yes (text only).

3. **Name rule changes the AI's output (Required 5).** It deliberately overrides the draft's "keep my names as I wrote them" so names match the library (full words, singular). If the owner's own library uses abbreviations (e.g. a "DB row" he made himself), those would no longer match. — Recommendation: keep the rule. The app's own names, the starter list and the samples all use full words, and the review screen shows "Matches your library" / "New" on every row, so a mismatch is visible and can be renamed before Save. — Safe default: yes (one prompt sentence).

4. **Phone browser reload while in the AI app.** On an iPhone in Safari (not the Home Screen app), switching to an AI app for a while can make Safari reload the page when you come back. On the onboarding path that lands on the Add to Home Screen step or the welcome screen, not the paste screen (Continue in the browser is remembered per visit only). Nothing is lost, because the AI's answer is on the clipboard, but the person has to tap Paste my own plan again. — Recommendation: accept it and don't add wording for it. It is the existing onboarding behaviour (2026-12-31 decision), the way back is one tap, and explaining it in the notice would make the notice longer for everyone. — Safe default: yes.
