import { useStore, uid } from '../store';
import type { Task } from '../types';

/**
 * End-of-session dialog. Shows the parked distractions and lets the user
 * move any of them into the backlog as a small task.
 */
export default function ParkingLotReview({ notes, onClose }: { notes: string[]; onClose: () => void }) {
  const { dispatch, state } = useStore();
  /** Save one parked note as a 10-minute Personal task in the backlog. */
  const sendToBacklog = (note: string) => {
    const task: Task = {
      id: uid(),
      user_id: state.user!.id,
      title: note,
      category: 'Personal',
      estimated_minutes: 10,
      friction_level: 'Low',
      status: 'Backlog',
      micro_steps: [],
      created_at: Date.now(),
    };
    dispatch({ type: 'ADD_TASK', payload: task });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-md w-full border border-neutral-200 dark:border-neutral-800">
        <h3 className="font-semibold">Parking Lot Review</h3>
        <p className="text-sm text-neutral-500 mt-1">You captured these distractions during focus.</p>
        {notes.length === 0 && <p className="text-sm text-neutral-400 mt-3">None. Nice focus!</p>}
        <ul className="mt-3 space-y-2">
          {notes.map((n, i) => (
            <li key={i} className="flex items-center justify-between text-sm border border-neutral-200 dark:border-neutral-700 rounded-lg px-3 py-2">
              <span>{n}</span>
              <div className="flex gap-2">
                <button onClick={() => sendToBacklog(n)} className="text-xs text-indigo-600">To Backlog</button>
              </div>
            </li>
          ))}
        </ul>
        <button onClick={onClose} className="mt-4 w-full py-2 rounded-lg bg-indigo-600 text-white text-sm">Done</button>
      </div>
    </div>
  );
}