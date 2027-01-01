# User Flows — Personal Gym Tracker (rebuild)

Plain-language, step-by-step. These describe the app **as it works today**. Planned changes are in `backlog.md`, not here.

---

## Flow 1: Starting a session from the split

1. Open the app → lands on **Today**.
2. Today shows the date, the active Program's name, a gear (→ Settings, Flow 7), a hero card for the suggested Workout (whichever day was done longest ago, or never — or the open one, with **Resume workout**), the week strip, the last workout (the newest workout that counts; of two on the same date, the one with the later activity, the same order as Past workouts), a **Past workouts** row (→ Flow 4; always shown, also on the "no program" and "no days" screens), the other days, and a floating timer button (→ Quick timer, Flow 8).
   - While any exercise has no muscle group, a card sits between the Past workouts row and "Or pick another day": "3 exercises have no muscle group · Tap to tag them". Tapping it opens **Tag muscle groups**, a sheet listing the exercises untagged when it opened, each with 7 muscle chips. Each tap saves straight away (a mis-tap is fixed by tapping another chip), and logged sets aren't changed. When none are left it says "All tagged. Every exercise here has a muscle group now."; **Done** (always there) closes it. Today then redraws: the count drops, or the card is gone. The card isn't shown when there's no program or the program has no days.
3. Tap **"Start workout"** on the hero card, or pick a different day from "Or pick another day" — that opens a preview sheet (each exercise with its target, e.g. "3 × 8 @ 30 kg") with **Start workout** / Cancel; nothing is created until Start.
4. The app creates a Session, snapshots that Workout's current targets into it, and generates one Set row per planned set — **pre-filled** from the same set number the last time that exercise was logged (by session date), never below the day's current target weight/rung; the workout's target if never logged.
   - If this day already has an open session (unfinished and touched in the last 12 hours) it is resumed instead. An unfinished session older than that counts as finished, and a fresh session dated today is created.
5. Screen switches to the live logging view, exercise 1 of N.
   - Logging a set copies its values to the later unlogged sets of that same exercise block: weight + reps (weighted), rung + reps (ladder), rung only (hold — seconds stay at target). Corrections to a logged set don't carry forward.

*The hero card's button starts in one tap; other days go through the preview.*

---

## Flow 2: Logging sets mid-workout

One exercise at a time, shown as a small table of its sets, the first not-yet-done set highlighted "current."

**Friction target: logging one weighted set is ≤ 2 taps from this screen. Verify during build.**

The screen shows, top to bottom: the exercise name, "Last time · <date>  60 kg × 8, 8, 7" ("+10 kg × 5, 5, 5" on an added-weight exercise), the target line (e.g. "3 × 8–10 @ 20 kg · rest 2:30"; for a swap, "Swapped in for … · this session only"), "Up next · …", the set rows, the controls, Add note, and Skip set · Swap exercise. The **Log set** button is pinned at the bottom with the rest bar above it.

