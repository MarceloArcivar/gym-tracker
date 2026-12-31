# Plan — home-screen-install

Data model change: no. No Dexie bump, no migration, nothing written or rewritten. The guide writes nothing to Dexie, `localStorage` or `sessionStorage`. "Continue in the browser" is remembered in a module `let` only (see Question 1).
App code files touched: 7. New `install-guide.js`; changed `onboarding.js`, `settings.js`, `ui.js`, `style.css`, `index.html`, `manifest.json`. `router.js` is **not** changed (see Step 2 for why).
Other files touched: 4 new PNGs in `icons/` (made and placed by the **lead**, not the builder), `sw.js` (`SHELL_FILES` + `CACHE_NAME` bumps), `CLAUDE.md`, `docs/open-questions.md`, `docs/architecture.md`, `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/BUILD-SPEC.md`, `docs/backlog.md`.
Mid-build check: none. Nothing touches the engine or stored data. One limit to note: a real phone can only be tested on the live site (see Risks and Question 4).
Screen changes: yes. There's a new first-run step on phones, a new Settings card and sheet, and a Home Screen icon.

## What and why (plain language, 3–6 lines)
Friends will open the link on their phone. Before they set anything up, the app shows one extra step that explains how to put Gym Tracker on the Home Screen: on iPhone, the exact Share → Add to Home Screen taps; on Android, an Install app button. There is always a way to skip and carry on in the browser. The step has to come first because on iPhone the Home Screen app keeps its own separate data, so anything set up in Safari would not come along. The app also gets a proper forest-green icon and opens full screen with its name. Settings gets a way to see the instructions again. Computers never see any of this.

## Files to change
- `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-maskable-512.png`, `icons/apple-touch-icon.png` (180×180). New. **The lead** makes them from the welcome screen's mark (the SVG in `renderWelcome` in `onboarding.js`: the ring plus upward arrow, light `#F3F1E9` on forest `#2E4034`, full-bleed square, the OS rounds the corners). The maskable icon keeps the mark inside the centre safe zone (about the middle 60%). The builder can't make PNGs.
- `manifest.json`: add `"icons"` (192 and 512 with purpose `any`, the maskable 512 with purpose `maskable`), `"scope": "./"` and `"id": "./index.html"`. That `id` is the same as today's default (the `start_url`), so the app's identity doesn't change. Keep `name`, `short_name`, `display: standalone` and the colours.
- `index.html`: in `<head>`, after `<link rel="manifest" …>`, add `<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">`, `apple-mobile-web-app-capable` = yes, `mobile-web-app-capable` = yes, `apple-mobile-web-app-title` = "Gym Tracker" and `apple-mobile-web-app-status-bar-style` = `default`. These are plain meta and link tags with no script, so the CSP (`img-src 'self' data:`) already allows the icons and the CSP line itself is untouched.
- `sw.js`: add the four icon files and `./install-guide.js` to `SHELL_FILES` (`./manifest.json` is already there) and bump `CACHE_NAME` from `gym-tracker-v11`.
- `install-guide.js` (new, helper module with no screen). It covers:
  - Detection. Running from the Home Screen = `matchMedia('(display-mode: standalone)').matches` or `navigator.standalone === true`. iPhone/iPad = iPhone/iPad/iPod in the user agent, or "Macintosh" with `navigator.maxTouchPoints > 1` (iPadOS). Android = "Android" in the user agent. Anything else counts as a computer. It exports something like `installPlatform()` → `'ios' | 'android' | null` (null on computers) and `isStandalone()`, plus `shouldOfferInstall()` = a platform was found and the app isn't standalone.
  - Install prompt. At **module top level** it listens for `beforeinstallprompt`: it calls `preventDefault()`, keeps the event, and tells anyone subscribed. It also listens for `appinstalled` and sets an "installed this visit" flag. It exports `canPromptInstall()`, `promptInstall()` (shows the saved prompt and resolves with the outcome; the saved event is used up either way) and a small `onInstallStateChange(callback)` (returns an unsubscribe), so a step already on screen can redraw when the prompt arrives late or after an install.
  - Shared instructions. It exports one function that renders the platform's instructions into a given container and wires the Install app button. Onboarding's full screen and the Settings sheet both use it, so the wording lives in one place. It imports `icon` from `ui.js`.
  - Optional dev switch (Question 4). `?device=iphone` / `?device=android` in the URL forces the platform so the owner can test on the computer. Standalone detection still applies.
