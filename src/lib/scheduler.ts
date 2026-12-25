import type { EnergyPeak, Schedule, ScheduleBlock, ScheduleSettings, Task } from '../types';

/**
 * Day planner for the "AI Timetable" page.
 * This is a deterministic rule set, not a model or a web service.
 * Same tasks and settings always give the same plan.
 */

// Local id helper. Kept out of the store to avoid a circular import.
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Fallback settings when no saved settings exist. */
export const defaultSettings: ScheduleSettings = {
  dayStart: '09:00',
  dayEnd: '18:00',
  energyPeak: 'Morning',
  blockMinutes: 50,
  breakMinutes: 10,
  bufferMinutes: 45,
  scrollWindow: true,
};

/** Screen-free break ideas. One is used per break block, in order. */
const BREAKS = [
  'Stand up and stretch',
  'Drink a glass of water',
  'Look out of the window for 20 seconds',
  'Walk to another room and back',
  'Breathe slowly for one minute',
];

/** Convert "HH:MM" to minutes from midnight. Bad input falls back to 09:00. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 9 * 60;
  return h * 60 + m;
}

/** Convert minutes from midnight to a 12-hour label like "9:30 AM". Wraps past midnight. */
export function formatTime(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Tell which part of the day a time belongs to: 5–12 morning, 12–17 afternoon, rest evening. */
export function segmentOf(minutes: number): EnergyPeak {
  const h = Math.floor(minutes / 60) % 24;
  if (h >= 5 && h < 12) return 'Morning';
  if (h >= 12 && h < 17) return 'Afternoon';
  return 'Evening';
}

/** First minute of an energy segment. */
function segmentStart(name: EnergyPeak): number {
  if (name === 'Morning') return 5 * 60;
  if (name === 'Afternoon') return 12 * 60;
  return 17 * 60;
}

/** True if the chosen energy peak is still later today than the cursor time. */
function peakAhead(name: EnergyPeak, cursor: number): boolean {
  const start = segmentStart(name);
  return cursor < start && start < 1440;
}

/** Timestamp of 23:59:59.999 on the current local day. Defines "due today". */
function endOfToday(): number {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** A task is urgent if its deadline is today or already past. */
function isUrgent(task: Task): boolean {
  if (!task.due) return false;
  return task.due <= endOfToday();
}

/**
 * Priority score for ordering the task pool. Higher comes first.
 * Overdue > due today > due in 3 days; then importance; then friction
 * (hard tasks get a small boost so they get planned, not skipped).
 */
function score(task: Task): number {
  let s = 0;
  const due = task.due ?? 0;
  const now = Date.now();
  if (due > 0) {
    if (due < now - 86400000) s += 90;
    else if (due <= endOfToday()) s += 60;
    else if (due <= now + 3 * 86400000) s += 30;
  }
  s += (task.importance ?? 2) * 12;
  if (task.friction_level === 'High') s += 8;
  else if (task.friction_level === 'Medium') s += 4;
  return s;
}

/** A task still waiting for time, plus how many minutes it has left. */
interface Entry {
  task: Task;
  left: number;
  urgent: boolean;
}

/**
 * Choose the next task for the current time slot.
 * Rules, in order:
 * 1. Urgent tasks always go first.
 * 2. At the energy peak, prefer High-friction work.
 * 3. Before the peak, keep hard tasks for later and use lighter work.
 * 4. Elsewhere, prefer a short task that fits in 15 minutes or less.
 */
function pickEntry(pool: Entry[], seg: EnergyPeak, peak: EnergyPeak, cursor: number): Entry | null {
  if (pool.length === 0) return null;
  const urgent = pool.find((e) => e.urgent);
  if (urgent) return urgent;
  if (seg === peak) {
    const high = pool.find((e) => e.task.friction_level === 'High');
    return high ?? pool[0];
  }
  // Hold hard tasks for the peak, while lighter work is available.
  if (peakAhead(peak, cursor)) {
    const light = pool.find((e) => e.task.friction_level !== 'High');
    if (light) return light;
  }
  const small = pool.find((e) => e.left <= 15);
  return small ?? pool[0];
}

/**
 * Build a day plan from the task list.
 * It is a deterministic rule set: deadline first, hard work at the energy peak,
 * light work in low-energy hours, a short break after each block, a time-boxed
 * scroll window, and a free buffer at the end.
 */
export function generateSchedule(tasks: Task[], settings: ScheduleSettings): Schedule {
  // Clamp settings to sane values so odd input cannot break the plan.
  const dayStart = toMinutes(settings.dayStart);
  let dayEnd = toMinutes(settings.dayEnd);
  if (dayEnd <= dayStart) dayEnd = dayStart + 8 * 60;

  // The buffer cannot use more than the whole day minus one hour.
  const maxBuffer = Math.max(0, dayEnd - dayStart - 60);
  const buffer = Math.max(0, Math.min(settings.bufferMinutes, maxBuffer));
  const usableEnd = dayEnd - buffer;
  const blockLen = Math.max(10, Math.min(settings.blockMinutes, 180));
  const breakLen = Math.max(0, Math.min(settings.breakMinutes, 30));

  // Only open tasks with a real estimate go into the pool, best score first.
  const pool: Entry[] = tasks
    .filter((t) => t.status !== 'Completed' && t.estimated_minutes > 0)
    .map((t) => ({ task: t, left: t.estimated_minutes, urgent: isUrgent(t) }))
    .sort((a, b) => score(b.task) - score(a.task));

  const blocks: ScheduleBlock[] = [];
  let cursor = dayStart;
  let breakIndex = 0;
  let scrollUsed = false;

  // Fill the usable day. Each focus block is at most `blockLen` minutes.
  while (cursor + 10 <= usableEnd) {
    const entry = pickEntry(pool, segmentOf(cursor), settings.energyPeak, cursor);
    if (!entry) break;
    const len = Math.min(blockLen, entry.left, usableEnd - cursor);
    if (len < 5) break;

    blocks.push({
      id: uid(),
      type: 'Focus',
      start: cursor,
      end: cursor + len,
      title: entry.task.title,
      taskId: entry.task.id,
      note: `${entry.task.category} · ${entry.task.friction_level} friction · ${len} min`,
    });
    entry.left -= len;
    cursor += len;
    if (entry.left <= 0) {
      const i = pool.indexOf(entry);
      if (i >= 0) pool.splice(i, 1);
    }

    // Add a short break only if work is left. Use one scroll window at most,
    // and never during the energy peak.
    if (breakLen >= 5 && cursor + breakLen <= usableEnd && pool.length > 0) {
      const isScroll = settings.scrollWindow && !scrollUsed && segmentOf(cursor) !== settings.energyPeak;
      if (isScroll) scrollUsed = true;
      blocks.push({
        id: uid(),
        type: isScroll ? 'Scroll' : 'Break',
        start: cursor,
        end: cursor + breakLen,
        title: isScroll ? 'Scroll window (time-boxed)' : BREAKS[breakIndex++ % BREAKS.length],
        taskId: null,
        note: isScroll ? 'Check your phone now. Stop when this block ends.' : 'Screen-free break. Move a little.',
      });
      cursor += breakLen;
    }
  }

  // Whatever time is left before the buffer becomes one open buffer block.
  if (cursor < usableEnd) {
    blocks.push({
      id: uid(),
      type: 'Buffer',
      start: cursor,
      end: usableEnd,
      title: 'Open buffer',
      taskId: null,
      note: 'Left free for surprises, catch-up and rest.',
    });
  }

  // Sum only the focus blocks, not breaks or buffer.
  const focusMinutes = blocks
    .filter((b) => b.type === 'Focus')
    .reduce((sum, b) => sum + (b.end - b.start), 0);

  return {
    date: new Date().toISOString().slice(0, 10),
    created_at: Date.now(),
    settings,
    blocks,
    // Tasks left in the pool did not fit. Report them; never overload the day.
    unscheduled: pool.map((e) => e.task.id),
    focusMinutes,
  };
}
