import { useEffect, useState } from 'react';
import { useStore, todayKey } from '../store';
import type { EnergyPeak, ScheduleBlock, ScheduleSettings } from '../types';
import { defaultSettings, formatTime, generateSchedule } from '../lib/scheduler';

/** Border and background colour for each block type. */
const BLOCK_STYLES: Record<ScheduleBlock['type'], string> = {
  Focus: 'border-indigo-300 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30',
  Break: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20',
  Scroll: 'border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20',
  Buffer: 'border-dashed border-neutral-300 dark:border-neutral-700 bg-transparent',
};

/** Short label shown at the right of each block. */
const TYPE_LABEL: Record<ScheduleBlock['type'], string> = {
  Focus: 'Focus',
  Break: 'Break',
  Scroll: 'Scroll',
  Buffer: 'Buffer',
};

/**
 * AI Timetable page.
 * Shows the day plan and lets the user change planner settings.
 * The plan is rebuilt by the store reducer when tasks change. This page only
 * builds a plan on open when there is none, or when the saved plan is from an earlier day.
 */
export default function Timetable() {
  const { state, dispatch } = useStore();
  // Local form state. It is saved to the store only when the user presses Build.
  const [settings, setSettings] = useState<ScheduleSettings>(state.scheduleSettings ?? defaultSettings);
  const schedule = state.schedule;
  const today = todayKey();
  const stale = !schedule || schedule.date !== today;

  /** Save the settings and build a new plan from them. */
  function build() {
    dispatch({ type: 'SET_SCHEDULE_SETTINGS', payload: settings });
    dispatch({ type: 'SET_SCHEDULE', payload: generateSchedule(state.tasks, settings) });
  }

  // Build once on open if the plan is missing or not for today.
  useEffect(() => {
    if (!state.schedule || state.schedule.date !== todayKey()) {
      dispatch({ type: 'SET_SCHEDULE', payload: generateSchedule(state.tasks, settings) });
    }
    // build once on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Jump to the workspace with the block's task moved to Today. */
  function focusOn(block: ScheduleBlock) {
    if (!block.taskId) return;
    const task = state.tasks.find((t) => t.id === block.taskId);
    if (!task) return;
    dispatch({ type: 'UPDATE_TASK', payload: { ...task, status: 'Today' } });
    dispatch({ type: 'SET_VIEW', payload: 'workspace' });
  }

  // Map saved task ids to tasks, and drop ids that no longer exist.
  const unscheduledTasks = (schedule?.unscheduled ?? [])
    .map((id) => state.tasks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  // Used for the amber reminder. There is at most one scroll block.
  const scrollBlock = schedule?.blocks.find((b) => b.type === 'Scroll');

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">AI Timetable</h1>
          <p className="text-sm text-neutral-500 mt-1">
            A plan for today. Deadline first, hard work at your peak, breaks and a scroll window included.
          </p>
        </div>
        <button
          onClick={build}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
        >
          {stale ? 'Build schedule' : 'Rebuild schedule'}
        </button>
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-5 border border-neutral-200 dark:border-neutral-800">
        <h2 className="font-semibold text-sm mb-3">Settings</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="text-xs text-neutral-500">
            Day starts
            <input
              type="time"
              value={settings.dayStart}
              onChange={(e) => setSettings({ ...settings, dayStart: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-900 dark:text-neutral-100"
            />
          </label>
          <label className="text-xs text-neutral-500">
            Day ends
            <input
              type="time"
              value={settings.dayEnd}
              onChange={(e) => setSettings({ ...settings, dayEnd: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-900 dark:text-neutral-100"
            />
          </label>
          <label className="text-xs text-neutral-500">
            Energy peak
            <select
              value={settings.energyPeak}
              onChange={(e) => setSettings({ ...settings, energyPeak: e.target.value as EnergyPeak })}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-900 dark:text-neutral-100"
            >
              <option>Morning</option>
              <option>Afternoon</option>
              <option>Evening</option>
            </select>
          </label>
          <label className="text-xs text-neutral-500">
            Focus block
            <select
              value={settings.blockMinutes}
              onChange={(e) => setSettings({ ...settings, blockMinutes: Number(e.target.value) })}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-900 dark:text-neutral-100"
            >
              <option value={25}>25 min</option>
              <option value={50}>50 min</option>
              <option value={90}>90 min</option>
            </select>
          </label>
          <label className="text-xs text-neutral-500">
            Break
            <select
              value={settings.breakMinutes}
              onChange={(e) => setSettings({ ...settings, breakMinutes: Number(e.target.value) })}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-900 dark:text-neutral-100"
            >
              <option value={5}>5 min</option>
              <option value={10}>10 min</option>
              <option value={15}>15 min</option>
            </select>
          </label>
          <label className="text-xs text-neutral-500">
            Buffer
            <select
              value={settings.bufferMinutes}
              onChange={(e) => setSettings({ ...settings, bufferMinutes: Number(e.target.value) })}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-900 dark:text-neutral-100"
            >
              <option value={0}>None</option>
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm mt-5 sm:mt-0 lg:col-span-2">
            <input
              type="checkbox"
              checked={settings.scrollWindow}
              onChange={(e) => setSettings({ ...settings, scrollWindow: e.target.checked })}
            />
            Plan one scroll window
          </label>
        </div>
      </div>

      {schedule && (
        <>
          <div className="grid sm:grid-cols-3 gap-3">
            <Stat label="Planned focus" value={`${schedule.focusMinutes} min`} />
            <Stat label="Blocks" value={String(schedule.blocks.length)} />
            <Stat label="Not planned" value={`${schedule.unscheduled.length} tasks`} />
          </div>

          {scrollBlock && (
            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg px-3 py-2">
              Scroll only inside the amber block: {formatTime(scrollBlock.start)} – {formatTime(scrollBlock.end)}.
            </p>
          )}

          <div className="space-y-2">
            {schedule.blocks.map((block) => (
              <div
                key={block.id}
                className={`rounded-xl border p-3 flex flex-wrap items-center gap-3 ${BLOCK_STYLES[block.type]}`}
              >
                <div className="w-32 shrink-0 text-xs text-neutral-500 font-mono">
                  {formatTime(block.start)} – {formatTime(block.end)}
                </div>
                <div className="flex-1 min-w-[12rem]">
                  <div className="text-sm font-medium">{block.title}</div>
                  <div className="text-xs text-neutral-500">{block.note}</div>
                </div>
                <span className="text-[10px] uppercase tracking-wide text-neutral-400">{TYPE_LABEL[block.type]}</span>
                {block.type === 'Focus' && block.taskId && (
                  <button
                    onClick={() => focusOn(block)}
                    className="text-xs px-2 py-1 rounded border border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400"
                  >
                    Focus on this
                  </button>
                )}
              </div>
            ))}
          </div>

          {unscheduledTasks.length > 0 && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl p-5 border border-neutral-200 dark:border-neutral-800">
              <h3 className="font-semibold text-sm">Not planned today</h3>
              <p className="text-xs text-neutral-500 mt-1">
                The day is full. These tasks stay in the backlog. Do not push more into today.
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {unscheduledTasks.map((t) => (
                  <li key={t.id} className="text-neutral-600 dark:text-neutral-400">
                    • {t.title} ({t.estimated_minutes} min)
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <div className="text-xs text-neutral-500 space-y-1">
        <p>• Short breaks help you return to work. Stand up, drink water, look away from the screen.</p>
        <p>• The buffer stays open. Do not plan every minute.</p>
        <p>• Hard tasks go to your energy peak. Light tasks go to the rest of the day.</p>
      </div>
    </div>
  );
}

/** Small stat card for the summary row. */
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-800">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}
