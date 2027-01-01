# Story — convert-with-ai

Source: `docs/backlog.md` → Ready → "Convert with AI" prompt helper (copied exactly below).

## The backlog item
### "Convert with AI" prompt helper
- A button that copies a ready-made prompt to the clipboard, so the owner can ask any AI chat to rewrite a messy plan into the import format. The app itself stays offline: no network calls and no API keys.

## Acceptance criteria (draft approved by the owner at Gate 1, 2027-01-01, with the architect's wording fixes)
The backlog item has no numbered criteria; these are the lead's recommended draft, written from it.

1. The import paste screen (reached from Program → "Import a new program from text" and from onboarding → "Paste my own plan") has a **"Copy a prompt for an AI chat"** action (final wording from the ux-designer), with a short line explaining what to do: copy, paste into any AI chat with your plan, copy the answer, paste it back here.
2. Tapping it copies a ready-made prompt to the clipboard and shows a short confirmation with the next steps.
3. The prompt describes the import format completely and exactly as the parser reads it (Flow 6): day lines, `name | sets x target | load | rest`, ranges, per side, holds in seconds/minutes, kg, added kg, per hand, BW, `BW – <level>`, bands, rest forms, notes in brackets. It asks the AI to answer with **only** the plan text (no commentary, no tables, no markdown code fences) to write `-` for a weight that isn't given, always `BW` for bodyweight, and to leave rest out when not given. It also covers: pounds (converted to kg, 0.5 kg), rest ranges (longer time), AMRAP / max (`3x5 (max reps)`), warm-ups / cardio / stretching (left out), supersets, per-side holds, RPE / % and distances (in brackets), full singular exercise names, levels as `BW – <level>` not in the name, only the first week of a multi-week plan, and words like light/heavy as `-` with the word in brackets. It ends with a clear place for the user's plan.
4. **Works for real:** a messy sample plan run through the prompt by an AI chat gives text that "Read my plan" reads with no unreadable lines (weight or level questions on the review are fine) (checked by the owner with one AI chat of their choice).
5. If the browser refuses the clipboard, the prompt is shown in a box to copy by hand (the same pattern as "Copy my plan as text"). Nothing fails silently.
6. **No network, no keys, writes nothing:** the app makes no network call, stores no key, and changes no data. Works offline.
7. The prompt's format description and the parser stay in step: the prompt lives next to `FORMAT_EXAMPLE` in `plan-import.js` (or where the architect recommends), and the docs say they must be changed together; the Prompt example check on `plan-import-test.html` passes.
8. The docs describe the action (`requirements.md`, `user-flows.md` Flow 6, `design-spec.md` if the layout is described there) and the item is removed from `docs/backlog.md`.

## Out of scope
- Any call to an AI service from the app, API keys, or accounts.
- Opening a specific AI app or website from the button.
- Changing the importer's format or parser.

## Gate 1 answers (2027-01-01, all recommendations accepted)
1. Yes: "Read my plan" spots the pasted instructions and shows the "That's the AI instructions" notice, writing nothing (UX Q1, Step 3).
2. The button says "instructions", not "prompt": "Copy instructions for an AI chat".
3. The AI writes full, singular names (overrides "keep my names").
4. Pounds → kg, rounded to 0.5 kg. 5. Rest ranges → the longer time. 6. AMRAP / max → `3x5 (max reps)`. 7. Warm-up, cardio, stretching left out.
8. "Copy example" keeps its current behaviour. 9. English only. 10. An iPhone Safari reload while in the AI app is accepted.
Plan: share the clipboard helper in `ui.js` (4 app files, one feature, each step ≤ 3); the prompt lives next to `FORMAT_EXAMPLE` in `plan-import.js`; Prompt example dev check on `plan-import-test.html`.
UX: all required changes; optional 1 (first week only), 2 (light/heavy → `-` + word in brackets) and 4 (pointer bullet in Show the format) yes; 3 (name AI chats) and 5 (sub-line) no; 6 agreed (Copy example as is).
