import { useStore } from '../store';
import Sidebar from './Sidebar';
import FocusWorkspace from './FocusWorkspace';
import Timetable from './Timetable';
import Backlog from './Backlog';
import Analytics from './Analytics';

/** Signed-in layout: sidebar navigation on the left, the current page on the right. */
export default function AppShell() {
  const { state } = useStore();
  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col md:flex-row">
      <Sidebar />
      <main className="flex-1 min-h-screen">
        {state.view === 'workspace' && <FocusWorkspace />}
        {state.view === 'timetable' && <Timetable />}
        {state.view === 'backlog' && <Backlog />}
        {state.view === 'analytics' && <Analytics />}
      </main>
    </div>
  );
}
