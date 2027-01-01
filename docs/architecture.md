# Architecture — Personal Gym Tracker

How the code is shaped today, and the rules every change must follow. What's *planned* lives in `backlog.md`; this file describes only what exists.

## App structure

Plain static site, **no build step**. `index.html` is a single shell holding every screen as a hidden `<section class="screen">`, plus a fixed bottom tab bar. Logic lives in **native ES modules** (`<script type="module">`), loaded by explicit `import`, never by global load order.

### File layout

```
index.html              shell: 9 hidden <section>s + tab bar; loads router.js and sw-register.js; sets the CSP
style.css               all styling (tokens, components, motion) — see design-spec.md
manifest.json           Home Screen app metadata: name "Gym Tracker", icons, full-screen (standalone) display, colours
icons/                  Home Screen icons (192, 512, maskable 512, apple-touch-icon 180), made from the welcome mark
sw.js                   service worker: caches the app shell for cold offline loads
sw-register.js          registers sw.js?v=<CACHE_VERSION> (own file so the CSP needs no inline script)
version.js              the one place for the version: VERSION_LABEL (Settings line) + CACHE_VERSION (names the cache)
lib/dexie.mjs           Dexie, ES-module build — the only third-party code
lib/fonts/              self-hosted Fraunces + Inter (variable woff2)

— core —
db.js                   the Dexie `db`, the schema, and all shared read/write helpers; pure helpers on
                        data already loaded (groupSetsBySession, findOpenSession, lastSessionForWorkout)
                        and updateSets (several sets in one transaction, for carry-forward);
                        changeExerciseMode (saves a new mode and gives the exercise's entries in
                        every day the new mode's starting target, one transaction, refused while
                        the exercise has any set row); changeExerciseLevels (a same-mode ladder or
                        hold edit: saves the exercise, renames or moves the days' target levels, and
                        renames the level in past sessions and sets without bumping modifiedAt, one
                        transaction, refused if the mode differs)
util.js                 constants (MUSCLES, MODES, WEIGHT_INCREMENTS, QUALITIES, DEFAULT_REST_MS,
                        DIAL_CIRCUMFERENCE) + isUntagged + pure helpers: ids/dates (newId, now,
                        dateString: the only date formatter, todayString calls it; humanDate…), typed
                        numbers (parseNumber: comma-aware, null when blank or unreadable), the "m:ss"
                        clock (formatClock), starting target per mode (startingTarget: the day
                        editor's Add exercise and a mode change), target/set text (targetText,
                        restText, formatSet, formatSetsSummary, isAddedLoad), set ranking
                        (compareSets, bestSet, setScore, isLevelUp, rungPos, findPrs: PRs at the
                        time per session, used by Exercise History, Past workouts and Progress),
                        workout totals (workoutTotals: kg,
                        bodyweight reps, seconds held; the summary and Today's Last workout), session
                        comparison (compareSessions: mirrors the engine's sessionPerformance in
                        progression-rules.js, keep the two in step), session blocks (buildChunks,
                        mainItemIndex, targetRepsFor), escapeHtml
ui.js                   shared UI: line icons, bottom sheet (openSheet), confirmSheet, noticeSheet,
                        mode icons, motion helpers (replayAnimation, countUp, prefersReducedMotion),
                        the trend line (sparklineSvg: Body and Exercise History), the Past workouts
                        link card (pastWorkoutsCardHtml: Today and Progress), file downloads
                        (downloadFile: backup and CSV) and copy to the clipboard or show a Copy it by
                        hand sheet (copyTextOrShow: Copy my plan as text and Copy instructions for an
                        AI chat; call it straight from the tap, no await first)
router.js               entry point: opens the DB, shows onboarding or Today (on a phone with 0
                        programs and 0 exercises it first adds the starter list,
                        addStarterLibraryIfNewPhone), switches tabs, opens full-screen views
                        (session, quick timer, settings, past workouts)
progression.js          the progression engine's loader: getProgressionState() reads an exercise's sessions
                        and sets from Dexie and hands them to the rules; + applyProgression()
progression-rules.js    the progression engine's rules, pure: judgeProgression, READY_STREAK,
                        PLATEAU_SESSIONS (no DB, no DOM; also run by engine-test.html, and called
                        directly by progress-screen.js with data it already loaded)
progress.js             weekly consistency + "last workout" figures for Today, worked out on data already
                        loaded: MIN_SETS and countsAsWorkout (the ≥ 3 logged sets rule, also used by
                        Past workouts), loggedSessionsFrom (the counting sessions), getWeekProgress
                        (logged, goal), getLastWorkout(logged, setsBySession), periodStart (the Monday
                        that starts a 1- or 4-week period), countTrainedDays(logged, from) (days
                        trained since a date, same rule as the week strip; used by Progress) and
                        compareNewestFirst (the one newest-first order: date, then last activity over
                        all the workout's sets; Today's Last workout, Past workouts and the summary)
sound.js                Web Audio countdown ticks + level-up chime; on/off toggle (saved on the phone, localStorage)

— screens (one render<Screen>Screen() each) —
home.js                 Today tab
progress-screen.js      Progress tab: period figures, exercise groups from the engine, muscle bars; reads only
programs.js             Program tab (overview with copy the plan as text, the Other programs list + Make active,
                        create-program form; hosts import + day editor)
workouts.js             day editor — sub-view of Program
exercises.js            Exercises tab (library list, add/edit form; hosts history)
exercise-history.js     exercise detail + history — sub-view of Exercises; edits sets via set-editor.js
body.js                 Body tab (measurements)
session.js              live logging session, skill-hold auto-cycle, rest bar, level-up, summary, first-workout hint
quick-timer.js          standalone interval timer (writes nothing)
settings.js             Settings (Add to Home Screen sheet on a phone browser, full backup, Restore from a
                        backup via restore.js, CSV export, library check, erase all)
past-workouts.js        Past workouts list + workout detail (markers, PR pills, delete an empty
                        workout); full-screen view opened by router.js; edits sets via set-editor.js
onboarding.js           first-run Add to Home Screen step (phone browser only), welcome (with Restore from a
                        backup via restore.js), sample picker, review
plan-import-screen.js   import-from-text paste + review screens (Program tab and onboarding)

— data helpers without a screen —
seed.js                 the 4 sample programs + loadSampleProgram()
starter-exercises.js    the 76-exercise starter list + addStarterLibraryIfNewPhone (0 exercises and 0
                        programs), listMissingStarterExercises, addMissingStarterExercises (name match
                        by normalizeName; only adds), isUntouchedStarterLibrary (pure: is a library
                        exactly this list as added? content compared, dates ignored). Names shared
                        with seed.js must stay identical
presets.js              ladder presets (list / save)
export.js               CSV export (two files: sets, body metrics)
backup.js               the JSON backup file: BACKUP_TABLES, downloadFullBackup, readBackupFile (checks a
                        picked file), countBackupData / countPhoneData (the restore review's counts;
                        countPhoneData also says onlyStarterList: only the untouched starter list and
                        every other table empty, so restore needs no phone backup first), keepDataOnPhone / isDataKept
                        (asks the browser to keep the data; Settings' storage line)
library-check.js        Settings → Check my library: preview + calisthenics conversion
plan-import.js          pure text ↔ plan: parser (parsePlan), writer (planToText, the same format back; keep
                        the two in step), suggestMuscle word list, FORMAT_EXAMPLE, and the AI chat
                        instructions AI_PROMPT with their example AI_PROMPT_EXAMPLE (the same format
                        for an AI; keep the prompt, parsePlan and planToText in step) (no DB, no DOM)
muscle-tagging.js       shared Tag muscle groups sheet: untagged list + quick tagging (used by Today
                        and Settings → Check my library; writes only an exercise's muscles)
install-guide.js        Add to Home Screen helper: phone type (installPlatform, ?device=iphone|android dev
                        switch), isStandalone, shouldOfferInstall, Chrome's saved install prompt
                        (canPromptInstall, promptInstall, onInstallStateChange; listeners at module top
                        level) and the shared install steps (renderInstallInstructions, installStepsHtml,
                        installButtonHtml, wireInstallButton) used by onboarding.js and settings.js; writes nothing
set-editor.js           shared Edit set page (renderSetEditor): edit, mark skipped / not skipped, Clear
                        set; renders into the caller's section (Exercise History, Past workouts); its
                        writes don't bump modifiedAt
restore.js              shared Restore a backup page (openRestorePicker): file picker, file check notices,
                        review with the phone-backup unlock, typed RESTORE → replaceAllData; renders into
                        the caller's section (Settings, and the welcome screen in onboarding.js)

— dev / reference (not loaded by the app) —
plan-import-test.html   dev check page: runs plan-import.js against sample text, plus a round-trip check
plan-export-test.js     (planToText → parsePlan on a made-up program in memory, PASS/FAIL per line; never
                        loads db.js or Dexie)
plan-prompt-test.js     the Prompt example check on plan-import-test.html: reads AI_PROMPT_EXAMPLE and 4
                        extra lines with parsePlan, PASS/FAIL per line against what the prompt promises,
                        checks the prompt holds the example and ends with "MY PLAN:", shows the whole
                        prompt (never loads db.js or Dexie)
engine-test.html        dev check page: runs every progression-engine.md §7 scenario through
engine-test.js          progression-rules.js with in-memory data (never loads db.js or Dexie);
engine-test-scenarios.js  the scenarios as data; ?show-fail adds one deliberate FAIL row
mockups.html            original visual mockups
docs/                   these documents (architecture-explainer.html = plain-language explainer for the owner)
```