- `ui.js`: add a `share` path (a square with an upward arrow, like the iOS Share glyph) and an `addSquare` path (a rounded square with a plus, like the iOS "Add to Home Screen" row) to `PATHS`, so the steps can draw the icons the person will look for. Nothing else changes.
- `onboarding.js`: a new step `'install'` that shows before `'welcome'` when `shouldOfferInstall()` is true and the person hasn't chosen to continue in this visit (a module `let`). It has the app mark, a title, the platform's instructions from `install-guide.js`, and always a "Continue in the browser" action with a short note (wording by UX, see Risks). Continuing goes to `renderWelcome`. While the step is on screen it subscribes to `onInstallStateChange` and redraws, and it unsubscribes when it leaves.
- `settings.js`: a new card, shown only when `shouldOfferInstall()` is true (so hidden in the Home Screen app and on computers). It opens an `openSheet` with the same instructions. On iPhone, the sheet must also say that the Home Screen app starts empty and that the person moves data with Download a full backup → Restore from a backup (Question 3).
- `style.css`: styles for the install step (reusing the `.welcome` layout and the `.mark`) and for the numbered step rows with inline icons. Fixed styling only, no `style="…"` attributes.

## Steps

### Step 1 — Icon, manifest and Home Screen tags
- Files: lead places `icons/*.png` first; builder: `manifest.json`, `index.html`, `sw.js` (other file). Docs: `docs/architecture.md`.
- What to do:
  - The **lead** creates the four PNGs and puts them in `icons/` before the builder runs. The builder checks that the four files exist, and stops and reports if any is missing.
  - `manifest.json`: add `icons`, `scope` and `id` as in *Files to change*.
  - `index.html`: add the apple-touch-icon link and the four meta tags after `<link rel="manifest" href="./manifest.json">`. Keep `<meta name="theme-color" …>`.
  - `sw.js`: add the four `./icons/…png` paths to `SHELL_FILES` and bump `CACHE_NAME` to `gym-tracker-v12`.
  - `docs/architecture.md`: change the file-layout line `manifest.json           bookmark metadata (installing is not a goal)` so it describes the Home Screen app name, icons and full-screen display. Add an `icons/` line. Update "currently `gym-tracker-v11`" under *Rules every change must follow*.
- How the owner tests it:
  1. In the project folder, run `python3 -m http.server` and open http://localhost:8000 in **Chrome on the computer**. Reload twice.
  2. Open http://localhost:8000/icons/icon-512.png. You should see the forest-green square with the light ring and arrow.
  3. Back on http://localhost:8000, the right end of Chrome's address bar should show an "Install" icon (a small screen with a down arrow). Its tooltip names "Gym Tracker". You don't need to install it.
  4. The app looks and works exactly as before.

