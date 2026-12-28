# Backlog — Personal Gym Tracker

Everything that is **wanted but not built yet**. If it isn't in this file, check the other docs: they describe only what the code does today.

**Rules for this file**
- An item moves *out* of here only when it is built. The doc that describes the feature is updated in the same commit, and the item is deleted from this file.
- Nothing here gets built without the owner's explicit "yes" (see `CLAUDE.md`). "Needs a decision" items are blocked until the owner decides.
- Each item says what it is, why we want it, and anything already known about how it should work.
- Each "Needs a decision" item also gives a **recommendation and the reason**, so the owner can accept it or choose differently. Once decided, record the date and the choice on the item.
- Permanent "won't build" boundaries (sync, accounts, social, nutrition, …) are **not** listed here; they live in `requirements.md` → *Won't have*.

Status tags: **⚠ Needs a decision** (owner must choose first) · **Ready** (agreed, can be scheduled) · **Idea** (wanted, details not settled).

---

## ⚠ Needs a decision

### Exercise merge — still wanted?
- **What it is:** cleaning up **duplicates** in the library. Two entries for the same movement (e.g. "Body row" and "Bodyweight row") get joined into one, with all the history; the spare is removed. It was accepted scope (decisions log 2026-07-08) but **never built**. It is **not** a superset (see *Supersets* below).
- **Known requirements if built:** move every Set and every WorkoutItem reference from the source to the target, then delete the source. Show what will move and get confirmation first (hard rule: warn before deleting data). **Block** the merge when the two exercises have different modes (decided 2026-12-28), because past sets would be unreadable. This is the same reason the mode is locked once sets are logged.
- **Decide:** keep it in the backlog, or drop it.
- **Recommendation:** keep it, but at low priority. Duplicates are rare now (import matches names regardless of capitals and punctuation), so it can wait behind supersets and program switching.

---

## Ready

### Engine: going heavier or harder counts as on target (decided 2026-12-28)
- **Decision:** a session is on target when **every** set is **at or above** the planned weight or rung, and reaches the target reps or seconds. This is what `progression-engine.md` §1 already says, and what the session screen's "sets at target" count already does.
- **Today (code, to be fixed):** `progression.js` checks weight or rung on the **first set only**, and requires it to **equal** the planned level exactly. Only reps or seconds are checked on each set. So a session done heavier, or at a harder rung, drops out of the streak, and a lighter later set isn't caught.
- **Why:** lifting more than planned is progress and must not erase a streak. With this fix, the engine and the session screen agree.
- **When building:** add test scenarios to `progression-engine.md` §7 (heavier session counts; one lighter set = miss). Nudges for past sessions may change, and that is the correct result.

### Switch back to an older program
- Creating or importing a program makes it active and leaves the old one **inactive**, but there is **no screen to make an old program active again**. Its data is kept; it just can't be reached.
- Wanted: a list of the other programs on the Program tab, each with a "Make active" action (`setActiveProgram()` already exists in `db.js`).

### Restore from a backup file
- Settings → Check my library can download a full JSON backup (`{ app: 'gym-tracker', schema: 1, savedAt, data: { <table>: [...] } }`), but there is **no way to load it back**. Today the file is only a safety net.
- Known requirements: show what the file contains and what will be replaced, require an explicit typed confirmation (it overwrites everything on the device), and check `app` / `schema` before loading.

### Copy my plan as text
- Export the active program in the same text format the importer reads (`user-flows.md` Flow 6), copied to the clipboard. This makes import ↔ export a round trip.

### "Convert with AI" prompt helper
- A button that copies a ready-made prompt to the clipboard, so the owner can ask any AI chat to rewrite a messy plan into the import format. The app itself stays offline: no network calls and no API keys.

---

## Idea

### Supersets
- Two (or more) different exercises done back to back, with rest only after the group. Example: a 10 s hollow body hold, straight into 10 body rows, then rest.
- **Today:** the session screen works through one exercise at a time, and the importer can't read supersets.
- Not yet settled: how a superset is written in a program and in the import text; how the session screen moves between its exercises and when the rest timer starts; whether progression stays per exercise (likely, since each exercise keeps its own sets).
- Probably needs a new optional WorkoutItem field to group entries. Say so before building, because it touches the data model.

### Plan import: further cases
Left out when import was built (2026-12-27):
- updating an existing program in place (today, import always creates a new program)
- weekday scheduling (the weekday in a day line is dropped)
- guessing full rung ladders (an imported ladder gets one rung)
- supersets (see *Supersets* above)

### Program revision + version history
- Edit a program as a new version and keep the old one. The schema already has `Program.version` and `previousVersionId`. The Program tab shows a disabled "Revise program — Coming later" card.

### Level-up history on the exercise
- `user-flows.md` Flow 3 promised "current rung + level-up history … as a small ladder indicator". Exercise History currently shows the ladder only as text ("Tuck → Straddle → Full") and the current state per day.
- Note: level-ups are not stored anywhere. A history would have to be rebuilt from past sets or targets, or the data model would need a change. Say so before building.

### Analytics beyond the weekly streak
- Overload trends, weekly volume, estimated 1RM charts, etc. Deferred since the original plan.

### Remember the sound on/off choice
- The sound toggle resets to "on" on every visit. It could be saved on the device.

### A muscle for imported exercises
- Exercises created by Import from text are saved with **no muscle** (`muscles: []`). The import review could ask for one, or the library could flag exercises that have none.

---

## Housekeeping

### Finish moving inline styles to `style.css`
- Two `style="…"` attributes remain in `session.js` (the gradual migration agreed on 2026-12-21).