### Screens and navigation

`index.html` has nine sections: five tabs (`today`, `progress`, `program`, `exercises`, `body`) and four full-screen views (`onboarding`, `session`, `settings`, `past-workouts`). The **quick timer reuses the `session` section** (it is never open at the same time as a workout). The tab bar is hidden during onboarding (including the New program form reached from Build my own, whose Cancel brings the welcome screen back through `router.js` `showWelcome`; `openCreateForm({ onCancel, onCreated })` in `programs.js`), the session and the quick timer; it stays visible on Settings and Past workouts, and tapping a tab leaves them.

- `router.js` is the only module that moves between tabs and full-screen views. It passes callbacks (e.g. `onStartWorkout`, `onSettings`, `onPastWorkouts`) into the screens. **Main tab modules never import each other.**
- **Past workouts** is opened from Today or Progress with `openPastWorkouts(backTo)` in `router.js` (`'today'` / `'progress'`). Its back button is labelled with the opener's tab name (`renderPastWorkoutsScreen(onBack, backLabel)`) and returns there with `showScreen(backTo, { keepPeriod: true })`, so Progress keeps its selected period (Today ignores it).
- **Progress → Exercise History:** Exercise History is a sub-view of the Exercises tab, so Progress can't open it itself. `progress-screen.js` calls its `onOpenExercise(id)` callback; the router calls `openExerciseHistory(id, { backLabel: 'Progress', onBack })` in `exercises.js` (it only sets that tab's state and resets Exercise History's view state with `resetExerciseHistory()`), then `showScreen('exercises')`. The Exercises tab lights up, the history's back button reads "Progress" (`renderExerciseHistoryScreen(exerciseId, onBack, onEdit, backLabel)`), and back returns to Progress with `keepPeriod`. Tab taps pass `{ fromTab: true }`: tapping the Exercises tab while a Progress-opened history shows returns to the library list (a history opened from the library stays open). Opening an exercise from the library, or deleting one, clears the Progress return.
- **Progress period memory:** `progress-screen.js` keeps the period in a module `let`; it resets to "This week" on every render without `keepPeriod` (a tab tap). Progress reads sessions, sets, exercises and days once per opening (`cachedData`) and feeds the engine's judging code, `judgeProgression` in `progression-rules.js`, straight from that data: for each exercise and day it builds in memory the same input `getProgressionState` would read from Dexie. The data and the engine states (`cachedStates`) are emptied on every `renderProgressScreen` call (also a return with `keepPeriod`) and reused while switching periods, so a period switch doesn't read again.
- **Sub-views are nested** inside their parent tab: `programs.js` renders `workouts.js` (day editor) and `plan-import-screen.js`. `exercises.js` renders `exercise-history.js`. Onboarding also renders `plan-import-screen.js` into its own section.
- **Shared page:** `set-editor.js` (`renderSetEditor({ section, setId, backLabel, onDone })`) is the Edit set page. Exercise History and Past workouts both render it into their own section; `onDone` returns to the caller's view. `restore.js` (`openRestorePicker({ section, backLabel, onBack })`) is the Restore a backup page: the caller calls it straight from the tap (no `await` first, or a phone won't open the file picker); a cancelled pick or a refused file leaves the caller's screen as it was, a valid file draws the review into the caller's section, and its back button calls `onBack`. Settings (back "Settings") and the onboarding welcome screen (back "Back", which redraws the welcome buttons) use it.
- There is no history/back-stack. Back buttons are plain buttons that re-render the parent view.

