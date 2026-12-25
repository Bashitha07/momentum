# Momentum

Momentum is a calm web app that helps you beat procrastination with the 5-minute rule.
You start with one tiny step. The app keeps the rest out of sight until you are ready.

Live in your browser. No backend. No account server. Your data stays on your device.

## What it does

- **Landing** — a short intro and a 5-minute demo timer you can try before you sign in.
- **Auth** — a simple local sign-in. No email, no password server. The profile lives in this browser.
- **Focus Workspace** — the main screen. Run a 5-Min Ignition, a Pomodoro, or a Deep Work session. A full-screen Distraction Shield hides everything else while you work. A Parking Lot captures stray thoughts so they do not break your focus. A friction check-in appears when you pause, so you learn what slows you down.
- **Rule of 3** — keep at most three tasks in Today. When you cannot choose, press "I'm stuck — pick one" and the app picks for you.
- **Backlog & Brain Dump** — capture a task in one line. Split it into small steps. Filter for quick wins. Edit time, category, friction, due date and importance inline.
- **AI Timetable** — a rule-based day planner. It puts deadlines first, hard work at your energy peak, short screen-free breaks, one time-boxed scroll window and an open buffer. The plan rebuilds by itself when your tasks change. It is a local rule set, not a cloud AI.
- **Analytics & Streaks** — streak, focus minutes, XP and level, a 12-week heatmap and your top blockers.

## Tech stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4 (dark mode via a class on `html`)
- No backend, no database. State is saved in `localStorage`.

## Getting started

```bash
bun install
bun run dev      # start the dev server at http://localhost:5173
bun run build    # type-check and build for production
bun run lint     # run oxlint
bun run preview  # preview the production build
```

The app works with npm or pnpm too. Replace `bun` with your package manager.

## Project layout

```
src/
  types.ts            shared data types (User, Task, FocusSession, ...)
  store.tsx           app state, reducer and localStorage persistence
  index.css           global styles and Tailwind dark variant
  lib/
    scheduler.ts      rule-based day planner
    ai.ts             local task breakdown helpers
    audio.ts          Web Audio chime and ambient sounds
    confetti.ts       small celebration effect
  components/         pages and UI parts
    Landing.tsx
    Auth.tsx
    Workspace.tsx
    Timetable.tsx
    Backlog.tsx
    Analytics.tsx
    ...
```

## Data and privacy

- All data (user, tasks, sessions, plan) stays in this browser.
- It is saved under the key `momentum_state_v1` in `localStorage`.
- Nothing is sent to a server.
- Use **Export data** in the sidebar to download your state as JSON.

## How the "AI" works

There is no AI service and no network call. Two helpers run in the browser:

- `src/lib/ai.ts` — breaks a task into small steps using simple rules.
- `src/lib/scheduler.ts` — builds the daily plan using fixed rules: deadlines first, hard work at peak energy, short breaks, one scroll window, open buffer.

Both are plain TypeScript. You can read and change them.

## Dark mode

Dark mode follows the toggle in the app, not the system theme. The `html.dark` class controls it. The choice is saved in state.

## Deployment

The app is a static site. Run `bun run build` and host the `dist/` folder on any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages).

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

## Notes

- No seeded test data ships with the app.
- Comments in the source explain each module and function.