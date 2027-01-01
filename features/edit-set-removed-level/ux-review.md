# UX review — edit-set-removed-level

## Required changes (the builder must do these)
None. The plan's single change (one extra, pre-chosen first option in the Rung dropdown, only for a set whose level isn't in the ladder) breaks no written rule and fixes a real usability problem (a silent data change). The builder uses the label under *Wording* exactly.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. None worth adding. A page note was considered (plan Question 6) and left out: see Questions / blockers 1.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. The edit page is used after the workout, not mid-set; no extra tap is added (the right level is already chosen, so fixing reps is still "change the number → Save changes"). Weighted page untouched.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok. It is a native `<option>` inside the existing `.field` select; no new class, colour or component. Existing notices ("Couldn't save that set", etc.) unchanged.
- Empty, error and offline states covered: ok. Cleared set (`rung` null / `''`) keeps today's behaviour with no empty option (plan Risks). Save failure keeps today's notice. Nothing network-related. A ladder always has at least one level, so the list is never only the extra option.
- Reduced-motion respected for any animation: ok. No animation.
- Wording is plain and matches existing labels: ok. "removed" matches the Edit exercise sheet's own words ("Remove level", "Past workouts still show removed levels as they were logged."), so the owner sees the same word where he removed it and where he meets it again. The field label stays "Rung" (unchanged).

## Wording
- **Extra first option label** (the set's stored level name, escaped, then a space and the marker):
  `{level} (removed)`
  Example: `Hard (removed)`, `Straddle (removed)`.
  - The option's **value** is the bare stored name (`Hard`), never the label. Only the visible text carries " (removed)".
  - Why this wording: 10 characters added, so it fits a phone-width select even with a longish level name; brackets read as a tag, not part of the name; and it is the same word the remove confirm sheet used.
  - Considered and rejected: "(no longer in the ladder)" (too long for the select on a phone, gets cut off on iPhone's closed select), "(old)" (vague: old could mean easier), "(deleted)" (the set isn't deleted; "removed" is the app's word).
- **The current levels that follow:** unchanged, the bare level names, exactly as today.
- **No other new or changed text.** The Rung label, the warning notes ("Editing this may change the progression note for this exercise.", the not-logged and cleared notes), "Mark skipped" / "Mark not skipped", "Clear set", its confirm sheet, "Save changes" and all three notices stay word for word as today.
- **For the docs (Final step)** the builder quotes the label as: the set's level followed by "(removed)", e.g. "Hard (removed)", shown first and already chosen.

## Questions / blockers
1. **A note on the page as well as the marked option? (plan Question 6)** — Recommendation: no note. "Hard (removed)" is visible in the closed dropdown the whole time the page is open, and it is also first when the list is opened, so it explains itself. A note would add a fourth sentence to a page that already has one warning note, and it would only ever apply to rare sets. If the owner wants one anyway, the text would be: "This set was logged on a level you've since removed. Saving keeps it unless you pick another level." placed before the existing warning note. — Safe default: yes (no note).
2. **"(removed)" on a set whose name was never actually removed** (a restored backup or old data whose level name doesn't match the ladder, or a name differing only in capitals, plan "Which sets…"). — Recommendation: use the same "(removed)" label. From the owner's side the effect is the same (that name isn't one of the ladder's levels now), these cases are rare, and one label keeps it simple. — Safe default: yes.
3. **Skipped / not-yet-logged sets on a removed level (plan Question 2)** — Recommendation: agree with the plan, same label and same rule. Showing "Hard (removed)" on a skipped set is honest about what's stored, and Mark not skipped then leaves the set as it was. — Safe default: yes.
4. **Cleared set (plan Question 1)** — Recommendation: agree with the plan, no extra option; the easiest level shows first, as today, and the page's existing cleared note already tells the owner to type what he did. — Safe default: yes.