**Pattern per screen module:** it exports one `render<Screen>Screen()` that owns its `<section>`, does its own Dexie reads/writes through `db.js` helpers, builds its DOM from template strings, and re-attaches its listeners.

### Why ES modules

The previous version made everything a global and relied on script order, so a broken dependency failed **silently**. Here every cross-file dependency is an explicit `import`, so a missing one is a **loud error** in the console.

## State management

No state library, no central store.

1. **Persistent — IndexedDB is the only source of truth.** Every meaningful action writes to Dexie immediately, then the screen re-renders by re-reading. Nothing is held for a later "save all", which is why closing the app mid-workout loses nothing.
   - **One deliberate exception:** the plan-import review keeps its draft in memory and writes nothing until **Save** (`plan-import-screen.js`). No workout data is involved; a lost draft costs a re-paste.
2. **Ephemeral UI state — module-scoped `let` per screen** (open row, selected filter, timer running, rest-bar end time, which exercise is shown). Not persisted; a reload resets it.
   - **Data kept in memory for reading only**, always re-read after a write: Progress keeps its loaded data while switching periods (above). Exercise History keeps its loaded page only for opening and closing a past session row; every other action re-reads. The workout screen keeps each exercise's "Last time" (`lastTimeCache` in `session.js`) while it's open, emptied on every opening (it only depends on other workouts' sets, which can't change while the workout screen is open). The Exercises search and the day editor's picker filter the library already read, letter by letter. Today reads all sessions and all sets once per opening and works them out in memory.
   - The app uses **no `sessionStorage`**, and `localStorage` for **one value only**: the sound on/off choice (key `gym-tracker-sound`, `'on'` / `'off'`, read and written in `sound.js`; missing means on). It's a phone preference, not workout data, so it isn't in Dexie, isn't in a backup or restore and isn't reset by Erase all; if the browser refuses storage (e.g. private browsing) the toggle still works for that visit. Nothing else may use `localStorage` without the owner's yes. Onboarding's "Continue in the browser" choice (`continuedInBrowser` in `onboarding.js`): the Add to Home Screen step can show again after a reload, until a program exists. So is the first-workout hint's "Got it" (`firstWorkoutHintDismissed` in `session.js`): it hides the hint until a reload. Whether the hint shows at all is read from the data each time a workout opens (`hasAnyLoggedSet` in `db.js`), never stored.

