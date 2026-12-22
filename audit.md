# Deep Product, UX/UI & Functional Audit — `due.` (`https://duedot.vercel.app/`)

**Audit Date:** 2026-12-05  
**Target:** `https://duedot.vercel.app/`  
**Viewports Tested:** Desktop (`1280×800`), Mobile (`390×844`), Ultra-narrow (`242×728`)  
**Runtime Health:** All 13 assets loaded with HTTP `200`; `0` failed network requests; `0` console errors.

---

## 1. Current Functionality Overview
`due.` is a dark-mode exam countdown, syllabus/portion revision tracker, and quick-task manager preloaded with 44 upcoming (51 total including 7 past Nov 2026) JEE, Mock, KCET, Preboard, and CBSE Board exams spanning Nov 2026–May 2027 (238 total chapters/items).

- **Desktop (`1280×800`):** Split layout with a left sidebar (`due. 26–27` clock, Next Up / Selected Exam countdown card with `P/C/M` breakdown + `Inspect portions`, quick `Tasks` widget, `Upcoming / Mocks / Revised` summary counters, `+ New Entry`, and `Settings`) and a main panel (`Timeline` / `Calendar` toggle, category filters `All / JEE / Mock / Preboard / Board / Deadline`, `/` search bar, `Past` toggle).
- **Mobile (`390×844`):** Compact header with Settings button, collapsible Next Up accordion (`OPEN` / `HIDE`), filter/search bar, and floating bottom pill nav (`Exams`, `Cal`, `Tasks`) + `+` (`New Entry`) FAB.
- **Data & Sync:** `Export JSON`, `Export .ics`, `Import JSON`, `Reset Defaults`, and Cloud Sync settings.

---

## 2. Bugs & Broken / Inconsistent Flows
1. **Off-by-one relative day labels (`TODAY` vs `TOMORROW`)**
   - On `Sat, 05 Dec` (22:15 IST), an exam on `Sun, 06 Dec 09:00` is labeled `TODAY • 10H`, and a `Mon, 07 Dec` deadline is labeled `TOMORROW`. Day labels appear to be derived from remaining hours (`<24h` = `TODAY`) rather than calendar dates.
2. **`/` search shortcut inserts literal `/` into the input**
   - Pressing `/` focuses the search input without `preventDefault()`, so typing `KCET` produces `/KCET` and returns 0 results until manually deleted.
3. **No confirmation or undo on destructive actions**
   - `Delete Exam` and `Reset Defaults` execute immediately on a single click with no confirmation modal or undo toast.
4. **Inconsistent `Esc` key handling**
   - `Esc` closes `Exam Details` and `New/Edit Entry`, but does **not** close `Settings`.
5. **Hashtag parsing mismatch (`#math` vs `#maths`)**
   - `#math` renders as an orange subject pill in Tasks, whereas `#maths` remains plain text—even though the rest of the app consistently uses `MATHS`.
6. **KCET category mismatch**
   - Cards display a green `KCET` badge, yet there is no `KCET` filter pill and no `KCET` option in `New/Edit Entry`.
7. **Horizontal chip clipping & narrow-screen overlap**
   - Chapter chips clip at the right edge on Timeline cards (`+10 more` / `+12 more` cut off) instead of wrapping cleanly.
   - At `~242px` width, the floating bottom nav (`Tasks`) collides with the `+` FAB.
   - On `1280×800` desktop, adding 5+ tasks pushes the sidebar footer stats (`UPCOMING / MOCKS / REVISED`), `+ New Entry`, and `Settings` below the fold.
8. **Personal defaults exposed in production placeholders**
   - Cloud Sync placeholders expose `https://jee-dates-sync.tharunkish.workers.dev` and `e.g. tarun-jee-2027`.

---

## 3. What We Can Remove / Simplify
1. **Triple `"FULL SYLLABUS"` chips**
   - Full-syllabus mocks render three identical `FULL SYLLABUS` chips (`Physics`, `Chemistry`, `Maths`). Collapse this into a single `Full Syllabus` badge.
2. **Forced P/C/M syllabus fields on `Deadline` & non-science exams**
   - Creating a `Deadline` (or non-PCM subject like English/CS) still forces `Physics / Chemistry / Maths (1/line)` inputs and renders 3 subject columns in `Exam Details`. Make syllabus subjects optional or dynamic.
3. **Unreadable desktop Calendar pills**
   - In the 7-column desktop grid, pills truncate to `● Pr... 11:30` / `● JE... 09:00`. Remove the inline time from the pill, show a hover tooltip with the full title, or adopt mobile's dot + selected-day agenda panel.
4. **Click-behavior mismatch between Timeline and Calendar**
   - Clicking a Timeline row opens `Exam Details`, whereas clicking a Calendar pill silently swaps the sidebar `NEXT UP` card to `SELECTED EXAM` with no cue. Make clicking open `Exam Details` (or add a clear `View details` action).
5. **Desktop-only `[/]` hint on mobile**
   - Hide the `[/]` keyboard hint inside the search bar on touch/mobile viewports.
6. **Low-contrast `0`-count filter pill & missing `aria-label`s**
   - `Deadline 0` is nearly illegible dark-on-dark. Add `aria-label`s to the mobile Settings icon and `Settings` modal `×` button.

---

## 4. What We Can Add
1. **Inline task editing & exam linking**
   - Tasks can be added, pinned, completed, and deleted, but cannot be edited inline or filtered by `#tag` / linked to an upcoming exam.
2. **Post-exam score logging & trend tracking**
   - `Past` shows completed mocks, but there is no way to log **actual marks/percentile** alongside `Target Score` or view score progression over time.
3. **Cloud Sync status & manual trigger**
   - Add a `Test Connection` / `Sync Now` button and a `Last synced` timestamp so users know whether sync succeeded or failed.
4. **Confirmation / 5-second Undo toast**
   - Protect `Delete Exam`, `Reset Defaults`, and `Clear done` with a confirmation dialog or undo toast.
5. **Smarter `New Entry` default time**
   - Defaulting to `09:00` today means entries created in the evening are immediately marked as past. Default to tomorrow `09:00` or the next upcoming hour.
6. **Blank-slate / custom-schedule onboarding**
   - All 44 dates are currently hardcoded to one specific 2026–27 schedule. Offering a `"Start blank"` vs `"Load sample schedule"` option makes the app usable for any student.
