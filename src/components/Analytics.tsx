import { useStore } from '../store';

/** Analytics page: streak, focus totals, XP progress, a 12-week heatmap and top blockers. */
export default function Analytics() {
  const { state } = useStore();
  const user = state.user!;

  // daily minutes from sessions
  const byDay: Record<string, number> = {};
  state.sessions.forEach((s) => {
    const day = new Date(s.timestamp).toISOString().slice(0, 10);
    if (s.completed) byDay[day] = (byDay[day] || 0) + (s.duration_minutes || 0);
  });

  // heatmap last 12 weeks (84 days)
  const days: { date: string; mins: number }[] = [];
  const today = new Date();
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, mins: byDay[key] || 0 });
  }

  // top triggers
  const triggerCounts: Record<string, number> = {};
  state.sessions.forEach((s) => {
    if (s.blocker_reason) triggerCounts[s.blocker_reason] = (triggerCounts[s.blocker_reason] || 0) + 1;
  });
  const triggers = Object.entries(triggerCounts).sort((a, b) => b[1] - a[1]);

  // XP restarts at 0 every 500 points, so the bar shows progress to the next level.
  const xpForNext = 500;
  const progress = (user.xp_points % xpForNext) / xpForNext * 100;

  const completedSessions = state.sessions.filter((s) => s.completed).length;
  const totalMins = state.sessions.filter((s) => s.completed).reduce((a, s) => a + s.duration_minutes, 0);

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Analytics & Streaks</h1>

      <div className="grid md:grid-cols-4 gap-4">
        <Stat label="Current Streak" value={`${user.streak_count} days`} />
        <Stat label="Total Focus" value={`${totalMins} min`} />
        <Stat label="Sessions Done" value={String(completedSessions)} />
        <Stat label="Level" value={String(user.level)} />
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h3 className="font-semibold mb-3">XP Progress</h3>
        <div className="w-full bg-neutral-200 dark:bg-neutral-800 rounded-full h-3">
          <div className="bg-indigo-600 h-3 rounded-full" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-xs text-neutral-500 mt-2">{user.xp_points} XP · {Math.round(progress)}% to next level</p>
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h3 className="font-semibold mb-3">Activity Heatmap (12 weeks)</h3>
        <div className="grid grid-cols-12 gap-1">
          {days.map((d) => {
            const intensity = d.mins === 0 ? 0 : d.mins < 15 ? 1 : d.mins < 30 ? 2 : d.mins < 60 ? 3 : 4;
            const colors = ['bg-neutral-200 dark:bg-neutral-800', 'bg-emerald-200', 'bg-emerald-300', 'bg-emerald-500', 'bg-emerald-700'];
            return (
              <div key={d.date} title={`${d.date}: ${d.mins} min`} className={`aspect-square rounded ${colors[intensity]}`} />
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h3 className="font-semibold mb-3">Top Procrastination Triggers</h3>
        {triggers.length === 0 && <p className="text-sm text-neutral-500">No blockers logged yet.</p>}
        <ul className="space-y-2">
          {triggers.map(([label, count]) => (
            <li key={label} className="flex items-center justify-between text-sm">
              <span>{label}</span>
              <span className="text-neutral-500">{count}</span>
            </li>
          ))}
        </ul>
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