**Render pattern:** wipe and rebuild the section's `innerHTML`, then re-attach listeners. No diffing — the data is tiny, simple over performant.

**Derived, never stored:** progression state, "is this session still open", weekly counts, PRs and "last time" are all computed from the log every time they're shown.

## Where data lives

Entirely local: IndexedDB via Dexie (database name `gymTracker`, schema version 1 — see `data-model.md`). No server, no API, no network call for any feature. If a task seems to need a server, stop and ask.

**Keeping the data:** each time the app opens with at least one program (and right after Build my own's Create program), `keepDataOnPhone` in `backup.js` asks the browser to keep the data for good (`navigator.storage.persist()`, only when not already granted). Browsers decide by themselves, usually silently; a refusal changes nothing (console only). Safari can otherwise clear a browser tab's data after 7 days without a visit; the Home Screen app is not cleared that way.

Every record's `id` (UUID) + `modifiedAt` exist so a future sync layer *could* be added — **sync is not built**.

Files leave the device only when the owner taps a download: CSV export (two `.csv` files) and the JSON backup (Settings → Download a full backup, the restore review's "Back up this phone first", and Library check). A backup file comes back in only when the owner picks one with Restore from a backup (in Settings, or on the welcome screen); it is read from the phone with the file picker, still with no network.

## Rules every change must follow

- **Explicit imports only.** No globals, no `typeof fn === 'function'` guards.
- **Write straight to Dexie, then re-read** (exception above).
- **Never delete a Set row from a session.** `buildChunks()` matches a session's sets to its `targetsSnapshot` by **counting** them in `order`. A missing row shifts every later set into the wrong exercise. To remove a set's content, blank it and mark it skipped. Clear set on the shared edit page does exactly this. **One exception:** `deleteEmptySession` in `db.js` removes a whole session with all its set rows, and only when none of its sets is logged (it checks this itself, in one transaction); nothing can shift because the whole session goes. Apart from it, only two whole-database actions remove set rows: "Erase all my data" (`eraseAllData`) and Restore from a backup (`replaceAllData`, which replaces every table with the file's records in one transaction).
- **No `alert()` / `confirm()`.** Use `noticeSheet` for errors (technical detail to `console.error` only) and `confirmSheet` for confirmations. Destructive confirms say what will be lost; erase-all also requires typing ERASE, and restore typing RESTORE.
- **Wrap writes the user triggers** in try/catch and show a `noticeSheet` that says what did or didn't change.
- **Reuse `util.js` and `ui.js`** rather than writing parallel helpers.
- **Styling lives in `style.css`.** A `style="…"` attribute is allowed only for a value worked out while the app runs, never for fixed styling. Three do this on purpose: the level-up particles' direction, colour and delay (`session.js`), the PR rows' slide-in order (`session.js`), and each muscle bar's length (`progress-screen.js`).
- **Security rule (Content-Security-Policy, in `index.html`):** `default-src 'self'`; scripts from this site only and never inline (no `<script>` blocks, no `on…=""` attributes); styles may be inline; images from self or `data:`; no outside connections. So: no CDNs, no external fonts or APIs. New scripts get their own `.js` file.
- **Offline cache:** every file the app loads must be listed in `SHELL_FILES` in `sw.js`, and the version bumped whenever that list changes. A missing file breaks the app offline.
- **Version (one place):** `version.js` holds `VERSION_LABEL` (the line at the bottom of Settings, e.g. "Beta · 1 Jan 2027") and `CACHE_VERSION` (currently 17). `sw-register.js` registers `sw.js?v=<CACHE_VERSION>` and `sw.js` names its cache `gym-tracker-v<that number>`, so changing `CACHE_VERSION` is the cache bump; `CACHE_NAME` in `sw.js` is never edited by hand. Bump it, and update the label, for every release friends should pick up.

## Offline

All data access is IndexedDB, so the app runs offline once loaded. `sw.js` closes the cold-load gap:
- **Install:** caches every file in `SHELL_FILES`, then activates immediately.
- **Activate:** deletes caches with any other name.
- **Fetch (GET only):** serves the cached copy first and refreshes it from the network in the background. Consequence: **after a deploy, a change shows on the second load**, not the first.

It needs a hosted `https://` URL — `file://` blocks service workers. Locally, serve the folder (`python3 -m http.server`). **Deploy:** the app is hosted on **GitHub Pages** from the `gym-tracker` repo (`origin`); pushing to `main` publishes it. Pushing = going live, so it needs the owner's yes.

## Version control

Commit after each confirmed step with a clear message. `.gitignore` excludes `.DS_Store`, `.env` and `.env.*`. A `.env` is never read, printed or committed; the app has no build step and no secrets.
