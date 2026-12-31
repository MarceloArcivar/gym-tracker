# UX review — restore-from-welcome

## Required changes (the builder must do these)
1. The welcome screen's restore control is a **text button** (`btn-text`, forest, no fill, no border), not a fourth pill button. It goes inside the existing `welcome-actions` block, directly after **Build my own**, centred. — Plan step: 3 — Why: criterion 1 ("clearly secondary") and design-spec *Button*: the text button is the style for "quiet secondary actions". A ghost pill would read as a fourth equal choice (the plan's own risk note). Forest, not clay: on the welcome screen there is nothing of the person's to lose, and the review page already carries the clay "Restore this backup" button and the replace warning.
2. Add one fixed rule in `style.css` so the text button gets its own row and a gap above it: `.welcome-actions .btn-text { display: flex; margin: 10px auto 0; }` (the same pattern as `.ex-delete`, without the clay colour). — Plan step: 3 (style.css is allowed there "only if UX asks"; this is that ask) — Why: `btn-text` is `inline-flex` with no top margin, so without this it sits flush against Build my own. Two touching tap targets in the thumb zone invite mis-taps. 10px matches the `.btn + .btn` gap. No `style="…"`.
3. The review page's back button reads **Back** when opened from the welcome screen (`backLabel: 'Back'`). — Plan step: 3 — Why: every other page opened from onboarding (sample picker, Paste my own plan) uses "Back". The welcome screen has no name of its own to show, and "Welcome" would be a new label.
4. On a phone that holds only the untouched starter list, the single-button card shows its **own** note (wording below). A truly empty phone keeps today's note unchanged. — Plan step: 2 — Why: the review still shows "Exercises 76" under "On this phone now". The current note ("This phone has nothing on it yet") would contradict the count right above it, and the owner would rightly doubt the safety check.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. A short lead-in line above the text button, e.g. "Moving from another phone?". Why: it would help a friend who doesn't know what a backup is. I left it out because the button label alone already matches the words used in the "Moving what's here" sheet and in Settings, and every extra line pushes the three main buttons further from the thumb. (See Question 1.)
2. Put the backup icon (if `ui.js` has a fitting one, e.g. a download/upload arrow) before "Restore from a backup", like "Add note" has its icon. Why: it makes the control easier to spot. It's purely cosmetic, so only do it if an existing icon fits; don't draw a new one.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. Nothing on the logging path changes. Reaching restore on an empty phone drops from 5 taps (Build my own → Today → gear → Restore) to 1.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok, with required changes 1–2. The review, its notices, the confirmSheet and "Backup restored" are reused unchanged. The `docs/design-spec.md` *Welcome* bullet must add: "below them, a quiet text button **Restore from a backup**" (Final step already lists it).
- Empty, error and offline states covered: ok. Refused files keep the person on the welcome screen with the existing notices (all say "Nothing was changed."). The truly empty phone and the starter-only phone each get their own accurate note. Offline works because `restore.js` goes into `SHELL_FILES` (Step 1). A file with no programs already gets the warning line "…the app will open on the welcome screen afterwards."
- Reduced-motion respected for any animation: ok. There is no new animation; the text button uses the existing press feedback.
- Wording is plain and matches existing labels: ok. "Restore from a backup" is the exact Settings card label, and "Back" is the onboarding back label.

## Wording
Use these exactly. Everything not listed stays word for word as it is today. That covers the Settings restore card and its note, every refused-file notice, "Couldn't open the backup", the review title "Restore a backup" and its sub-line, the replace warning, "1. Back up this phone first" / "2. Replace everything on this phone", "Restore this backup", the typed-RESTORE confirm, "Couldn't restore the backup" and "Backup restored".

**Welcome screen (below Build my own):**
- Text button: `Restore from a backup`
- No lead-in line.

**Review page opened from the welcome screen:**
- Back button: `Back` (with the usual chevron). From Settings it stays `Settings`.

**Review page, last card ("Restore" section), single-button version:**
- Phone with only the untouched starter list (new note):
  `This phone only has the starter exercises every new phone comes with, so there's nothing of yours to back up first. You'll type RESTORE to confirm.`
- Truly empty phone (unchanged):
  `This phone has nothing on it yet, so there's nothing to back up first. You'll type RESTORE to confirm.`
- Button (unchanged): `Restore this backup`

**Settings → Add to Home Screen sheet (iPhone), "Moving what's here" paragraph (replaces the whole current paragraph):**
- Section label (unchanged): `Moving what's here`
- Paragraph:
  `The Home Screen app starts empty, because iPhone keeps its data separate from this browser. To bring your workouts along: here, tap Download a full backup below. Then open the Home Screen app, tap Restore from a backup at the bottom of its welcome screen, and pick that file (look in Files / Downloads).`
- Button (unchanged): `Download a full backup`

## Questions / blockers
1. **A lead-in line above the welcome restore button?** (e.g. "Moving from another phone?") — Recommendation: no. "Restore from a backup" is the exact label the "Moving what's here" sheet and Settings use, so someone following those instructions finds it immediately. Each extra line also lifts the three main buttons further from the thumb. If friends later miss it, a lead-in can be added with a one-line change. — Safe default: yes.
2. **Separate notes for a starter-only phone and a truly empty phone** (required change 4) rather than one shared note. — Recommendation: two notes. The review shows "Exercises 76" right above, so "nothing on it yet" would read as wrong on a starter-only phone. The truly empty case is rare (starter add failed), and keeping its existing note costs nothing. — Safe default: yes.
3. **Restore way on the first-run Home Screen step** (plan Question 3). — Recommendation: agree with the plan, welcome choices only. The install step's job is to get people onto the Home Screen first. On iPhone, the Home Screen app goes straight to the welcome choices, where the button now is. — Safe default: yes.
