# Detailed UI, UX, Layout & Theme Audit — `due.` (`https://duedot.vercel.app/`)

**Audit Date:** 2026-12-05  
**Target:** `https://duedot.vercel.app/`  
**Viewports Tested:** Desktop (`1280×800`, `1440×900`) & Mobile (`390×844`)  
**Scope:** Theme, color palette, contrast, typography, visual hierarchy, full layout & spacing, responsiveness, and interaction polish.

---

## 1. Theme, Color Palette & Contrast

### What Works Well
- **Surface Hierarchy:** Cohesive dark obsidian background (`~#090a0b`–`#0c0c0d`) paired with subtly elevated charcoal cards (`~#111316`), `1px` hairline borders, and dimmed modal backdrops (`Edit Entry`, `Settings`).
- **Semantic Color Coding:** Consistent accent system across Timeline badges, Calendar pills/dots, and `Edit Entry` selectors:
  - **Brand / Urgency:** Warm amber dot on `due.`, amber `8 THIS WEEK` badge, muted crimson/rose `TOMORROW` pill (`06 SUN`).
  - **Subjects:** `#phy` (cyan), `C` (emerald), `M` (amber).
  - **Categories:** Cyan (`Mock`), violet (`Preboard`), emerald (`KCET`).

### Contrast & Theme Issues to Fix
1. **`Deadline 0` filter pill:** Extremely low contrast—the dimmed grey label and dark `0` counter nearly disappear into the dark filter container, making it look disabled even though it is clickable.
2. **Borderline-dim muted metadata:** Secondary text (`26–27`, `22:40 IST`, `Type anything and hit Enter.`, calendar weekday headers `SUN–SAT`, past dates `01–04`, and mobile `OPEN` label) is sleek but borderline dim on lower-brightness displays.
3. **Native scrollbars in `Edit Entry`:** Bright default browser scrollbars inside the `Chemistry (1/line)` and `Maths (1/line)` textareas clash with the dark obsidian modal. Style them with custom dark `scrollbar-color` / `::-webkit-scrollbar` rules.

---

## 2. Typography & Visual Hierarchy

### What Works Well
- **Editorial Font Pairing:** Strong contrast between serif display headings (`due.`, `NEXT UP` exam title, `Edit Entry`, `Settings`), geometric sans-serif for card titles and controls, and monospace for countdowns (`0d 10h`), uppercase date labels (`DECEMBER 2026`, `SAT, 05 DEC`, `IN 4D`), fraction counters (`1/15`), and the `/` shortcut indicator.
- **Natural Visual Flow (Desktop):** The eye moves cleanly from `0d 10h` → serif `NEXT UP` title → `Portions revised (1/15 · 7%)` & `Inspect portions` → `8 THIS WEEK` → `06 SUN (TOMORROW)` card.

### Minor Typographic Friction
- **Line-wrap ambiguity in `Edit Entry`:** Long chapter names (e.g., `IOC: Co-ordination Compound`) wrap across 2 lines inside the narrow 3-column `Chemistry (1/line)` textarea, visually obscuring where one line ends and the next begins.

---

## 3. Full Layout & Spacing

### Desktop (`1280×800` & `1440×900`)
- **Sidebar & Main Panel:** `360px` left sidebar (`aside` height `752px`) + main timeline/calendar panel align cleanly with balanced breathing room.
- **Fold Behavior:** At `1280×800`, `+ New Entry` and `Settings` fit inside the fold with `24px` bottom margin. On shorter laptop viewports (`≤768px` height), those bottom sidebar actions clip below the fold.
- **Filter & Search Row:** `All 44`..`Deadline 0` + `Filter by exam or chapter` + `Past` fit cleanly on a single row.
- **Desktop Calendar (`DECEMBER 2026`):** Clean 7-column grid; Today (`05`) stands out with a solid white day pill and highlighted border. Category pills (`• JEE Main + A...`, `• Preboard 1/2 ...`, `• KCET Part Te...`) truncate gracefully with ellipsis.
- **Chained Same-Day Rows:** `09 WED` and `11 FRI` render clean `↳ 15:00` / `↳ 13:00` connectors, and filtering by `KCET` properly promotes `11 FRI` to a full date header.

### Mobile (`390×844`)
- **Header & Controls:** `due. 26–27` + Settings icon, collapsible `Next Up` strip (`OPEN` / `HIDE`), 2-row wrapped filter container, and `Search + Past` row fit with zero horizontal overflow.
- **Mobile Calendar:** Responsive shift to a compact 7-column square dot-indicator grid (`01–31`) with a dedicated selected-day agenda panel below (`2026-12-06`, `+ Add`, and full-width clickable event card).
- **Floating Bottom Nav Overlap:** The floating `Exams | Cal | Tasks` pill bar and `+` FAB float directly over scrolling Timeline card text with no bottom gradient scrim or fade, creating visual collision. Add a subtle bottom `linear-gradient` fade behind the floating nav.

---

## 4. Audit Fixes Verified & Remaining UX Polish

### Verified Fixed
- **Chip wrapping & expansion:** Syllabus chips wrap cleanly on both desktop and mobile; `+12 more` expands all chips in-place (`Show less` toggle appears).
- **`Esc` closes all modals:** `Esc` cleanly closes `Exam Details`, `New/Edit Entry`, and `Settings` on both desktop and mobile.
- **`KCET` filter pill:** Present and functioning properly.
- **Relative day labels:** `TOMORROW` (`06 SUN`) and `IN 4D`+ badges render accurately.
- **Tasks tagging:** `#phy` parses into a cyan tag pill with working checkbox, pin, and delete controls.

### Remaining UX Bugs & Polish Opportunities
1. **`/` search shortcut inserts literal `"/"`:** Pressing `/` focuses `Filter by exam or chapter` **and types `"/"` into the input** (missing `preventDefault()`), immediately filtering out all non-matching exams until manually cleared.
2. **Empty state lacks a reset CTA:** Searching a non-existent term or selecting `Deadline 0` renders plain muted text (`No matching exams or deadlines.`) with no **"Clear filters"** / **"Reset search"** button.
