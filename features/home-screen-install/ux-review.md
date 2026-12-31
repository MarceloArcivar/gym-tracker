# UX review — home-screen-install

## Required changes (the builder must do these)
1. **The iPhone steps must cover Safari's newer layout, where Share sits behind the ⋯ button.** In recent iOS Safari the toolbar often shows only ⋯, and the Add screen has an **Open as Web App** switch. If someone turns that switch off, the icon opens in Safari and the setup step comes back. Use the iPhone wording below exactly: it says "Don't see it? Tap ⋯ first" and "leave Open as Web App on". — Plan step: 2 — Why: a real usability problem. Friends on current iPhones won't find Share, or they'll end up with a bookmark instead of the app.
2. **Layout of the install step (top to bottom):** the `.mark` (same size as on the welcome screen), the Fraunces title, the intro line, a `card` holding the numbered steps, the hint line (`.note`) under that card, then `.welcome-actions` at the bottom (thumb reach). Hero, steps and hint sit **at the top** and are not centred vertically like the welcome hero: this step has much more content. The whole page scrolls normally on a 360 × 560 view, so nothing is cut off and Continue is always reachable. Text in the steps card is **left-aligned**, even though the page is centred. — Plan step: 3 — Why: design-spec §7 (360 px floor). Numbered steps that are centred are hard to scan.
3. **Button hierarchy:**
   - **Android, prompt available:** **Install app** is the only primary (`btn`). **Continue in the browser** is `btn-ghost` under it, then its note.
   - **iPhone, and Android without the prompt:** there's no primary button, because the steps are the action. Continue in the browser is `btn-ghost`, then its note.
   - Never use a primary `btn` for Continue: it would pull people away from installing.
   - Plan step: 3 (and 2 for the shared renderer). Why: design-spec §4 (one primary per screen) and the point of the feature.
4. **How a step row looks:** a 28 px round number badge on the left (forest-soft fill, forest number, same look as `.setrow .sn` on the current set), then the text. Inline icons are 18 px, `currentColor` in `--ink`, set on the text baseline straight after the word they show ("Tap **Share** [icon]"). Each step is its own row with 10–12 px between rows. Use an `<ol>` so the order is read out. The inline icons stay `aria-hidden`, which already works because the words name each button. — Plan step: 2 (renderer), 3 (CSS) — Why: recognisable, and readable one-handed. Design-spec §7: line icons with a 1.6–1.8 stroke, `currentColor`.
5. **What the icons look like** (24 viewBox, matching iOS so people recognise them):
   - `share`: an open-topped rounded box with an arrow coming up out of its centre, for example `<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M8.5 10H7a1.5 1.5 0 0 0-1.5 1.5v7.5A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5v-7.5A1.5 1.5 0 0 0 17 10h-1.5"/>`. The box's top edge has a gap where the arrow comes through, exactly like iOS.
   - `addSquare`: a rounded square with a plus in the middle, `<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>`.
   - iPhone ⋯: reuse the existing `more` path.
   - Android ⋮: write the character **⋮** in bold text, not a new icon.
   - No blue tint: use the app's ink colour. The shape is what people recognise.
   - Plan step: 2 — Why: criterion 2 ("Share icon drawn so it's recognisable").
6. **The Settings sheet needs a Done button** (`btn-soft`, full width, last thing in the sheet) that closes it. While the sheet is open it redraws on `onInstallStateChange`, and it unsubscribes in `onClose`. — Plan step: 4 — Why: `openSheet` has no close button. Closing by swiping or tapping the backdrop isn't obvious, and every other info sheet (tagging, notice) ends in a button.
7. **The data-move hint (Question 3) goes in the iPhone Settings sheet only, not on the first-run step.** On the first-run step there's nothing to move yet. The hint must include the short route to Settings in an empty app, because the welcome screen has no gear. Use the wording below. — Plan step: 4 — Why: without the route, a friend opens the empty Home Screen app and can't find Restore. That's a real dead end.
8. **No new animation.** No pulsing arrow pointing at the browser toolbar, and no slide-in for the steps. The sheet uses the existing `openSheet` motion. — Plan step: 3, 4 — Why: design-spec §5a. Boldness is kept for the level-up.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. **Icon (checked `icon-512.png`):** it's good. It matches the welcome mark exactly, the arrow reads clearly at Home Screen size, and the full-bleed forest square suits iOS rounding. The ring at ~58% of the width fits inside the maskable safe zone. One small option: make the faded ring a little brighter (about 45% instead of 35%), so it doesn't disappear at 60 px on a dark wallpaper. The arrow carries the icon either way. — Why: legibility at small sizes. Taste.
2. Put a small **Download a full backup** soft button inside the iPhone Settings sheet, under the data-move hint, wired to the existing `downloadFullBackup` and with the same failure notice. This saves the person closing the sheet to find it. — Why: one less step. It stays inside `settings.js`.
3. Change the Settings sub-line "Your data lives only on this device." to "Your data lives only on this phone, in this app." — Why: on iPhone, Safari and the Home Screen app each hold their own copy, so "this device" is slightly misleading. It's a docs line too.
4. Add a quiet text link on the welcome screen, "How to add it to your Home Screen", for someone who tapped Continue and changed their mind before setting up. — Why: today only a reload brings the step back. It changes the welcome screen, so it's the owner's call.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. Logging isn't touched. First run gains one screen that's skipped in one tap.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): issue → Required 2–6. After those, it reuses `.welcome`, `.mark`, `card`, `.note`, `btn` / `btn-ghost` / `btn-soft`, `openSheet` and `noticeSheet`.
- Empty, error and offline states covered: ok. Offline: every file is in `SHELL_FILES`, and when Chrome doesn't offer the prompt offline, the step falls back to the menu steps. Error: if `promptInstall()` fails, it shows a notice (wording below) and the menu steps. Installed this visit: its own line (below). There's no empty state to cover.
- Reduced-motion respected for any animation: ok, given Required 8 (no new motion).
- Wording is plain and matches existing labels: ok with the wording below. "Settings", "Download a full backup", "Restore from a backup" and "Build my own" match the existing labels exactly.

