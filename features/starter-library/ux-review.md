# UX review — starter-library

Read: CLAUDE.md, story.md, plan.md, docs/design-spec.md (§1, §4, §6 Onboarding and Supporting), mockups.html (Exercise library frame), exercises.js (`renderList`), ui.js (`confirmSheet`, `noticeSheet`), style.css (button styles, `.ex-new`), onboarding.js (welcome copy), and the existing notice and confirm wording across the app.

## Required changes (the builder must do these)

1. **Placement and style of the action (the plan leaves this to UX):** put it directly below "New exercise", always shown (also when the search finds nothing, and also when nothing is missing). Use `class="btn btn-soft"` and give it its own id (e.g. `id="ex-add-common"`). **No icon.** — Plan step: 3 — Why: design-spec §4 makes Soft the secondary button next to a Primary. A second "+" would make two stacked buttons look like the same action. `.btn + .btn` already gives the 10px gap, so no new CSS is needed. Ghost isn't used here because the welcome screen uses Ghost for equal-weight choices, and this action is clearly secondary. A text button would need new centring CSS.
2. **Catch a failure in the count as well, not just in the add.** Put `countMissingStarterExercises()` inside the try/catch too. On failure: `console.error` and the "Couldn't check your library" notice (see Wording). — Plan step: 3 — Why: CLAUDE.md says errors use `noticeSheet` with the detail in the console. Without this, a failed read would leave the tap doing nothing at all.
3. **If the add returns 0** (for example another browser tab added them between the confirm and the add), show the "Nothing to add" notice, not "Added 0 exercises". — Plan step: 3 — Why: "Added 0 exercises" reads like an error. The plan already says to use the returned count. This covers the case where that count is 0.
4. **Reset the "run in progress" flag in a `finally`**, so it's cleared on Cancel, on closing the sheet by backdrop, swipe or Escape, on the nothing-missing path and on failure. — Plan step: 3 — Why: if the flag stays set, the button stops working until the page is reloaded. To a user that looks like a broken button.
5. **Re-render before the success notice opens, and keep the scroll position.** The plan already says `renderList()` and then the notice. Don't call `window.scrollTo` and don't change the search or filter. The button sits at the bottom of a 74-row list, so jumping to the top would hide the notice's context. — Plan step: 3 — Why: real usability. The user should close the notice and still be where they tapped.

## Optional suggestions (the builder ignores these unless the owner says yes)

