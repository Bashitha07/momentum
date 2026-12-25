import { useStore } from '../store';

/** Side navigation. Also holds the data export, theme toggle and log out buttons. */
export default function Sidebar() {
  const { state, dispatch } = useStore();
  const user = state.user!;

  /** Download the whole saved state as a JSON file. */
  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'momentum-data.json';
    a.click();
    URL.revokeObjectURL(url);
  }
  // `as const` keeps the ids typed as View values for SET_VIEW.
  const nav = [
    { id: 'workspace', label: 'Focus Workspace' },
    { id: 'timetable', label: 'AI Timetable' },
    { id: 'backlog', label: 'Backlog' },
    { id: 'analytics', label: 'Analytics' },
  ] as const;

  return (
    <aside className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 p-4 flex flex-col md:flex-col gap-4">
      <div className="font-bold text-lg">Momentum</div>
      <div className="text-sm text-neutral-500">{user.name}</div>
      <div className="text-xs text-neutral-500">Level {user.level} · {user.xp_points} XP</div>
      <div className="text-xs text-neutral-500">Streak: {user.streak_count} days</div>

      <nav className="flex flex-row md:flex-col gap-1 mt-2 flex-wrap">
        {nav.map((n) => (
          <button
            key={n.id}
            onClick={() => dispatch({ type: 'SET_VIEW', payload: n.id as any })}
            className={`text-left px-3 py-2 rounded-lg text-sm ${
              state.view === n.id ? 'bg-indigo-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            {n.label}
          </button>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-2">
        <button
          onClick={exportData}
          className="px-3 py-2 rounded-lg text-sm border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          Export data
        </button>
        <button
          onClick={() => dispatch({ type: 'TOGGLE_DARK' })}
          className="px-3 py-2 rounded-lg text-sm border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          {state.darkMode ? 'Light Mode' : 'Dark Mode'}
        </button>
        <button
          onClick={() => dispatch({ type: 'LOGOUT' })}
          className="px-3 py-2 rounded-lg text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          Log out
        </button>
      </div>
    </aside>
  );
}