**First-workout hint:** when the workout is opened (started or resumed) on a phone that has never logged a set, a "First workout tips" card sits above the exercise name, with **Got it** in its top row and three short lines: how to log a set ("Log a hold" on a skill-hold's setup screen), what rungs are, and how moving up works. It shows on the exercise view (also once all its sets are logged) and on the skill-hold setup screen, on every exercise of that workout; never on the hold countdown, hold or rest screens, the level-up or the summary. It doesn't block anything: logging, the rest bar and the ⋯ menu work as usual, and logging a set doesn't hide it. **Got it** removes it at once (nothing else on the screen changes) and keeps it hidden on every workout until the page is reloaded. The check runs once each time a workout opens, so after the first logged set the next workout opened (or a reload) shows no card. Nothing about it is stored.

1. **Weighted:** Weight (step = the exercise's increment) and Reps steppers, pre-filled; the numbers can also be typed. Every change is saved at once. Tap **Log set** → marks done, starts the rest bar, moves the highlight to the next set.
2. **Bodyweight ladder:** rung chips + a reps stepper. Pick/adjust, then **Log set**.
3. **Skill-hold (auto-cycle):** a setup card — rung chips (if the ladder has more than one rung), hold-time and rest steppers, sound toggle — then **Start holds**. A 5 s "get ready" lead-in (with **Skip this set**), then the hold dial **counts down** and the set **logs itself** at the target time (**Stop hold** logs the seconds actually held). Rest starts at once with "How did that hold feel?" quality chips (Clean / Wobbly / Wall touch; Clean by default), and the next hold starts when rest ends.
4. **Rest bar** (all modes): after each logged set it counts down from the exercise's own rest, or the default 2:00, with −15 / +15 / Skip. A ±15 change carries over to later default rests; a rest of 0 shows no bar. The last 3 seconds tick; Android vibrates at the end. It keeps running if you move to another exercise.
5. Any set can be **Skip set** — recorded as skipped (never deleted; its pre-filled values are kept); tapping the skipped row ("Skipped · Tap to undo") undoes it. *(Skips affect progression per `progression-engine.md` §4.)*
6. **Add note** opens a sheet for a free-text note on the current set; the note then shows as a chip.
7. **Swap exercise** opens a search-and-pick over the whole library; picking a replacement re-targets every *not-yet-logged* set of that exercise to the new one and pre-fills them from its own history (already-logged sets keep their original). Template untouched. *(Swapped-in sets count toward the new exercise's progression per §5.)*
8. When every set of an exercise is done or skipped, auto-advance to the next unfinished exercise. The header "Exercise i of N" opens a list of all exercises (done / in progress / not started) — tap any to jump there, e.g. to correct a set or to do exercises out of order. Tapping a logged set opens a **Correct set** sheet (values, quality for holds) with Save or **Mark as not done**; a typed comma counts as a decimal point, also for its − / + buttons.
9. **Finish workout** (⋯ menu, available any time): any sets not yet logged are marked skipped (never deleted) after a confirmation, then the summary shows. **Leave and resume later** keeps the session open.
10. **If logging a set crosses an exercise into "Ready to progress"** → a **celebratory card animates in** over the session screen (see Flow 3). It fires once.
11. After the last exercise (or Finish): a summary — day name, date and duration, sets logged, sets on target, then each only when there was some: kg total volume with ▲/▼ vs the last session of this day ("Same as last time" when equal; of two on the same date, the one with the later activity, the same order as Today's Last workout and Past workouts), bodyweight reps, and seconds held (no ▲/▼ on these two); personal records ("+12.5 kg × 5" for added weight; a PR on a harder rung than ever reads **Level-up** instead of PR); exercises that were better than last time (weighted by kg × reps, ladders and holds by the hardest rung, then total reps or seconds) — and **Back to Today**, where this week's dot fills in. If nothing was logged, it goes straight back to Today.
12. Leaving or reloading the page mid-workout asks "are you sure" (nothing is lost either way).

---

## Flow 3: The skill (and lift) level-up moment

This is the emotional heart of the app. Built, not deferred.

1. Every time a set is logged, the engine silently re-evaluates that exercise **for the current workout day** (per `progression-engine.md`).
2. **Ready to progress (loud):** the qualifying set that completes 3 clean sessions in a row at the current level triggers a **full-screen takeover** — "Ready to progress · <exercise>", a headline (*"You've earned the next rung"* / *"Time to add weight"*), the reason (*"3 clean sessions in a row at Straddle, every set on target."*), a **from → to** chip, and a chime. Buttons: **Move up to <rung> / Bump to <kg>** (updates the day's target) or **Stay at … for now**. At the top rung there's nothing to move to: just **Continue**. **Fires once** per crossing (see `progression-engine.md` §8).
3. **Plateau (quiet):** 5+ sessions stuck at a level → a calm, explained note on the Exercise History / detail view suggesting a deload, variation, or easier rung. **Never** a mid-workout interrupt.
4. **Regression (quiet):** performance dropped across the last 2 sessions and the last one missed target → a gentle flag on the history view.
5. **Holding:** nothing shown — silence is the default.
6. Exercise History shows the exercise's ladder as text ("Tuck → Straddle → Full") and the current state for each day. A Ready day has a **Move to …** button, so a declined level-up can be accepted later. *(A visual level-up history is a backlog idea.)*

---

## Flow 4: Reviewing history and measurements

**Exercise history:**
1. From the Exercise Library, tap an exercise's row → its detail/history (back button "Exercises"). It can also be opened from a row on **Progress** (Flow 10): the Exercises tab lights up, the back button reads "Progress" and returns to Progress on the same period. Tapping the Exercises tab from there shows the library list instead.
2. Shows, top to bottom: a **Progression** card with one line per workout day (Ready + "Move to …", Plateau, "Performance dipped", or "Building · 2 of 3 clean sessions at 60 kg"); a Best pill + session count; a best-set-per-session trend line (with 2+ sessions; first and latest value above, dates below); **Past sessions** newest first ("Sun 20 Dec · Pull A — 60 kg × 8, 8, 7", tagged PR if it was a best at the time, or **Level-up** instead if that best was on a harder rung than ever before); **Edit exercise**. On an exercise whose plan for that session says added weight, every set reads "+10 kg × 5" (Best pill, trend ends, session lines, set rows, the Clear set message), and the edit page's weight field is labelled "Added weight (kg)".
3. **Editable:** tap a session to open its sets, tap a set to edit any field and its note, **mark it skipped / not skipped**, or **Clear set** (confirm sheet): the row stays, its values and note are erased, and it's marked skipped. A cleared set shows neither "Mark not skipped" nor "Clear set", only **Save changes**, with the note "This set was cleared. To log it again, type what you did and tap Save changes."; saving it with values logs it again. Saving marks it done. The change shows immediately **and re-feeds the progression engine**. This edit page is shared with Past workouts (below). Editing or clearing a past set never makes that old workout resumable on Today. If a save fails, a notice says "Nothing was changed. Please try again." and the page stays open.

**Past workouts:**
1. On **Today**, tap the **Past workouts** row ("See and fix any workout"), below Last workout (also on the "no program" and "no days" screens). It can also be opened from the **Past workouts** row on **Progress** (Flow 10).
2. The list (its back button names the screen that opened it, "Today" or "Progress", and returns there; Progress keeps its period) shows "N workouts · tap one to see and fix its sets" and one row per workout from every program, newest first (two on the same date: the one with the later activity first, finishing included, the same order as Today's Last workout): "Sun 20 Dec · Lower", "6 of 9 sets logged", then any pills: gold "N PRs" / "Level-up" (bests at the time), "In progress", "Closed automatically", "Doesn't count · under 3 sets", or "Nothing logged" (which replaces the others). With no workouts: "No workouts yet. Start one from Today and it will show up here."
3. Tap a row → the workout (back button "Past workouts"): day name, "Sun 20 Dec · 6 of 9 sets logged", the same pills, and one line per pill explaining it (e.g. a workout that closed by itself after 12 hours still counts if 3 or more sets were logged). Then each planned exercise (gold "PR" / "Level-up" on its heading when it set one) with all its sets: values, "Skipped" or "Not logged". A swapped-in set names its exercise ("Ring row: 60 kg × 8").
4. Tap a set → the shared **Edit set** page (back button = the day name): edit and **Save changes** (on a set that was never logged, this logs it; the page says so), **Mark skipped / not skipped**, or **Clear set**. Back returns to the workout; going back to the list re-reads it, so markers update (e.g. a third logged set removes "Doesn't count"), and progression recalculates as from Exercise History.
5. A workout with **0 logged sets** shows **Delete this workout** (clay) at the bottom → confirm sheet ("Nothing was logged, so no progress is lost. This workout and its 3 planned sets are removed for good. Your Short day stays in your program. This can't be undone.") → **Delete workout** removes the workout and its set rows and returns to the list. **Cancel** changes nothing.

**Body measurements:**
1. **Body** tab: a range toggle (1M/3M/6M/1Y) filters a bodyweight trend card (sparkline + "▲ up 1.2 kg over 3 weeks") and a measurements card (latest per body part, with a delta vs. the previous entry).
2. **"+ Log today's measurements"** opens a form — bodyweight + any subset of the 5 measurements, one entry per calendar date (re-opening on an already-logged day edits that entry).
3. "History · tap to edit" lists every logged date; tapping one opens it to edit, with **Delete this entry**.

---

## Flow 5: First-run onboarding

1. On first launch with zero programs, show a welcome screen instead of Today. If the phone also has zero exercises, the 76-exercise starter list is added first (before the welcome screen shows; a failure goes to the console only and the welcome screen still shows).
1a. **Add to Home Screen step (phones only).** Before the welcome buttons, a phone browser (iPhone/iPad on any iOS browser, or Android) that is not running the app from the Home Screen shows **Add Gym Tracker to your Home Screen**: the app mark, the title, a short intro (iPhone: it works like a real app, offline, keeps workouts safe, and should be done before setting anything up because the Home Screen app starts fresh; Android: it opens full screen and works offline), a card of numbered steps with a hint under it, and at the bottom **Continue in the browser** with a note. The starter list is still added first, before this step shows. A computer, or the app opened from the Home Screen, never sees it.
   - *iPhone:* Tap Share (Share icon; "Don't see it? Tap ⋯ first") → Scroll down and tap Add to Home Screen → Leave Open as Web App on if you see it, then tap Add → Open Gym Tracker from its new icon. Hint: open the link in Safari first if it came from another app. Continue note: "Your workouts will stay in this browser only. They won't move to a Home Screen app you add later."
   - *Android, when Chrome offers its install prompt:* three steps and an **Install app** button (the only primary button) that opens Chrome's own install box; the step redraws as soon as the prompt arrives (it can come a moment after load). The prompt can be used only once: if it's dismissed, the step shows the menu steps. If the box can't open, a notice "Couldn't open the install box" shows and the menu steps stay. After installing: "Gym Tracker is on your Home Screen. Open it from its new icon."
   - *Android, no prompt:* Tap ⋮ at the top right of Chrome → Install app or Add to Home screen → Install → Open Gym Tracker from its new icon, with a hint for other browsers and in-app browsers.
   - *Android Continue note:* "You can install it later from Settings. Everything you've logged comes with it."
   - **Continue in the browser** goes to the welcome buttons. The choice is remembered only for this visit (nothing is saved): Back from the sample picker or the paste screen returns to the welcome buttons, and a reload before any program exists shows the step again. Once a program exists, onboarding (and this step) no longer shows.
   - Dev switch: adding `?device=iphone` or `?device=android` to the address forces that phone's view, for testing on a computer.
1b. The welcome has three buttons: **Start with a sample**, **Paste my own plan**, **Build my own**, and below them a quiet text button **Restore from a backup**. It opens the phone's file picker and then the same file check and **Restore a backup** review page as Settings (Flow 7 item 2), with the back button reading **Back**. Cancel in the picker does nothing; a refused file shows the same notice and you stay on the welcome screen; Back from the review returns to the welcome screen (never the Add to Home Screen step). A successful restore reloads the app on the restored data (Today, or the welcome screen again if the file had no programs). The restore way is not on the Add to Home Screen step (it shows after Continue in the browser; the Home Screen app goes straight to the welcome buttons), and once a program exists the welcome screen, and so this button, no longer shows: restore is then in Settings.
2. **Sample path:** pick from 4 programs — 3-Day Full Body (tagged Recommended), 4-Day Push / Pull / Legs + Skill, 5-Day Body-part Split, 4-Day Pull / Push / Legs / Upper (tagged Advanced) → the whole program (exercises, ladders, workouts, targets) loads at once → a review screen lists every day/exercise with "tap to edit," plus "Looks good — start training" or "Edit before starting" (→ Program tab).
3. **Build-your-own path:** jumps straight into the Program tab with the create-program form open.
4. **Paste-my-own-plan path:** opens the import flow (Flow 6); Save lands on Today.

---

## Flow 6: Import a plan from text (added 2026-12-27)

Entry points: **Program tab → "Import a new program from text"** (or "Import from text" when there's no program), and **onboarding → "Paste my own plan."** Rule-based and offline — no AI, no network.

**Format** (one line each; spacing, capitals, `x`/`×`, `–`/`-` don't matter):
```
MONDAY – Muscle-up + Pull                      ← day: any line without "|"; a leading weekday / "Day N" is dropped
Weighted pull-up | 4x5 | +10 kg | 150s         ← name | sets x target | load | rest (load and rest optional)
```
- Target: `4x5` · `3x8-10` (range) · `3x40s` / `1x5 min` (hold → skill-hold) · `3x8/side|leg|arm|hand` · `1x10 attempts` · `3x8s + 10` (two exercises in one line).
- Load: `50 kg` · `+10 kg` (added) · `20 kg per hand` · `BW` · `Medium band` · any other word (e.g. `Light`) = weight unknown.
- Rest: `90s` · `2 min` · `1:30` · `-` (no rest timer). `(…)` in a name is kept as a note.
- Mode rule: duration → skill-hold; else a kg number → weighted; else BW / band → bodyweight ladder (one rung: "Bodyweight" or the band); else weighted with the weight to be decided.

**Paste screen:** big text box, **Paste** (clipboard; a notice explains long-press if the browser blocks it), **Clear**, a collapsible **"Show the format"** with an example and **Copy example**, then **"Read my plan."**

**Review screen — nothing is saved yet:**
1. Program name (default "My plan") and per-week goal (default = number of days; a comma is read as a decimal point, then rounded to a whole number from 1 to 7).
2. Each day (name editable) lists its exercises as they'll be logged, e.g. "Weighted · 4 × 5 @ +10 kg · rest 2:30", tagged **"Matches your library"** (case/punctuation-insensitive name match — history carries over) or **"New · <Muscle>"**, e.g. "New · Back", with the muscle suggested from the name by an offline word list. When it can't tell (e.g. "Pullover", a bare "DB press"), the tag reads **"New · Pick muscle"**. That is not a question: it isn't counted at the top and never blocks Save; the exercise just saves untagged. The same name on several days becomes one exercise.
3. **Decisions pinned at the top**, Save blocked until all are answered:
   - Combo line → "Split into 2" / "Keep as one".
   - Unknown weight ("what weight is 'Light'?") → type kg, or "Fill in at the first session" (saved as 0 kg, label kept).
   - A matched library ladder lacks the imported level → pick one of its rungs (asked once per exercise).
   - Unreadable line (shown in red with the original text) → **Edit line** (re-read) or **Skip line**.
4. Tap an exercise → sheet to rename it, change its mode (one tap; applies to every line of that name; locked for a library match, which keeps its mode), change its **Muscle** (one tap on a chip: Chest, Back, Shoulders, Arms, Legs, Core, Full body; applies to every line of that name; greyed out for a library match, which keeps its own muscle), or leave it out. Renaming carries a chosen muscle to the new name; if none was chosen, the suggestion is worked out again from the new name.
5. **Save as new program** → creates any new exercises, the program and its days in one transaction; the previously active program is kept, just inactive; existing exercises are never changed. Lands on **Today** with the first day suggested.

**Logging an imported plan:** each exercise's rest bar uses its own rest time (`-` = no rest bar); ranges show "8–10"; per side / per hand / added / notes show in the target line.

---

## Flow 7: Settings

Reached from the gear on Today; back returns to Today. Sub-line: "Your data lives only on this phone, in this app." Sections: Home Screen (item 0, phones only), Backup (items 1–3), Library (4), Danger zone (5).
0. **Add to Home Screen** (only in a phone browser, never in the Home Screen app or on a computer; `?device=iphone|android` forces it for testing) → a sheet "Add to Home Screen" with the same steps card and hint as the first-run step (Flow 5), without the mark, title, intro or Continue. On Android it shows Install app when Chrome offers it, else the menu steps, and redraws while open if that changes (or after an install this visit). **iPhone only**, below the hint: "Moving what's here", saying the Home Screen app starts empty and how to bring workouts along (Download a full backup here, then in the Home Screen app tap **Restore from a backup** at the bottom of its welcome screen and pick that file), and a **Download a full backup** button (same file and same "Couldn't create the backup" notice as item 1). **Done** closes the sheet; so does swiping it down or tapping outside.
1. **Download a full backup** → downloads `gym-tracker-backup-YYYY-MM-DD.json` (every table). If it fails: "Couldn't create the backup" notice, nothing changed.
2. **Restore from a backup** → opens the phone's file picker (Cancel does nothing). The welcome screen's **Restore from a backup** (Flow 5 item 1b) uses this same file check and review page; opened from there, wherever this item says "you stay on Settings" or "back → Settings", it is the welcome screen instead, and the back button reads **Back**.
   - The picked file is checked first. If it is refused, one notice says why and that nothing was changed: "That isn't a backup file" (over 50 MB, or not valid JSON), "That isn't a gym tracker backup" (made by something else), "This backup can't be read" (a different version, `schema` isn't 1), "This backup is incomplete" (a table missing), "This backup is damaged" (a record without an id), "Couldn't open that file" (the file can't be read). If this phone's counts can't be read: "Couldn't open the backup". You stay on Settings.
   - A valid file opens **Restore a backup** (back → Settings): "In the file" (Saved date and time, or "Unknown"; Active program or "None"; Programs, Days, Exercises, Workouts, Logged sets, Measurements, Ladder presets), then "On this phone now" (the same rows without Saved), then a warning that everything on this phone is replaced and nothing is merged (plus a line that the app will open on the welcome screen when the file has no programs).
   - **When this phone has any data:** **1. Back up this phone first** downloads a backup of the phone and names the file; only then does **2. Replace everything on this phone** unlock. Going back to Settings (and so picking another file) locks it again. **When the phone is empty:** a single **Restore this backup** button, no backup step. A phone that has only the untouched starter list (all 76 starter exercises exactly as added, compared by name, mode, muscle and weight step or levels, dates ignored, and nothing else: no programs, days, workouts, set rows, measurements or ladder presets) counts as empty: the single **Restore this backup** button shows, with the note "This phone only has the starter exercises every new phone comes with, so there's nothing of yours to back up first." Any change (an edited, extra or deleted exercise, or anything in another table) counts as data, so the phone backup is required first.
   - Replace → confirm sheet "Replace everything on this phone?" that requires typing RESTORE → all 7 tables replaced in one go → "Backup restored" notice → closing it reloads the app (to Today, or to the welcome screen if the file had no programs; when the file had no programs and no exercises, that reload also adds the starter list, like any empty phone, Flow 5).
   - If the write fails: "Couldn't restore the backup" notice, everything on the phone is exactly as before, and you stay on the review page.
3. **Export data (CSV)** → downloads two files (sets, body measurements).
4. **Check my library** → opening it changes nothing. First, "No muscle group · N" with **Tag muscle groups**, which opens the same tagging sheet as the Today card (Flow 1); closing it refreshes the count ("None — every exercise has a muscle group." when 0, with no button). Then a preview of bodyweight exercises saved as Weighted that would become ladders (new ladder, new target per day, how many past sets get a rung label, a warning if any were logged with added weight), "Maybe bodyweight" (Weighted, but always 0 kg, with a note on how to change one), and "Already bodyweight" (exercises on the conversion list that are already ladders or holds). If there is something to convert: **1. Download a backup** (JSON of everything) → **2. Convert** (enabled only after the backup) → confirm sheet → done note naming the backup file.
5. **Erase all my data** → confirm sheet that requires typing ERASE → everything deleted → the app reloads to the welcome screen, and the starter list of 76 exercises is added again (Flow 5). If the erase fails, a notice "Couldn't erase your data" says "Nothing was erased. Everything on this phone is exactly as it was." and the app stays on Settings.

## Flow 8: Quick timer

A free interval timer, not tied to any exercise. **Nothing is saved.**
1. Tap the floating timer button on Today.
2. Setup: an optional label ("What are you timing?"), Sets, Hold time, Rest between (steppers), sound toggle → **Start**.
3. Hands-free cycle: lead-in → hold countdown (**Stop early** available) → rest bar (−15 / +15 / Skip) → next set.
4. At the end: **Do another round** or **Back to Today**. **Close timer** leaves at any time.

## Flow 9: Building and editing a program

1. **Program tab:** the active program (name, start date, weekly goal), its days, **Add a day**, **Import a new program from text** (Flow 6), then **Other programs** (only when there is at least one inactive program), and a disabled "Revise program — Coming later" card. With no program: **Create a program** or **Import from text**.
2. **Switch to another program:** each Other programs row shows the program's name and "Started {date} · N days" (newest start date first), with a **Make active** button → confirm sheet "Switch to {new}?" ("{new} becomes your active program, so Today and Progress use its days and weekly goal. {current} is kept, and you can switch back to it from this list any time. No workouts are changed."; if the program being switched off has a workout still open, it adds "Your {day} workout is still open. It's kept and shows in Past workouts, but Today only offers to resume it after you switch back. It closes by itself 12 hours after your last logged set.") → **Switch program**: the screen jumps to the top and shows the new active program with its days; the old one is now in Other programs. Today and Progress use the new program on the next tap. **Cancel** changes nothing. If the switch fails: notice "Couldn't switch program" ("Nothing was changed. Please try again.").
3. **Create a program:** name, start date, sessions per week (1–7; a comma is read as a decimal point and the goal is rounded to a whole number) → it becomes the active program.
4. **Day editor** (tap a day): rename it; its exercises with ↑ / ↓ / ✕; **Add exercise** (search the library → set targets); tap an exercise to edit its targets — sets, reps (and optional top of a rep range) + weight, or target rung + reps, or target rung + seconds, and rest seconds (blank = default 2:00). A comma counts as a decimal point ("22,5" saves 22.5 kg); sets, reps, top of range, seconds and rest are saved as whole numbers, weight keeps its decimals. Imported labels (per side, per hand, note) are kept. **Delete this day** (confirm; logged workouts stay in history).
5. **Exercises tab:** search, mode filter chips, tap a row → Exercise History (Flow 4) → **Edit exercise**. **New exercise:** name, mode (locked once sets are logged), primary muscle (starts on an empty **Pick muscle** choice for a new or untagged exercise; saving on it keeps the exercise untagged), then a weight increment (weighted) or a rung ladder editor with **load a preset** / **save as preset** (ladder, skill-hold). **Delete exercise** is blocked with the reason while it's in use. **Add common exercises** (below New exercise, always shown) → if every starter exercise is already in the library (names compared ignoring capitals and punctuation): notice "Nothing to add" ("Your library already has every common exercise. Nothing was changed."). Otherwise a confirm sheet "Add N common exercises?" whose message starts with the names to be added (all of them up to 10, otherwise the first 8 and "and N more"), then "Exercises you already have are skipped (capitals and punctuation don't matter, but a different spelling counts as new). Nothing you already have is changed, and your workouts and history aren't touched." (**Add N exercises** / **Cancel**) → the missing ones are added, the list redraws where it was (same search, filter and scroll), and a notice "Added N exercises" ("They're in your library now, ready to add to a day. Nothing else was changed."). If nothing was added after all (e.g. another tab added them first): "Nothing to add". If checking fails: notice "Couldn't check your library" ("Nothing was changed. Please try again."); if adding fails: "Couldn't add the exercises" ("Nothing was added. Your library is exactly as it was. Please try again."). Cancel changes nothing.

## Flow 10: Progress dashboard

1. Tap **Progress** (second tab: Today · Progress · Program · Exercises · Body). It always opens on **This week** when its tab is tapped.
2. At the top: the title, two chips **This week** · **Last 4 weeks**, and a line with the period's start ("Since Monday" / "Since Mon 1 Dec"). Last 4 weeks = this week plus the 3 full weeks before it. Tapping a chip switches period at once.
3. Four tiles: **days trained / goal** ("1 / 3"; goal × 4 for Last 4 weeks), **sets logged**, **PRs**, **level-ups** (0 shows as 0), then the note "Days trained counts each day with a workout of 3 or more logged sets, the same as Today's week strip."
4. A **Past workouts** row ("See and fix any workout") → the Past workouts list (Flow 4) with back button **Progress**; back returns to Progress on the same period.
5. Three groups, each with its count and always shown: **Progressing · N**, **Stalled · N**, **Holding · N**. Each row: mode icon, exercise name, a reason line in Exercise History's words ("Ready to progress · Day A · PR this week", "Performance dipped · Day A", "Plateau · Pull B", "0 of 3 clean sessions · Day B", "No completed sessions yet · Day B", "Not in your current program"). An empty group shows a quiet line (e.g. "None. Nothing has stalled."). Stalled rows look like every other row.
6. Tap a row → that exercise's history (Flow 4), inside the Exercises tab, with back button **Progress**. Back (also after editing a set, or Edit exercise → Cancel) returns to Progress on the same period, with the groups re-read.
7. **Sets per muscle group:** one row per muscle (all 7, even at 0, highest first) with its number and a bar, then **Untagged** last when any sets came from exercises with no muscle group, with a note: "Untagged counts sets from exercises with no muscle group. Tag them from the card on Today." With no sets in the period: "No sets logged this week yet." / "No sets logged in the last 4 weeks."
8. **Nothing ever logged:** just the title, "Nothing to show yet." and "After your first workout, this screen shows days trained against your goal, sets logged, PRs, which exercises are progressing, holding or stalled, and your sets per muscle group.", then the Past workouts row. No chips, tiles, groups or bars.
9. If the screen can't load, a notice sheet "Couldn't load your progress" ("Nothing was changed. Open the Progress tab again to retry.") and the line "Your progress couldn't be loaded. Your workouts are safe."