1. **Search could also match level names.** Many movements people search for live only as a level inside a ladder: "pike push-up", "diamond", "archer", "ring dip", "toes-to-bar", "knee raise", "tuck planche", "Australian row". Today search matches the exercise name only, so "pike" finds nothing and a friend may create a duplicate "Pike Push-up". This is a bigger change (search in Exercises, the day-editor picker and Swap), so it would be a backlog Idea, not part of this feature. — Why: it's the most likely way a friend makes a near-duplicate.
2. **"No exercises match." → pre-fill "New exercise" with the search text.** When a search finds nothing, tapping New exercise could start with that text as the name. — Why: it saves typing one-handed. It's a separate small change.
3. **Starter list, seen as a user (all optional; changing a starred row also changes `seed.js`):**
   - *Names people search for that won't be found:* "Military press" or "Shoulder press" (search "shoulder" finds Dumbbell Shoulder Press, but not Overhead Press), "Lunge" (fine: it finds Walking Lunge), "Australian pull-up" (it's Inverted Row), "Sit-up" or "Crunch" (it finds only Cable Crunch), "RDL" (Romanian Deadlift). Acceptable for 74 rows. A one-line hint in the friend instructions ("search part of the name, e.g. 'press'") covers most of it.
   - *Possible gaps friends will notice:* a plain bodyweight **Squat** and **Lunge** for home training (Pistol Squat's first level is "Bodyweight squat", but nobody searches "pistol" for that), **Glute Bridge**, **Hip Adduction** (Hip Abduction is there), **Machine Shoulder Press**, **Smith Machine Squat**, **Burpee**. Add only if the owner wants. The list is meant to stay short.
   - *Muscle tags a gym-goer might question:* Deadlift → Legs (many expect Back) and Face Pull → Back (many expect Shoulders). Both follow existing rules or samples. Fine to keep. They're editable.
   - *Level names:* "Pike" on Handstand Push-up could read "Pike push-up" so the chip is clear on its own. Dead Hang's "Active" could be "Active hang". Taste only.
   - *Spelling:* the list uses Title Case with a lowercase part after the hyphen (Push-up, Chin-up, L-sit Hold). It's consistent, so keep it.
4. **Friend instructions (outside the app):** one line saying the library already has about 75 common exercises, and that a weighted pull-up should be written "Weighted pull-up" in a pasted plan (see plan Risks). — Why: it prevents the most surprising import result.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. Nothing changes during a workout. Building a day gets faster (pick instead of type).
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok with required change 1 (Soft secondary button, no icon, existing spacing). Confirm is not danger (nothing is lost), so the forest confirm and soft Cancel are correct.
- Empty, error and offline states covered: ok with required changes 2–4. Nothing missing → notice. Add fails → notice. Count fails → notice. Returned 0 → notice. Offline: the new file is cached (Step 2). A first-open failure is silent by design (plan Question 7, agreed). The library then shows the existing empty state and the button is the fallback.
- Reduced-motion respected for any animation: ok. No new animation. Sheets already respect it.
- Wording is plain and matches existing labels: ok. It uses the app's existing pattern: "Couldn't …" + "Nothing was changed." and `plural()` for counts.

**Welcome screen:** no change. I agree with the lead. The welcome line is about logging and nudges, and a new user meets the library at the moment it matters (the day-editor picker and the Exercises tab, whose header already says "74 exercises in your library"). Adding a mention would make the first screen longer for no gain. No other screen needs new copy.

## Wording

Use `plural()` from `util.js` for every count, so 1 reads singular and anything else plural. `{N}` below = the number.

**Exercises tab button** (below "New exercise"):
- Label: `Add common exercises`
- Helper line under it: **none**. The confirm explains everything, and a permanent note would sit under 74 rows for an action most people use once.

**Confirm sheet** (`confirmSheet`, not danger), with `N` = `countMissingStarterExercises()`:
- title: `` `Add ${plural(N, 'common exercise')}?` `` → "Add 3 common exercises?" / "Add 1 common exercise?"
- message: `Exercises you already have are skipped (capitals and punctuation don't matter, but a different spelling counts as new). Nothing you already have is changed, and your workouts and history aren't touched.`
- confirmLabel: `` `Add ${plural(N, 'exercise')}` `` → "Add 3 exercises" / "Add 1 exercise"
- cancelLabel: `Cancel`

**Nothing missing** (`noticeSheet`, on count 0 and on a returned 0):
- title: `Nothing to add`
- message: `Your library already has every common exercise. Nothing was changed.`

**Success** (`noticeSheet`, `A` = the number returned by `addMissingStarterExercises()`, only when A ≥ 1):
- title: `` `Added ${plural(A, 'exercise')}` `` → "Added 3 exercises" / "Added 1 exercise"
- message: `They're in your library now, ready to add to a day. Nothing else was changed.`

**Add failed** (`noticeSheet`):
- title: `Couldn't add the exercises`
- message: `Nothing was added. Your library is exactly as it was. Please try again.`

**Count failed** (`noticeSheet`, required change 2):
- title: `Couldn't check your library`
- message: `Nothing was changed. Please try again.`

**design-spec.md §6 "Exercise library" bullet (for the builder's doc update, suggested text):** "… list with a **mode icon** per row, then **New exercise** (primary) and **Add common exercises** (soft, no icon), always shown. The whole row opens the exercise's detail/history; no delete on the list."

## Questions / blockers
1. **Show which names will be added in the confirm.** On the owner's phone the real risk is near-duplicates (plan Question 8). Seeing the names before confirming lets the owner spot "Incline Dumbbell Press" next to his own "Incline DB Press" and cancel. This needs the Step 2 helper to also return the missing names (e.g. `listMissingStarterExercises()` returning names, with the count = its length), which changes a function the plan names. — Recommendation: yes. It's display only, in the same two files and steps, with no data change. Wording if approved: add a second sentence at the start of the message, `` `${names}.` ``, where `names` = all names joined with ", " when N ≤ 10, otherwise the first 8 + `` ` and ${N - 8} more` ``. The rest of the message stays as above. If not approved, use the confirm exactly as written in Wording. — Safe default: yes (reversible, no data). If the lead counts this as a real plan change, it's a hard stop: ask the owner at Gate 1, and build the plain confirm meanwhile.