### Step 2 — The install helper and the Share icon (no visible change yet)
- Files: `install-guide.js` (new), `ui.js`, `sw.js` (other file).
- What to do:
  - Create `install-guide.js` as described in *Files to change*. The `beforeinstallprompt` and `appinstalled` listeners must be at module top level. Chrome fires the prompt event once, shortly after load. `onboarding.js` (Step 3) and `settings.js` (Step 4) import this module, and `router.js` imports both of them statically, so the module runs before `db.open()` resolves. That is early enough, and it's why `router.js` needn't change. Say so in a one-line comment, because the ordering isn't obvious.
  - The instruction renderer's content per platform (UX writes the words):
    - iPhone/iPad: the numbered taps Share (draw the `share` icon) → "Add to Home Screen" (draw `addSquare`) → Add. It also tells the person to open the app from the new icon.
    - Android when `canPromptInstall()`: an **Install app** button that calls `promptInstall()` and redraws afterwards.
    - Android without the prompt (not offered yet, dismissed or other browser): the menu steps, browser menu (⋮) → "Install app" / "Add to Home screen".
    - After `appinstalled` this visit: a short "installed, open it from your Home Screen" state.
    - If `promptInstall()` fails: `console.error` plus a `noticeSheet`. No `alert()`.
  - `ui.js`: add the `share` and `addSquare` paths to `PATHS`.
  - `sw.js`: add `./install-guide.js` to `SHELL_FILES` and bump `CACHE_NAME` to `gym-tracker-v13`.
- How the owner tests it: reload http://localhost:8000 twice. The app opens and works as before. Optional: the browser console (View → Developer → JavaScript Console) shows no red errors.

### Step 3 — The first-run Add to Home Screen step
- Files: `onboarding.js`, `style.css`. Docs: `docs/user-flows.md` Flow 5, `docs/design-spec.md` *Onboarding (Flow 5)*, `docs/requirements.md` *Onboarding + 4 sample programs*.
- What to do:
  - In `onboarding.js`, add `'install'` to the step comment `// 'welcome' | 'pick' | 'review' | 'import'` and a module `let` for "chose to continue in the browser". In `renderOnboardingScreen`, when the step is `'welcome'`, `shouldOfferInstall()` is true and the person hasn't continued yet, render the install step instead of `renderWelcome`.
  - The install step's layout follows the welcome screen: the same `.mark` SVG, a Fraunces title, a short line on why (it opens like an app and keeps the data safe), the platform instructions in the middle, and at the bottom (thumb reach) the Android Install app button if any, plus "Continue in the browser" with its note. Continuing sets the flag and shows the welcome choices. Back from the sample picker or the import paste screen still returns to the welcome choices, not the install step.
  - While the step is shown, redraw it on `onInstallStateChange`, and unsubscribe when leaving it.
  - `style.css`: add install-step styles next to the `.welcome` rules (numbered rows, inline icon size, spacing). Respect the 360 px width and the ≥ 44 px tap targets.
  - Docs: Flow 5 gets a new step 0 or 1a covering when the step shows (phone browser, not from the Home Screen, 0 programs, not continued this visit), the iPhone and Android contents, and Continue in the browser. Note that the starter list is still added first, before the step shows. Update the design-spec onboarding section and the requirements onboarding paragraph.
- How the owner tests it (on the computer; reload twice first):
  1. **iPhone view:** open http://localhost:8000/?device=iphone on a copy with **no programs** (see *Test data needed*). You should see the Add to Home Screen step with the numbered iPhone taps, the Share icon drawn, and "Continue in the browser". Tap Continue: the usual three welcome buttons appear. Tap Start with a sample, then Back: you're on the welcome buttons, not the install step. Reload the page: the install step shows again (expected, nothing is set up yet).
  2. **Android view, with the Install button:** in **Chrome**, open http://localhost:8000/?device=android. After a second or two the Install app button should appear. Tap it: Chrome's own install box opens. Tap Cancel: the step switches to the menu steps.
  3. **Android view, menu steps:** in **Safari** on the computer, open http://localhost:8000/?device=android. You see the menu steps, with no Install button.
  4. **Computer:** open http://localhost:8000 with no `?device`: the welcome buttons show straight away, with no install step.
  5. **With a program:** load a sample, then open http://localhost:8000/?device=iphone: Today opens, with no install step.

