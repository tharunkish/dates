# due.

A dark-mode exam countdown, syllabus revision tracker, and study planner built for JEE prep and daily planning.

## Features

- **Exam Countdowns** — track upcoming tests and milestones with detailed card and modal views.
- **Revision & Study Plan** — organize chapters, revision stages, and daily schedules (`PlanView`, `CalendarView`, `ChapterRow`).
- **Focus & Sessions** — built-in focus mode, active session bar, and evening review flow.
- **Score Trends** — visualize mock test score progression over time.
- **Tasks** — lightweight quick-task panel alongside the schedule.
- **Cloud Sync (Optional)** — Cloudflare Worker backed by KV (`cloudflare-worker/`) for syncing state.
- **PWA Support** — web app manifest and service worker in `public/`.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, `lucide-react`
- **Linting:** `oxlint`
- **Hosting / Sync:** Vercel + Cloudflare Workers (KV)

## Getting Started

```bash
npm install
npm run dev
```

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check (`tsc -b`) and build for production |
| `npm run lint` | Run `oxlint` |
| `npm run preview` | Preview the production build locally |

## Project Structure

```text
src/
  components/   UI views, modals, planner, focus mode, and score trends
  data/         Seed exam schedule data
  utils/        Exam, plan, and session helpers
  App.tsx       Main application shell and state
cloudflare-worker/
  worker.js     Optional KV-backed sync worker
  wrangler.toml Wrangler configuration
public/         Icons, PWA manifest, and service worker
```

## Notes

- On Windows, `launch-jee-dates.cmd` and `start-server.vbs` are included for quick local launching.
- Build artifacts, `.vercel/`, `.wrangler/`, and local shortcuts are ignored via `.gitignore`.
