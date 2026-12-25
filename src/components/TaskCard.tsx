import type { Task } from '../types';
import { useStore } from '../store';

/**
 * Card for a Today task. Lists its micro steps and starts a focus session
 * from the whole task or from one step. OnStart gets the step id, or null.
 */
export default function TaskCard({ task, onStart, onBreakDown }: {
  task: Task;
  onStart: (microStepId: string | null) => void;
  onBreakDown: () => void;
}) {
  const { dispatch } = useStore();
  /** Tick or untick a step. Ticking an open step gives 10 XP. */
  const toggleStep = (id: string) => {
    const updated = {
      ...task,
      micro_steps: task.micro_steps.map((m) => (m.id === id ? { ...m, is_done: !m.is_done } : m)),
    };
    dispatch({ type: 'UPDATE_TASK', payload: updated });
    const step = task.micro_steps.find((m) => m.id === id);
    if (step && !step.is_done) {
      dispatch({ type: 'ADD_XP', payload: 10 });
    }
  };

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-xl p-4 border border-neutral-200 dark:border-neutral-800">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-medium">{task.title}</div>
          <div className="text-xs text-neutral-500 mt-1">
            {task.category} · {task.estimated_minutes} min · {task.friction_level} friction
          </div>
        </div>
        <button onClick={onBreakDown} className="text-xs px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          Break It Down
        </button>
      </div>
      {task.micro_steps.length > 0 && (
        <ul className="mt-3 space-y-1">
          {task.micro_steps.map((m) => (
            <li key={m.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={m.is_done} onChange={() => toggleStep(m.id)} />
              <span className={m.is_done ? 'line-through text-neutral-400' : ''}>{m.text}</span>
              <button onClick={() => onStart(m.id)} className="ml-auto text-xs text-indigo-600">Start</button>
            </li>
          ))}
        </ul>
      )}
      {task.micro_steps.length === 0 && (
        <button onClick={() => onStart(null)} className="mt-3 text-sm text-indigo-600">Start 5-Min Ignition →</button>
      )}
    </div>
  );
}