## Wording

**Install step (first run), both platforms**
- Title: **Add Gym Tracker to your Home Screen**
- Intro, iPhone: **Gym Tracker is a web app. On your Home Screen it works like a real app: it opens full screen, works offline in the gym, and keeps your workouts safe. Do this before you set anything up, because the Home Screen app starts fresh.**
- Intro, Android: **Gym Tracker is a web app. On your Home Screen it works like a real app: it opens full screen and works offline in the gym.**

**iPhone / iPad steps** (numbered card)
1. **Tap Share** [share]**. Don't see it? Tap** [more] **first.**
2. **Scroll down and tap Add to Home Screen** [addSquare]**.**
3. **Leave Open as Web App on if you see it, then tap Add.**
4. **Open Gym Tracker from its new icon on your Home Screen.**
- Hint under the card: **Opened this from another app, like Instagram or WhatsApp? Choose Open in Safari from its menu first.**

**Android, prompt available**
- Card (numbered):
  1. **Tap Install app below.**
  2. **Tap Install in the box that opens.**
  3. **Open Gym Tracker from its new icon on your Home Screen.**
- Primary button: **Install app**

**Android, no prompt (menu steps)**
1. **Tap ⋮ at the top right of Chrome.**
2. **Tap Install app or Add to Home screen.**
3. **Tap Install.**
4. **Open Gym Tracker from its new icon on your Home Screen.**
- Hint under the card: **Using another browser? Look for Install app or Add to Home screen in its menu. Opened this from another app? Open it in Chrome first.**

**Android, after install accepted or `appinstalled` this visit** (replaces the steps card, `check-done` style with the check icon)
- **Gym Tracker is on your Home Screen. Open it from its new icon.**

**Android, `promptInstall()` failed** (noticeSheet; the step then shows the menu steps)
- Title: **Couldn't open the install box**
- Message: **Nothing was changed. Use the steps on the screen to install it from Chrome's menu.**

**Continue**
- Button (both): **Continue in the browser**
- Note, iPhone: **Your workouts will stay in this browser only. They won't move to a Home Screen app you add later.**
- Note, Android: **You can install it later from Settings. Everything you've logged comes with it.**
  - This is true: on Android an installed web app shares its data with the browser it was installed from, and Settings is in that same browser.

**Settings card** (its own section, above Backup; shown only when `shouldOfferInstall()`)
- Section label: **Home Screen**
- Button (`btn-soft`): **Add to Home Screen**
- Note: **Shows how to put Gym Tracker on your Home Screen, so it opens full screen like an app.**

**Settings sheet**
- Sheet title: **Add to Home Screen**
- Body: the same steps card and hint as above, with no mark, title or intro, and no Continue button.
- iPhone only, below the hint (sheet section label, then `.sheet-note`):
  - Label: **Moving what's here**
  - Text: **The Home Screen app starts empty, because iPhone keeps its data separate from this browser. To bring your workouts along: here, tap Download a full backup in Settings. Then, in the Home Screen app, open Settings (on the welcome screen tap Build my own, then the gear on Today) and tap Restore from a backup.**
- Last button (`btn-soft`): **Done**

## Questions / blockers
1. The Home Screen app is "not empty" to Restore, because it already holds the 76 starter exercises. So the person moving data is asked to **Back up this phone first** before Replace unlocks. — Recommendation: leave it as it is in this feature. It's one extra tap, and it's safe. Raise it for Feature 2 (restore from the welcome screen), which could treat "starter list only" as empty. I left it out of the hint to keep the hint short. — Safe default: yes
2. The hint's route to Settings in an empty app ("on the welcome screen tap Build my own, then the gear on Today") is a workaround that will go stale once Feature 2 is built. — Recommendation: keep it now, and have Feature 2 update this one sentence. — Safe default: yes
3. The iOS steps follow how current Safari works (⋯ menu, the Open as Web App switch). They can only be checked on a real iPhone after the push. — Recommendation: the owner checks the four iPhone steps word for word on his own phone in a private tab at Gate 2. Any mismatch is a one-line wording fix. — Safe default: yes
