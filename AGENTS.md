# AGENTS.md — `due.`

Repo memory for fresh threads. Keep this short, accurate, and up to date so new chats don't need old conversation history.

## What this app is
`due.` is a personal exam countdown, syllabus tracker, quick-task manager, day-wise study planner, study-session timer, and score analytics web app (PWA) for JEE Main/Adv, KCET, Preboards, and CBSE Class 12 Boards.

- **Live URL:** https://duedot.vercel.app/ (Vercel project `due`, scope `tharunkishs-projects`)
- **Cloud Sync:** Cloudflare Worker `jee-dates-sync` at `https://jee-dates-sync.tharunkish.workers.dev` (KV-backed `GET`/`PUT` with `X-Sync-Key` + `ETag`/`If-None-Match` `304`; stores `exams`, `todos`, `sessions`, `updatedAt`). Never hardcode or commit private sync keys.
- **Stack:** Vite 8 + React 19 + TypeScript 7 (`verbatimModuleSyntax`) + `lucide-react` + `oxlint`.

## Commands
- `npm run dev` — local dev server
- `npm run lint` — `oxlint`
- `npm run build` — `tsc -b && vite build`
- `npx vercel --prod --yes` — deploy production (batch edits first; don't redeploy after every tiny tweak)
- Commit & push to git after completing changes (`git add -A && git commit -m "..." && git push`).
- Update `cloudflare-worker/` only when the sync API/schema changes.

## Workflow & Delegation
- **Plan first** before non-trivial implementation. Don't edit files when asked only to analyze or plan.
- **Delegate larger/parallel coding tasks:** The user has a **Command Code** subscription. For larger or parallel edits across disjoint files, delegate to **Command Code `meta/muse-ember-1.1`** via stdin (`$prompt | cmdc -m meta/muse-ember-1.1 -p --yolo -t --skip-onboarding --no-auto-update --no-session`). Handle **simple/small edits directly** instead of spawning ember.
- Also follow `.commandcode/taste/taste.md`.
- **Token hygiene:** Read targeted line ranges instead of whole large files (`src/App.tsx` ~2,100 lines, `src/components/PlanView.tsx` ~1,430 lines, `src/data/seedExams.ts` ~1,350 lines). Verify with `npm run lint` + `npm run build` once after batching edits.

## Hard Product & Design Rules
- **3:00 PM pacing cutoff:** after 3:00 PM, today is excluded from remaining days-per-chapter pacing and auto-spread planning starts tomorrow.
- **Split JEE Main & Adv** exams (never merge Kota Paper Main `09:00–12:00` and Adv `14:30–17:30` into one entry).
- **Score charts:** Competitive exams (`JEE`, `Adv`, `KCET`, `MOCK`) plot **percentile**; Boards/Preboards plot **percentage**.
- **Chapter stage sync:** Keep existing `handleSetChapterStage` / `handleSetStageByKey` cross-exam sync behavior in `App.tsx` unless the user explicitly asks to change it.
- **Do not add weightage or content features** (weightage doesn't fit part tests; user explicitly rejected content features).
- **Aesthetic:** Dark obsidian base + `.bg-psychedelic` / `.bg-grain` (no canvas grain shaders — rejected). Fonts: `Bricolage Grotesque` + `Instrument Serif` + `IBM Plex Mono`. Jewel-toned semantic accents (`#F59E0B` Amber JEE, `#60A5FA` Cobalt Mock, `#2DD4BF` Jade KCET, `#818CF8` Iris Preboard/Board, `#FB7185` Coral Deadline, `#EAB308` Gold Adv).
- **Mobile-first polish:** Bottom-sheet modals, single-row swipeable filters/exam strips, mobile dot-grid calendar + agenda, `minmax(0, 1fr)` grid tracks + `minWidth: 0` on cards so actions never overflow horizontally.

## Data Model (`src/types.ts`)
- `ChapterStage`: `'none' | 'theory' | 'practice' | 'revised'` is the source of truth (`done`, `done2`, and `ExamEntry.twoPass` are `@deprecated`).
- `ChapterItem`: `id`, `name`, `stage?`, `doneAt?` (stale check), `confidence?: 'weak' | 'okay' | 'strong'`, `notes?`, `flagged?`, `plannedDate?` (`YYYY-MM-DD`), `planOrder?` (sort index inside `plannedDate`).
- `TodoItem`: `updatedAt?` and `deleted?` (tombstone) for deterministic cloud-sync merges.
- `StudySession` / `ActiveSession`: chapter-keyed study timer (`${subject}:${normalizeChapterName(name)}`) with `targetStage`, `seconds`, and `questions`. `ActiveSession` adds `mode?: 'open' | 'countdown'`, `durationSeconds?`, `pausedAt?`, and `pausedMs?` (non-paused elapsed via `getActiveElapsedSeconds`).
- **Full-portion PCM seed lists:** `FULL_PHY` (24), `FULL_CHEM` (20), `FULL_MATHS` (27) in `src/data/seedExams.ts`, applied to all 20 full-portion KCET, JEE Main, JEE Advanced, BITSAT, and VITEEE exams. `upgradeFullSyllabusPortions` in `src/App.tsx` migrates saved/synced exams on load and sync pull while preserving matching chapter progress/notes/plannedDates.

## Key Files
- `src/App.tsx` — app shell, state, localStorage/cloud sync, migration helpers, shortcuts
- `src/types.ts` — canonical TypeScript types
- `src/data/seedExams.ts` — seeded exams, full-portion PCM lists, CBSE syllabi, past scores
- `src/components/PlanView.tsx` & `src/utils/planUtils.ts` — selectable-exam drag-and-drop day-wise planner (auto-spread draft, multi-exam grouping with hairline dividers, carry-over, Unscheduled pool, mobile Move sheet, collapsible Effort footer)
- `src/components/SessionBar.tsx` & `src/utils/sessionUtils.ts` — slim floating timer pill, Pause/Resume, `Open` / `25m / 45m / 60m / 90m`, expandable calm focus overlay, end-of-session Finish log sheet
- `src/components/ExamCard.tsx`, `src/components/ExamDetailModal.tsx` (`maxWidth: 1080px`, `minmax(280px, 1fr)` columns), `src/components/ExamFormModal.tsx`
- `src/components/ChapterRow.tsx`, `src/components/StageControl.tsx` — spacious expanded chapter panel (Stage, Confidence, Flag, Notes)
- `src/components/CalendarView.tsx`, `src/components/ScoreTrendView.tsx`, `src/components/TasksPanel.tsx`, `src/components/EveningReviewModal.tsx`, `src/components/SettingsModal.tsx`
- `src/utils/examUtils.ts` — exam helpers, pacing (3 PM cutoff), stale checks
- `cloudflare-worker/worker.js`, `cloudflare-worker/wrangler.toml` — sync worker

## Dead / Unused Files (safe to ignore or delete)
- `src/components/ScoreTrendModal.tsx` (replaced by `ScoreTrendView.tsx`)
- `src/components/GrainBackground.tsx` (rolled back)
- `src/App.css`, `src/assets/hero.png`, `src/assets/vite.svg`, `src/assets/react.svg`
