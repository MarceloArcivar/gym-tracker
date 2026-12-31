# Requirements — Personal Gym Tracker

What the app does **today**, feature by feature, with the acceptance criteria each one meets. Step-by-step screen behaviour is in `user-flows.md`; the exact engine rules are in `progression-engine.md`. **Anything not built is in `backlog.md`**, not here.

Every feature below is built ✅. When a change alters a feature, its acceptance criteria here are updated in the same commit.

---

## Core

### Exercise library, 3 modes ✅
Add/edit/delete exercises with a name, a mode (Weighted / Bodyweight ladder / Skill-hold) and one primary muscle. Weighted exercises have a weight increment (1, 1.25, 2, 2.5 or 5 kg); ladder and skill-hold exercises have an ordered rung ladder.
**Primary muscle:** a new exercise, or one with no muscle group (untagged), starts on an empty **Pick muscle** choice instead of Chest. Saving on "Pick muscle" keeps it untagged and never blocks the save. A tagged exercise shows its muscle and has no "Pick muscle" choice. In the list, a weighted exercise shows "Weighted · <muscle>", or just "Weighted" when untagged.
**Acceptance:** create one exercise per mode; editing never changes past sets; **deletion blocked** (with the reason shown) if the exercise is in any workout day or has any sets; the **mode is locked** once the exercise has logged sets; search and filter by mode (All / Weighted / Ladder / Skill-hold); opening an untagged exercise and saving it for another reason doesn't tag it.
**Add common exercises:** a soft button below **New exercise**, always shown, adds the starter exercises (`starter-exercises.js`) that aren't in the library yet. A name counts as already there when it matches ignoring capitals and punctuation (`normalizeName`, name only, mode ignored). Nothing missing → notice "Nothing to add". Otherwise a confirm "Add N common exercises?" names what will be added (all names up to 10, otherwise the first 8 and "and N more") → **Add N exercises** → notice "Added N exercises". Failures show "Couldn't check your library" or "Couldn't add the exercises" (one transaction: all or nothing).
**Acceptance (add common exercises):** the confirm names exactly the exercises that will be added; confirming adds only starter names missing from the library and **never changes or removes** an existing exercise, program, day, workout or set (a renamed or edited starter exercise stays as it is, and its starter name is added again only if no library name matches it); Cancel adds nothing and the button still works afterwards; running it a second time adds 0 and shows "Nothing to add"; the list keeps its search, filter and scroll position after adding.

### Ladder presets ✅
Load a saved, named rung ladder into an exercise, or save the ladder being edited as a preset. Loading copies the rungs; there is no live link.

### Program → Workout → Session ✅
A Program holds named Workout days built from library exercises with targets. Starting a day creates a dated Session that **snapshots** the targets.
**Acceptance:** build a program with several days in any mix of modes; edit a day's name and its exercises (add from the library, edit targets, move ↑/↓, remove); delete a day (its logged history stays); starting a day creates a session whose snapshot doesn't change when the template is edited later.
**Targets per exercise:** sets; reps or a rep range (top of range optional); weight, or target rung + reps, or target rung + seconds; optional rest time. Imported items may also carry labels: per side, "added" weight, per hand, a note.
**Switch to another program:** creating or importing a program makes it active and keeps the old one inactive. When there is at least one inactive program, the Program tab shows **Other programs** below the import button: one row per inactive program ("{name}" / "Started {date} · N days"), newest start date first (ties: most recently changed first), each with a **Make active** button. With no other programs the list isn't shown. Make active asks first: "Switch to {new}?" / "{new} becomes your active program, so Today and Progress use its days and weekly goal. {current} is kept, and you can switch back to it from this list any time. No workouts are changed." (**Switch program** / **Cancel**; "Your current program" in place of {current} when both names are the same). When the program being switched off has a workout still open, the message adds: "Your {day} workout is still open. It's kept and shows in Past workouts, but Today only offers to resume it after you switch back. It closes by itself 12 hours after your last logged set." Switching is never blocked. If it fails: notice "Couldn't switch program" / "Nothing was changed. Please try again."
**Acceptance (switching):** confirming makes the chosen program the only active one (`setActiveProgram`) and the Program tab shows it at the top with its own days, the old one now in Other programs; Cancel changes nothing. Only `isActive` and `modifiedAt` of the programs that change are written: no program, day, session or set is changed or removed, and Past workouts still lists every workout from every program. Today and Progress use the new program (its days and weekly goal) on the next tap, with no reload; the weekly streak and Progress's goal are worked out with the new program's goal. Switching back (A → B → A) leaves everything as it was. Today offers to resume an open workout only for the active program's days, so an open workout from the old program comes back to Resume after switching back (until it auto-closes at 12 h).

