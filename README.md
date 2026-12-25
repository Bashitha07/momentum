# Momentum

A calm web app that helps you beat procrastination with the 5-minute rule.
Built with React 19, TypeScript, Vite 8 and Tailwind CSS v4.

## Features

- **Focus Workspace**: 5-Min Ignition, Pomodoro and Deep Work timers, a full-screen Distraction Shield, a Parking Lot for stray thoughts, and a friction check-in when you pause.
- **Rule of 3**: keep at most three tasks in Today. Use "I'm stuck — pick one" when you cannot choose.
- **Backlog & Brain Dump**: capture a task in one line, split it into small steps, filter for quick wins, and edit time, category, friction, due date and importance.
- **AI Timetable**: a rule-based day planner. It puts deadlines first, hard work at your energy peak, short screen-free breaks, one time-boxed scroll window and an open buffer. The plan rebuilds by itself when tasks change.
- **Analytics**: streak, focus minutes, XP and level, a 12-week heatmap, and your top blockers.

## Run it

```bash
bun install
bun run dev     # start the dev server
bun run build   # type-check and build for production
```

## Notes

- All data (user, tasks, sessions, plan) stays in this browser and is saved in `localStorage`.
- There is no backend and no AI service. The "AI" breakdown and the "AI Timetable" are local rule-based helpers in `src/lib/`.
- Use **Export data** in the sidebar to download your state as JSON.

## Project layout

```
src/
  types.ts            shared data types
  store.tsx           app state, reducer and localStorage persistence
  lib/
    scheduler.ts      rule-based day planner
    ai.ts             local task breakdown helpers
    audio.ts          Web Audio chime and ambient sounds
    confetti.ts       small celebration effect
  components/         pages and UI parts
```