### Step 4 — Add to Home Screen in Settings
- Files: `settings.js` (and `style.css` only if the sheet needs a style beyond Step 3's). Docs: `docs/user-flows.md` Flow 7, `docs/requirements.md` *Settings ✅*, `docs/design-spec.md` (Settings part of the per-screen list).
- What to do:
  - In `render` in `settings.js`, add a card that opens the instructions sheet (`openSheet`, filled by the shared renderer from `install-guide.js`), only when `shouldOfferInstall()` is true. The UX review decides where it goes (recommendation: a small section of its own above "Backup").
  - On iPhone, the sheet also says, briefly, that the Home Screen app starts empty, and that to move what's here the person downloads a full backup now and restores it in the Home Screen app (Question 3).
  - Update the Flow 7 intro line "Sections: Backup (items 1–3), Library (4), Danger zone (5)." and the requirements Settings list.
- How the owner tests it:
  1. Open http://localhost:8000/?device=iphone with a sample loaded, then Today → gear. The new card shows. Tap it: a sheet with the iPhone steps and the note about the Home Screen app starting empty.
  2. In Chrome, open http://localhost:8000/?device=android → gear → the card → the Install app button (or the menu steps).
  3. Open http://localhost:8000 (no `?device`) → gear: no card.

### Final step — Docs and backlog
- Files: docs only, plus `CLAUDE.md`.
- What to do:
  - `CLAUDE.md`:
    - Tech stack: change "**Hosted at a URL** (Cloudflare/Netlify/GitHub Pages), bookmarked — **not installed**, **not run from `file://`**." to say it's hosted on GitHub Pages, can be added to the Home Screen (encouraged on first run), and is never run from `file://`.
    - Decisions log: add a dated entry for this feature, saying it **supersedes** the 2026-07-08 "hosted URL, bookmark-not-install" part. Record the Gate 1 answers, the module-`let` choice, the dev switch, the icon files and the `CACHE_NAME` value.
  - `docs/open-questions.md` #1 "**PWA installability** — Not a goal…": rewrite as resolved the other way, with the date.
  - `docs/BUILD-SPEC.md`: the Hosting row "**bookmarked, not installed**" and the offline check "the bookmarked URL still loads" now say a hosted URL or the Home Screen app.
  - `docs/architecture.md`: add `install-guide.js` to the file layout under *data helpers without a screen*, update the `onboarding.js` and `settings.js` lines, and add one sentence under *State management* that the "continued in the browser" choice is a module `let` (the "no `localStorage` / `sessionStorage`" sentence stays true).
  - `docs/backlog.md` *Keep the phone's data on iPhone*: rewrite it to say the Home Screen app already avoids Safari's 7-day clearing. What's left is `navigator.storage.persist()` for people who carry on in the browser (Question 2). Under *Restore from the welcome screen*, note that it's now also how an iPhone user moves Safari data into the Home Screen app.
  - Check that `docs/requirements.md` *Non-functional requirements* item 2 still reads true. Change it only if it says "bookmark".
- How the owner tests it: nothing new to tap. Read the CLAUDE.md decision entry and the backlog item.

## Test data needed
- **No programs (Step 3, tests 1–4):** a fresh local copy has none. If you've already used http://localhost:8000, clear it with Today → gear → Erase all my data (type ERASE) **on the local copy only**. The app reloads to the welcome screen and adds the starter list again. Only the local copy is erased; the phone is unaffected.
- **A program (Step 3 test 5, Step 4):** from the welcome screen, Start with a sample → 3-Day Full Body → Looks good — start training.
- **Chrome and Safari on the computer** for the two Android views. Nothing else is needed.
- **Real phones:** only possible on the live site after a push (Question 4). Use a **private tab** on each phone so it starts empty, because your own phone already has programs.

## Docs the next agents should read
- `docs/architecture.md` (file layout, the rules and the CSP), `docs/user-flows.md` Flow 5 and Flow 7, `docs/design-spec.md` (Onboarding, Settings, §7 quality floor), `docs/requirements.md` (Onboarding, Settings), `docs/open-questions.md` #1, `docs/BUILD-SPEC.md` (Hosting row), `docs/backlog.md` (the two Idea items named above). `mockups.html` is the welcome screen's visual reference.

## Risks
- **iPhone data is separate, by design.** Safari and the Home Screen app don't share data. Because `start()` in `router.js` adds the starter list before onboarding renders, Safari's copy already holds the 76 starter exercises when the step shows. That's **harmless**: there are no programs, so nothing is lost, and the Home Screen app opens empty and adds its own starter list on first open (0 programs, 0 exercises). If Safari clears its copy after 7 days, nothing of value goes. If the person later opens the link in Safari again, the step shows again (0 programs). **Android shares the data** between Chrome and the installed app, so the starter list is already there and isn't added twice (`addStarterLibraryIfNewPhone` checks 0 exercises).
- **The note on "Continue in the browser" differs by platform.** On iPhone it must say the data stays in Safari and won't be in a Home Screen app added later. On Android that isn't true (the data is shared), so it should only say they can install later from Settings. The ux-designer writes both.
- **In-app browsers** (Instagram and similar) on iPhone have no Share → Add to Home Screen. The iPhone steps should tell people to open the link in Safari first if they don't see Share. Wording by UX; detection isn't attempted.
- **`beforeinstallprompt` is Chrome/Samsung-only, and it arrives a moment after load.** It's handled by the early listener plus the redraw. After one use it's gone, so the step falls back to the menu steps.
- **The status bar in the Home Screen app** (`apple-mobile-web-app-status-bar-style` = `default`): check the top edge on a real iPhone after the push. `--safe-top` padding already exists in `style.css`.
- **The cache serves old files on the first reload.** Every test step says to reload twice. Two `CACHE_NAME` bumps (v12, v13) are fine.
- **A phone that has an exercises-only library but 0 programs** (e.g. after Build my own and backing out) still sees the step. That's acceptable: nothing is set up yet.

## Questions / blockers
1. Should "Continue in the browser" be remembered across reloads? — Recommendation: **no**, keep it in a module `let` for the current visit only. It writes nothing (`architecture.md` says the app uses no `localStorage`/`sessionStorage`). Back-navigation inside onboarding already keeps it, and the step disappears for good once a program exists, so it can only reappear on a reload before setup, where a reminder is useful. — Safe default: yes
2. Should this feature also call `navigator.storage.persist()`? — Recommendation: **no**, keep it as the smaller backlog item. The Home Screen install already protects iPhone data from the 7-day clearing. Some browsers (e.g. Firefox) show a permission prompt for it, which would need its own UX, and its effect can't be checked by hand. — Safe default: yes
3. Should the iPhone Settings sheet say how to move existing data (Download a full backup → open the Home Screen app → Restore)? — Recommendation: **yes**, briefly. Otherwise someone who carried on in Safari adds the icon and finds an empty app. Restoring in the Home Screen app today needs the welcome-screen detour (Build my own → Today → gear) until Feature 2 is built, so the sheet should point at "Restore from a backup in Settings" without a long walkthrough. — Safe default: yes
4. How do we test on real phones, and may a dev switch `?device=iphone|android` ship? — Recommendation: **ship the switch**. It only changes which instructions show, writes nothing and is invisible without the URL part. It lets the owner test every view on the computer at Gate 2. The real icon, full-screen launch and the Android one-tap install can only be checked after the push, in a private tab on each phone. — Safe default: yes (it can be removed later in one line)
5. Should iPhone browsers other than Safari (Chrome, Firefox on iOS) get the iPhone steps? — Recommendation: **yes**, use the same steps on any iOS browser. Since iOS 16.4 they all offer Add to Home Screen from their Share menu, and the Share glyph is the same. — Safe default: yes
6. Code and docs disagree. — None found. The docs (`open-questions.md` #1, `architecture.md`, CLAUDE.md, BUILD-SPEC.md) match today's code (no icons, "not installed"). This feature changes both together.