### Live, offline logging session ✅
One exercise at a time; log each set in its mode's shape; everything saved immediately.
**Acceptance:** log a full session across all three modes offline; closing and reopening mid-workout loses nothing; leaving the page mid-workout asks "are you sure".
- **Pre-filled, never blank:** each set starts from the same set number the last time this exercise was done anywhere (not just on this day), never below the day's current target weight/rung; with no history, from the target.
- **Carry forward:** logging a set copies its values to the later unlogged sets of that exercise block.
- **Friction:** logging a pre-filled weighted set is **1 tap** (Log set); adjusting first is 1 more. ≤ 2 taps.
- Skip a set (and undo), add a note to a set, tap a logged set to correct it or mark it not done, jump to any exercise from the "Exercise i of N" list and do them in any order.
- **Swap exercise:** replace the not-yet-logged sets of an exercise with another library exercise for this session only; the program is untouched.
- **Finish workout** marks every unlogged set skipped (after confirmation) and shows the summary. **Leave and resume later** keeps it open. A workout with no activity for 12 h counts as finished.

### Rest timer ✅
After every logged set (all modes) a rest bar appears above the Log button: counts down from the exercise's own rest, or the default **2:00**, with −15 / +15 / Skip. A ±15 adjustment carries over to later default rests. A rest of 0 means no rest bar. It keeps running when you move to another exercise. The last 3 seconds tick (sound) and Android vibrates at the end.

### Skill-hold auto-cycle ✅
For skill-hold exercises: a setup card (rung, hold time, rest time, sound on/off) → **Start holds** → 5 s lead-in → the hold counts down and **logs itself** when it reaches the target (or at **Stop hold**, with the actual seconds) → rest starts at once, with quality chips (Clean / Wobbly / Wall touch) → the next hold starts when rest ends. Each set can be skipped.

### Progression engine ✅ — the priority feature
Rule-based, computed every time from the log. Four states (Ready / Holding / Plateau / Regression) per exercise **per workout day**; 3 clean sessions = Ready, 5+ sessions without = Plateau; skipped sessions are ignored; swapped-in sets count for the new exercise; heavier or harder sets count as on target; a rep range is on target only at the top; only the main block counts when an exercise is listed twice in a day.
**Acceptance:** matches every scenario in `progression-engine.md` §7; recomputes after a past set is edited; nothing about progression is stored.

