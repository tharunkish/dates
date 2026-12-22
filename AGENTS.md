# AGENTS.md — `due.`

Repo memory for fresh threads. Keep this file short and accurate so new chats don't need old conversation history.

## What this app is
`due.` is a personal exam countdown, syllabus tracker, quick-task manager, study-session timer, and score analytics web app (PWA) for JEE Main/Adv, KCET, Preboards, and CBSE Class 12 Boards.

- **Live URL:** https://duedot.vercel.app/ (Vercel project `due`, scope `tharunkishs-projects`)
- **Cloud Sync:** Cloudflare Worker `jee-dates-sync` at `https://jee-dates-sync.tharunkish.workers.dev` (KV-backed `GET`/`PUT` with `X-Sync-Key` + `ETag`/`If-None-Match` `304`, stores `exams`, `todos`, `updatedAt`). Never hardcode or commit private sync keys.
- **Stack:** Vite 8 + React 19 + TypeScript 7 + `lucide-react` + `oxlint`.

## Commands
- `npm run dev` — local dev server
- `npm run lint` — `oxlint`
- `npm run build` — `tsc -b && vite build`
- `npx vercel --prod --yes` — deploy production (batch edits first; don't redeploy after every tiny tweak)
- Update `cloudflare-worker/` only when the sync API/schema changes.

## Workflow & Delegation
- **Plan first** before non-trivial implementation, and don't edit files when asked to only analyze or plan.
- **Delegate coding:** The user has a **Command Code** subscription. For **larger or parallel** coding tasks, delegate to **Command Code `meta/muse-ember-1.1`** via stdin (`$prompt | cmdc -m meta/muse-ember-1.1 -p --yolo -t --skip-onboarding --no-auto-update --no-session`). For **simple/small edits**, do them directly instead of spawning ember.
- Also follow `.commandcode/taste/taste.md` (parallel delegation where appropriate, finish end-to-end, deploy to Vercel prod after updates).
- **Token hygiene:** Read targeted line ranges instead of whole large files (`src/App.tsx` is ~1,937 lines; `src/data/seedExams.ts` is ~1,266 lines static data). Verify with `npm run build` + `npm run lint` once after batching edits.

## Hard Product & Design Rules
- **No cross-exam chapter sync.** Keep chapters scoped per exam; use the **2-day stale/rusty decay** visual instead.
- **3:00 PM pacing cutoff:** after 3:00 PM, today is not counted in remaining days-per-chapter pacing (starts tomorrow).
- **Split JEE Main & Adv** exams (never merge Kota Paper Main `09:00–12:00` and Adv `14:30–17:30` into one entry).
- **Score charts:** Competitive exams (`JEE`, `Adv`, `KCET`, `MOCK`) plot **percentile**; Boards/Preboards plot **percentage**.
- **Do not add weightage or content features** (weightage doesn't fit part tests; user explicitly rejected content features).
- **Aesthetic:** Dark obsidian base + `.bg-psychedelic` / `.bg-grain` (no canvas grain shaders — those were tried and rejected). Fonts: `Bricolage Grotesque` + `Instrument Serif` + `IBM Plex Mono`. Jewel-toned semantic accents (`#F59E0B` Amber JEE, `#60A5FA` Cobalt Mock, `#2DD4BF` Jade KCET, `#818CF8` Iris Preboard/Board, `#FB7185` Coral Deadline, `#EAB308` Gold Adv).
- **Mobile-first polish:** Bottom-sheet modals, single-row swipeable filters, mobile dot-grid calendar + agenda.

## Data Model (`src/types.ts`)
- `ChapterStage`: `'none' | 'theory' | 'practice' | 'revised'` is the source of truth (`done`, `done2`, and `ExamEntry.twoPass` are `@deprecated`).
- `ChapterItem`: has `stage?`, `doneAt?` (stale check), `confidence?: 'weak' | 'okay' | 'strong'`, `notes?`, `flagged?`, `plannedDate?` (`YYYY-MM-DD`), `planOrder?` (sort index inside `plannedDate`).
- `TodoItem`: uses `updatedAt?` and `deleted?` (tombstone) for deterministic cloud-sync merges.
- `StudySession` / `ActiveSession`: chapter-keyed study timer (`${subject}:${normalizeChapterName(name)}`) with `targetStage`, `seconds`, and `questions`. `ActiveSession` also supports `mode?: 'open' | 'countdown'`, `durationSeconds?`, `pausedAt?`, and `pausedMs?` (pause-aware elapsed via `getActiveElapsedSeconds`).

## Key Files
- `src/App.tsx` — main app shell, state, sync loop, shortcuts (~1,937 lines)
- `src/types.ts` — canonical TypeScript types
- `src/data/seedExams.ts` — initial exams/syllabi/past scores (~1,266 lines; avoid loading unnecessarily)
- `src/components/PlanView.tsx`, `src/utils/planUtils.ts` — study planning view
- `src/components/ExamCard.tsx`, `src/components/ExamDetailModal.tsx`, `src/components/ExamFormModal.tsx` — exam UI
- `src/components/ChapterRow.tsx`, `src/components/StageControl.tsx` — chapter stage/confidence UI
- `src/components/SessionBar.tsx`, `src/utils/sessionUtils.ts`, `src/components/FocusMode.tsx` — timer & focus mode
- `src/components/CalendarView.tsx`, `src/components/ScoreTrendView.tsx`, `src/components/TasksPanel.tsx`, `src/components/EveningReviewModal.tsx`, `src/components/SettingsModal.tsx`
- `src/utils/examUtils.ts` — exam helpers, pacing, rusty checks
- `cloudflare-worker/worker.js`, `cloudflare-worker/wrangler.toml` — sync worker

## Dead / Unused Files (safe to ignore or delete)
- `src/components/ScoreTrendModal.tsx` (replaced by `ScoreTrendView.tsx`)
- `src/components/GrainBackground.tsx` (rolled back)
- `src/App.css`, `src/assets/hero.png`, `src/assets/vite.svg`, `src/assets/react.svg`
