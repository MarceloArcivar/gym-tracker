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

None open right now.

---

## Bugs

None open right now.

---

## Owner stories (added 2026-12-28)

All four owner stories (Story 1 Progress dashboard, Story 2 calisthenics counts as progress, Story 3 workout history, Story 4 muscle groups for imported exercises) are built (2026-12-28). None is left.

None open right now.

---

## Ready

### Copy my plan as text
- Export the active program in the same text format the importer reads (`user-flows.md` Flow 6), copied to the clipboard. This makes import ↔ export a round trip.

### "Convert with AI" prompt helper
- A button that copies a ready-made prompt to the clipboard, so the owner can ask any AI chat to rewrite a messy plan into the import format. The app itself stays offline: no network calls and no API keys.

---

## Idea

### Restore from the welcome screen (high value — added 2026-12-29)
- With 0 programs the app shows the welcome screen, which has no gear, so Settings (and Restore from a backup) can't be reached. Yet a new or erased phone is the likeliest time to restore. Left out of restore-backup (Gate 1 answer 9, 2026-12-29) because it touches `onboarding.js`, the router and the welcome screen's design.
- **Today's workaround** (creates nothing): welcome → **Build my own** → tap the **Today** tab → gear → Settings → **Restore from a backup**.
- **Friend-relevant** (noted 2026-12-29, starter library): a new phone is where a friend restores. A fresh phone now has the starter list of 76 exercises, which counts as data, so restore asks for "Back up this phone first" before it unlocks (accepted at the starter library's Gate 1).
- **Next up: Feature 2 of the first-time guide** (noted 2026-12-31, Home Screen install). It is now also how an iPhone user moves what they set up in Safari into the Home Screen app, which starts empty (backup in Safari, restore in the Home Screen app). When it's built, update the sentence in the Settings Add to Home Screen sheet (`settings.js`, "Moving what's here") that says "on the welcome screen tap Build my own, then the gear on Today". Also consider treating a phone that holds only the untouched starter list as empty, so restore there doesn't ask for a phone backup first (Home Screen install Gate 1 answer 6).

### Keep the phone's data on iPhone (added 2026-12-29; smaller since 2026-12-31)
- Safari can clear a website's stored data after 7 days without a visit. The Home Screen app (built 2026-12-31) is not subject to this, so friends who follow the first-run Add to Home Screen step are already covered.
- **What's left:** ask the browser for persistent storage (`navigator.storage.persist()`) for people who choose Continue in the browser. Left out of Home Screen install (Gate 1 answer 2): some browsers show a permission prompt for it, which needs its own wording, and its effect can't be checked by hand.

### First-workout "how to use it" hint (added 2026-12-29)
- A one-time short explanation the first time a workout is opened: logging a set, levels, and what the progression nudge means.
- **Feature 3 of the first-time guide** (noted 2026-12-31): the short app tour the owner chose for the guide, after Restore from the welcome screen.

### Full code review for duplication and speed (owner request, added 2026-12-31)
- The app was built feature on feature, so the same values or logic may now live in several places. The architect reviews the whole codebase and lists repeated values and logic, dead code and anything slow, each with a recommendation. The owner approves the cleanups one by one. **No behaviour change**: the app looks and works exactly the same, only simpler and faster.

### Search also matches level names (added 2026-12-29)
- The Exercises search, the day-editor picker and Swap match exercise names only. A search for "pike", "diamond", "archer", "ring dip", "toes-to-bar" or "tuck planche" finds nothing although the level exists inside a ladder, so a friend may create a near-duplicate. From the starter library's UX review (optional 1).

### New exercise pre-filled from the search text (added 2026-12-29)
- When a search finds nothing, "New exercise" starts with the search text as the name. From the starter library's UX review (optional 2).

### Show "Skipped" on the edit-past-set page
- In Exercise History, the edit page for a skipped set gives no sign that it's skipped, except the "Mark not skipped" button. Idea: subtitle "<date> · Skipped". Suggested by the ux-designer during clear-set (2026-12-28) and kept out of that fix because it changes every skipped set.

### Exercise merge (low priority — decided 2026-12-28)
- **What it is:** cleaning up **duplicates** in the library. Two entries for the same movement (e.g. "Body row" and "Bodyweight row") get joined into one, with all the history; the spare is removed. It was accepted scope (decisions log 2026-07-08) but **never built**. It is **not** a superset (see *Supersets*).
- **Why low priority:** duplicates are rare now, since import matches names regardless of capitals and punctuation. It waits behind supersets and program switching.
- **Known requirements:** move every Set and every WorkoutItem reference from the source to the target, then delete the source. Show what will move and get confirmation first (hard rule: warn before deleting data). **Block** the merge when the two exercises have different modes, because past sets would be unreadable. This is the same reason the mode is locked once sets are logged.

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

### Analytics beyond the Progress dashboard
- Overload trends, estimated 1RM charts, etc. Deferred since the original plan. The Progress dashboard covers the first part.

### Remember the sound on/off choice
- The sound toggle resets to "on" on every visit. It could be saved on the device.

---

## Housekeeping

None open right now.