### Level-up moment ✅
Logging the set that makes an exercise Ready shows a **full-screen takeover** once, naming the reason and the next weight or rung, with "Bump to … / Move up to …" (updates the day's target) or "Stay at … for now". Plateau and regression are **quiet**, shown only on Exercise History and (as plain-looking Stalled rows) on Progress, never mid-workout.

### Session summary ✅
After the last set or Finish: sets logged, sets on target, then up to three separate figures, each shown only when the workout had some: **kg total volume** (with ▲/▼ vs the last session of the same day, "Same as last time" when equal), **bodyweight reps** and **seconds held**. Then personal records and "Better than last time". Not shown when nothing was logged.
- **What counts where** (by each set's own exercise mode, done sets only): kg = weight × reps of weighted sets above 0 kg (for added weight, "+10 kg", only the added kg); bodyweight reps = reps of ladder sets plus weighted sets logged at 0 kg; seconds held = the duration of every hold. Each set counts in exactly one figure. Only the kg figure has a ▲/▼; reps and seconds have none.
- **Better than last time** compares each exercise done in both sessions with the previous session of the same day: weighted = total kg × reps (total reps when both sessions are all at 0 kg); ladders and holds = the hardest rung reached wins, and on the same rung the total reps or seconds over all that exercise's sets. A heavier single set with less total volume is not "better" (it can still be a PR).
- **Personal records:** this session's best set beats every earlier set of that exercise. A PR on a harder rung than ever before is labelled **Level-up** (gold pill, in place of "PR"). Added-weight values read "+12.5 kg × 5".

### Exercise history + editable past sets ✅
Opened from the Exercises library or from a row on Progress (its back button then reads "Progress" and returns there). Per exercise: progression state for each workout day (with "Move to …" when Ready), best set ever, a best-set-per-session trend line (needs 2+ sessions), and past sessions grouped and tagged PR when they set a best at the time (**Level-up** instead of PR when that best was on a harder rung than ever before). On an exercise whose plan for that session says added weight, every set is written "+10 kg × 5" (best set, trend ends, session lines, set rows, the Clear set message) and the edit page's weight field reads "Added weight (kg)". Tap a session to open its sets; tap a set to edit any field, its note, mark it skipped / not skipped, or clear it (values and note erased, row kept as skipped). The edit page is shared with Past workouts. Editing or clearing a past set doesn't change its last-changed time, so it never makes an old workout look open (Today doesn't offer to Resume it). If a save fails, a notice says nothing was changed and you stay on the edit page.
**Acceptance:** an edit shows immediately and changes the progression note where it should. Clearing a set keeps its row, so every other exercise in that workout is unchanged. Editing a set in a workout that closed by itself leaves Today on **Start workout**.

### Past workouts ✅
A list of every workout (session) from every program, opened from the **Past workouts** row on Today or on Progress. Its back button names the screen that opened it ("Today" / "Progress") and returns there. Newest first (by date, then by latest activity). Each row: date and day name ("Sun 20 Dec · Lower"; "Workout" if the day was deleted), "6 of 9 sets logged", and a line of pills when any apply:
- **PR highlight** (gold): "1 PR" / "N PRs", and separately "Level-up" / "N level-ups". A PR is a best **at the time**, exactly like Exercise History's PR tag (the first time an exercise is logged is never a PR; a PR on a harder rung than ever is a level-up and is counted only as a level-up). Beating it later doesn't remove an old PR.
- **In progress** (the workout is still open: unlogged sets and activity in the last 12 h). Shown alone; no "doesn't count" while open, since it may still reach 3 sets.
- **Nothing logged** (0 logged sets, not open). Replaces every other marker.
- **Closed automatically** (left with unlogged sets and closed by itself after 12 h). It still counts toward the week if it has 3 or more logged sets.
- **Doesn't count · under 3 sets** when it doesn't meet the week's counting rule (the same rule as the week strip, `countsAsWorkout` in `progress.js`, so the two can't disagree). Can be shown together with Closed automatically.

Tap a row to open the workout: day name, date and sets logged, the same pills each with a one-line reason, then one block per planned exercise (gold "PR" or "Level-up" on its heading when it set one) with every set: logged values (with note), "Skipped" (cleared sets too) or "Not logged" (pre-filled values are hidden). A swapped-in set names its own exercise; sets beyond the plan go under "Other sets"; an exercise no longer in the library shows "Removed exercise" and its rows can't be tapped. Tap a set to open the shared edit page (back button = the day name): edit, Mark skipped / not skipped, or Clear set. On a set that was never logged, the page explains that Save changes logs it, and Clear set has its own message. A workout with **0 logged sets** has a **Delete this workout** button: after confirmation it removes the workout and all its set rows (`deleteEmptySession`, which refuses if any set is logged). The day stays in the program.
**Acceptance:** the list matches the database (every session shown, empty ones marked); the "doesn't count" markers are exactly on the workouts that don't fill a week-strip dot; an edit here recalculates progression the same way as from Exercise History and updates the list's markers when you go back; clearing a set never moves another set; a workout with any logged set can't be deleted; deleting an empty workout leaves the week strip and Last workout unchanged.

### Progress dashboard ✅
The **Progress** tab (second of five: Today · Progress · Program · Exercises · Body) sums up training for a period. It reads only and writes nothing; every figure is worked out on opening.
- **Periods:** "This week" = Monday → today (line under the chips: "Since Monday"). "Last 4 weeks" = this week plus the 3 full Monday-to-Sunday weeks before it, up to today ("Since Mon 1 Dec"), not a rolling 28 days. A session belongs to a period by its date. The tab opens on **This week** every time its tab is tapped; the chosen period is kept when you come back from an exercise's history or from Past workouts.
- **Four tiles**, always shown (0 shows as 0): **days trained / goal** ("1 / 3"; the goal is the active program's weekly goal, default 3, × 4 for Last 4 weeks), counted with exactly the week strip's rule (`countsAsWorkout`: a day counts once when it has a workout with ≥ 3 logged sets, or all of them if fewer were planned), so "This week" always equals Today's "N / goal" pill; **sets logged** = every logged set in the period from every workout (short and still-open workouts included; skipped, cleared and unlogged sets don't count); **PRs** and **level-ups**, counted separately, one per exercise per workout, bests **at the time** (`findPrs`, the same as Past workouts and Exercise History; a level-up counts only as a level-up). A note under the tiles explains the days rule.
- **Exercise groups**, in the order **Progressing → Stalled → Holding**, each heading with its count and always shown (an empty group shows a quiet line). Listed: every exercise planned in the active program plus every exercise with a logged set in the period (swaps and old programs included; exercises no longer in the library are skipped), sorted by name. Each is judged by the engine (`getProgressionState`, unchanged) on every active-program day that plans it plus every still-existing day it was logged on in the last 4 weeks (the same days for both periods). Grouping: **Stalled** if any judged day is Plateau or Regression; otherwise **Progressing** if any judged day is Ready, or it has a PR or level-up in the period; otherwise **Holding**. Each row's second line gives the reason in Exercise History's words: "Plateau · Day B", "Performance dipped · Day A", "Ready to progress · Day A", "PR this week" / "Level-up in the last 4 weeks", "2 of 3 clean sessions · Day B", "No completed sessions yet · Day B" or "Not in your current program". Stalled rows look exactly like the others (no clay, no badge, no count in the tiles). Engine states are computed each time the screen is opened and reused while switching periods.
- **Sets per muscle group:** a bar list of the period's logged sets by each set's own exercise's primary muscle. All 7 muscles show, even at 0, highest first (ties and zeros in the usual order), with **Untagged** last, only when above 0 (sets from untagged or missing exercises), plus a note on how to tag them. Each row shows its number; bars are drawn relative to the largest count. The numbers add up to the sets-logged tile. A period with no logged set shows a short line instead of the bars.
- **Links:** tapping an exercise opens its Exercise History (in the Exercises tab, which lights up) with the back button reading **Progress**. A **Past workouts** row opens the list, also with back **Progress**.
- **Empty state:** when nothing has ever been logged, only the title, "Nothing to show yet." with a sentence on what will appear after the first workout, and the Past workouts row. If loading fails, a notice sheet says nothing was changed and the screen keeps a one-line message.
- No animation beyond the tab cross-fade.
**Acceptance:** "This week" days trained equals Today's week pill; sets logged equals the sum of the muscle bars; the PR and level-up counts match the pills in Past workouts for the same workouts; an exercise's group matches the states on its Exercise History for the judged days; the period switch never changes an exercise's engine state, only its PR part; with no logged set the screen shows the empty state, never a blank or broken chart; back from an exercise's history or Past workouts returns to Progress on the same period.

### Offline, phone-resident storage ✅
IndexedDB via Dexie; every record has a UUID and `modifiedAt`; no server, account or sync. A service worker caches the app so a cold load with no signal works.

---

## Supporting

### Today screen ✅
Program name, gear → Settings, a hero card with the suggested day (the one done longest ago or never) and **Start workout** (or **Resume workout** if one is open), the week strip, the last workout, a **Past workouts** row (always shown, also on the "no program" / "no days" screens; it opens the Past workouts list), a **"N exercises have no muscle group"** card while any exercise is untagged (not on the "no program" / "no days" screens; it opens a quick tagging sheet and disappears once everything is tagged; tagging changes only the exercise, never logged sets), other days (each opens a **preview sheet** with Start / Cancel), and a floating quick-timer button.

### Weekly streak ✅
Mon–Sun dots, "N / goal days" and "N weeks in a row at your goal". A **day** counts when it has a session with ≥ 3 logged sets (or all of them, if fewer were planned). Two sessions on one day count once. "Last workout" and the Progress tab's days-trained figure use the same rule. Progression and history still use every set.

### Body measurements ✅
Bodyweight + 5 measurements (Upper arm, Chest, Waist, Belly, Thigh — labels only; stored keys unchanged), one entry per calendar date (logging again edits it); range chips 1M / 3M / 6M / 1Y; bodyweight trend line with "▲/▼ x kg over …"; latest value per measurement with change vs the previous entry; history list, tap to edit or delete.

### Onboarding + 4 sample programs ✅
Shown only when there are zero programs: **Start with a sample**, **Paste my own plan** (import), or **Build my own**. Samples: 3-Day Full Body (recommended), 4-Day Push / Pull / Legs + Skill, 5-Day Body-part Split, 4-Day Pull / Push / Legs / Upper (advanced — the owner's routine). A sample loads everything at once, then a review screen offers "Looks good — start training" / "Edit before starting".
**Restore from the welcome screen:** below the three buttons, a quiet text button **Restore from a backup** opens the same file check and review page as Settings → Restore from a backup (same notices, same counts, same warning, same typed RESTORE), with a **Back** button that returns to the welcome screen. A cancelled pick or a refused file leaves the welcome screen as it was and writes nothing. After a restore the app reloads on the restored data (Today with its active program, or the welcome screen again if the file had no programs). It is not on the Add to Home Screen step; the welcome buttons show after Continue in the browser, and the Home Screen app goes straight to them.
**Add to Home Screen step:** on a phone browser (iPhone/iPad or Android) not opened from the Home Screen, an "Add Gym Tracker to your Home Screen" step shows before the welcome buttons. iPhone gets the numbered Share → Add to Home Screen → Add taps with the icons drawn; Android gets an **Install app** button that opens Chrome's install box when Chrome offers it, otherwise the ⋮ menu steps. **Continue in the browser** (with a note on where the data stays) goes on to the welcome buttons and is remembered for this visit only; nothing is written. Computers and the Home Screen app never see it. `?device=iphone` / `?device=android` forces a view for testing.
**Starter list:** a new phone (0 exercises, 0 programs) starts with 76 common exercises (52 weighted, 24 calisthenics with levels), each with a muscle group, added before the welcome screen shows. "Build my own" picks from them; a sample reuses the ones it shares (same name, mode and levels), so no movement appears twice. If adding them fails, the welcome screen still works (the error goes to the console only).

### Import a plan from text ✅
Paste a plan in the text format of `user-flows.md` Flow 6, review every line, save as a new active program. Rule-based, offline.
**Muscle groups:** each **new** exercise gets a suggested muscle from its name (an offline word list, `suggestMuscle` in `plan-import.js`; first match wins, and ambiguous names like a bare "press" get none). The review row shows `New · <Muscle>`, or `New · Pick muscle` when there's no suggestion. Tapping the row opens its sheet, where one tap on a Muscle chip changes it (one muscle per exercise name, across every day). "Pick muscle" is not a question: it never blocks Save, and the exercise saves untagged. An exercise that matches the library keeps its own muscle; import never changes it.
**Acceptance:** pasting the owner's real 4-day plan into a library that doesn't already have those ladders reads 31 lines with no question and 3 needing a decision (combo split, two "Light" weights). On a phone with the starter list, a name that matches a starter ladder without the imported "Bodyweight" level (e.g. Push-up, Plank, Hollow Hold, L-sit Hold, Hanging Leg Raise, Handstand Hold) also asks once per exercise which level to use; after answering and saving, Today shows "Muscle-up + Pull"; Weighted pull-up shows "4 × 5 @ +10 kg" with a 2:30 rest; an exercise already in the library (e.g. Back squat) is reused and keeps its history; no existing program, session or set is changed.

### Quick timer ✅
From the floating timer button on Today: an optional label, sets, hold time and rest time, then a hands-free hold → rest cycle with sound cues, "Stop early", and "Do another round" / "Back to Today" at the end. **Writes nothing** to the database.

### Sound cues ✅
Ticks in the last 3 seconds of a hold or rest, and a chime on level-up, via Web Audio. A toggle on the hold and quick-timer setup screens. It resets to on each visit. iPhone mutes it when the silent switch is on.

### Settings ✅
Reached from the gear on Today (sub-line "Your data lives only on this phone, in this app."):
- **Add to Home Screen** (its own "Home Screen" section above Backup, shown only in a phone browser, not in the Home Screen app or on a computer): opens a sheet with the same install steps as the first-run step (iPhone taps; Android Install app button or menu steps). On iPhone it also explains that the Home Screen app starts empty and how to move workouts there (download a full backup, then Restore from a backup on the Home Screen app's welcome screen), with a **Download a full backup** button. **Done** closes it. Nothing is written.
- **Download a full backup:** one JSON file of every table (`gym-tracker-backup-YYYY-MM-DD.json`), the file Restore reads back in. The same file Check my library's "1. Download a backup" makes.
- **Restore from a backup** (also on the welcome screen, see *Onboarding*): pick a JSON file from the phone. It is checked before anything is written: a file over 50 MB, not valid JSON, not from this app (`app`), from another version (`schema` isn't 1), missing a table, or with a record that has no text `id` is refused with a notice saying what was wrong and that nothing was changed. A valid file opens a **Restore a backup** review page: when it was saved, then the same counts for the file and for this phone (active program, programs, days, exercises, workouts, logged sets, measurements, ladder presets), and a warning that everything is replaced, not merged. When the phone has any data, **1. Back up this phone first** must be tapped before **2. Replace everything on this phone** unlocks (an empty phone gets a single **Restore this backup** button). A phone holding only the untouched starter list counts as empty: all 76 starter exercises exactly as added (name, mode, muscle and weight step or levels match; dates ignored) and nothing in any other table. Any edited, extra or deleted exercise, or any program, day, workout, set row, measurement or ladder preset, counts as data, so the phone backup is still required first. The final yes is a confirm sheet that requires typing RESTORE. The restore replaces all 7 tables in **one transaction**: if anything fails, nothing changes and a notice says so. Records are written exactly as saved (same ids and `modifiedAt`, so old workouts don't become resumable). On success a notice says it worked, then the app reloads.
- **Export data (CSV):** two files, sets and body measurements.
- **Check my library:** first shows how many exercises have no muscle group, with **Tag muscle groups** opening the same tagging sheet as the Today card (or "None — every exercise has a muscle group."). It also lists bodyweight exercises saved as Weighted and what converting them to ladders would change. To convert: download a full JSON backup first, then confirm. It only adds data and never removes reps/weight. Running it again changes nothing.
- **Erase all my data:** confirm sheet + type ERASE. If it fails, a notice says "Couldn't erase your data" and that nothing was erased (it's one all-or-nothing step).

### Program revision stub ✅
A disabled "Revise program — Coming later" card on the Program tab. The feature itself is a backlog idea.

---

## Won't have (binding scope boundaries)

- No server, backend or server-side database — the phone is the only source of truth.
- No sync or conflict resolution (UUIDs/`modifiedAt` keep it possible), no accounts, no multi-user, no social/sharing.
- No demo-video library, AI form-check, wearable sync or nutrition tracking.
- No auto-generated programming: the engine nudges, and only the owner's tap changes the program.
- No general goals system. No dark mode in this version.
- No AI inside the app; it stays offline (a "copy a prompt" helper is in the backlog).

## Non-functional requirements

1. **Survives being closed mid-workout:** every set write commits to IndexedDB immediately. Only timers are ephemeral.
2. **Works offline**, including a cold load (service worker, hosted URL).
3. **Logging friction:** ≤ 2 taps to log one weighted set.
4. **Loud dependencies:** every cross-module dependency is an explicit `import`; the app loads with **no console errors**.
5. **Phone-first quality floor** (360 px wide, ≥ 44 px tap targets, ≥ 48 px on the logging screen, WCAG AA text contrast, reduced-motion respected): see `design-spec.md` §7.
