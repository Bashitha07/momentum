import { useState } from 'react';
import { useStore } from '../store';
import type { Category, FrictionLevel, TaskStatus, Task } from '../types';
import { breakDown } from '../lib/ai';
import { uid } from '../store';

/**
 * Backlog page: full task list with filters, quick wins, inline edit,
 * micro-step splitting and status changes. Edit saves rebuild the timetable plan.
 */
export default function Backlog() {
  const { state, dispatch } = useStore();
  const [catFilter, setCatFilter] = useState<Category | 'All'>('All');
  const [frictionFilter, setFrictionFilter] = useState<FrictionLevel | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'All'>('All');
  const [splittingId, setSplittingId] = useState<string | null>(null);
  const [splitSteps, setSplitSteps] = useState<string[]>([]);
  const [quickWins, setQuickWins] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMinutes, setEditMinutes] = useState(15);
  const [editCategory, setEditCategory] = useState<Category>('Work');
  const [editFriction, setEditFriction] = useState<FrictionLevel>('Low');
  const [editDue, setEditDue] = useState('');
  const [editImportance, setEditImportance] = useState<1 | 2 | 3>(2);

  // Apply the dropdown filters, then the optional quick-wins filter.
  const filtered = state.tasks.filter((t) => {
    if (catFilter !== 'All' && t.category !== catFilter) return false;
    if (frictionFilter !== 'All' && t.friction_level !== frictionFilter) return false;
    if (statusFilter !== 'All' && t.status !== statusFilter) return false;
    if (quickWins && (t.estimated_minutes > 10 || t.friction_level !== 'Low')) return false;
    return true;
  });

  /** Copy the task fields into the edit form. */
  function startEdit(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditMinutes(task.estimated_minutes);
    setEditCategory(task.category);
    setEditFriction(task.friction_level);
    setEditDue(task.due ? new Date(task.due).toISOString().slice(0, 10) : '');
    setEditImportance(task.importance ?? 2);
  }

  /** Turn a date input value (YYYY-MM-DD) into an end-of-day timestamp. */
  function dueStamp(date: string): number | undefined {
    if (!date) return undefined;
    const d = new Date(`${date}T23:59:59`);
    return Number.isNaN(d.getTime()) ? undefined : d.getTime();
  }

  /** Save the edit form. A blank title cancels the save. */
  function saveEdit(task: Task) {
    if (!editTitle.trim()) return;
    dispatch({
      type: 'UPDATE_TASK',
      payload: {
        ...task,
        title: editTitle.trim(),
        estimated_minutes: Math.max(1, editMinutes),
        category: editCategory,
        friction_level: editFriction,
        due: dueStamp(editDue),
        importance: editImportance,
      },
    });
    setEditingId(null);
  }

  /** Ask the local rule helper for micro steps and show them as a preview. */
  async function handleSplit(task: Task) {
    setSplittingId(task.id);
    setSplitSteps([]);
    const steps = await breakDown(task.title);
    setSplitSteps(steps.map((s) => s.text));
  }

  /** Replace the task's micro steps with the previewed ones. */
  function applySplit(task: Task) {
    const micro = splitSteps.map((text) => ({ id: uid(), text, is_done: false }));
    dispatch({ type: 'UPDATE_TASK', payload: { ...task, micro_steps: micro } });
    setSplittingId(null);
    setSplitSteps([]);
  }

  function deleteTask(id: string) {
    dispatch({ type: 'DELETE_TASK', payload: id });
  }

  function setStatus(task: Task, status: TaskStatus) {
    dispatch({ type: 'UPDATE_TASK', payload: { ...task, status } });
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Backlog & Brain Dump</h1>
      <div className="flex flex-wrap gap-2 mb-4">
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value as any)} className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent text-sm">
          <option value="All">All Categories</option>
          <option>Work</option><option>Study</option><option>Personal</option>
        </select>
        <select value={frictionFilter} onChange={(e) => setFrictionFilter(e.target.value as any)} className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent text-sm">
          <option value="All">All Friction</option>
          <option>Low</option><option>Medium</option><option>High</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-transparent text-sm">
          <option value="All">All Status</option>
          <option>Backlog</option><option>Today</option><option>In-Progress</option><option>Completed</option>
        </select>
        <button
          onClick={() => setQuickWins((v) => !v)}
          className={`px-3 py-2 rounded-lg text-sm border ${quickWins ? 'bg-indigo-600 text-white border-indigo-600' : 'border-neutral-200 dark:border-neutral-700 bg-transparent'}`}
        >
          Quick wins (10 min or less)
        </button>
      </div>

      {filtered.length === 0 && (
        <div className="text-sm text-neutral-500 bg-white dark:bg-neutral-900 rounded-xl p-6 border border-dashed border-neutral-300 dark:border-neutral-700">
          No tasks match. Capture one above.
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((task) => (
          <div key={task.id} className="bg-white dark:bg-neutral-900 rounded-xl p-4 border border-neutral-200 dark:border-neutral-800">
            {/* Stack title and actions on phones. Side by side from the sm breakpoint up. */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
              <div className="min-w-0">
                <div className="font-medium break-words">{task.title}</div>
                <div className="text-xs text-neutral-500 mt-1">
                  {task.category} · {task.estimated_minutes} min · {task.friction_level} friction · {task.status}
                  {task.due ? ` · due ${new Date(task.due).toLocaleDateString()}` : ''}
                  {` · importance ${task.importance ?? 2}/3`}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <button onClick={() => startEdit(task)} className="text-xs px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700">Edit</button>
                <button onClick={() => handleSplit(task)} className="text-xs px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700">Break It Down</button>
                <select value={task.status} onChange={(e) => setStatus(task, e.target.value as TaskStatus)} className="text-xs border border-neutral-300 dark:border-neutral-700 bg-transparent rounded px-2 py-1">
                  <option>Backlog</option><option>Today</option><option>In-Progress</option><option>Completed</option>
                </select>
                <button onClick={() => deleteTask(task.id)} className="text-xs text-red-500">Delete</button>
              </div>
            </div>
            {editingId === task.id && (
              <div className="mt-3 space-y-2">
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <input
                    type="number"
                    min={1}
                    value={editMinutes}
                    onChange={(e) => setEditMinutes(Number(e.target.value))}
                    className="w-24 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
                  />
                  <select value={editCategory} onChange={(e) => setEditCategory(e.target.value as Category)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm">
                    <option>Work</option><option>Study</option><option>Personal</option>
                  </select>
                  <select value={editFriction} onChange={(e) => setEditFriction(e.target.value as FrictionLevel)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm">
                    <option>Low</option><option>Medium</option><option>High</option>
                  </select>
                  <input
                    type="date"
                    value={editDue}
                    onChange={(e) => setEditDue(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
                  />
                  <select value={editImportance} onChange={(e) => setEditImportance(Number(e.target.value) as 1 | 2 | 3)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm">
                    <option value={1}>Low importance</option>
                    <option value={2}>Medium importance</option>
                    <option value={3}>High importance</option>
                  </select>
                  <button onClick={() => saveEdit(task)} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm">Save</button>
                  <button onClick={() => setEditingId(null)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm">Cancel</button>
                </div>
              </div>
            )}
            {splittingId === task.id && (
              <div className="mt-3">
                {splitSteps.length === 0 ? (
                  <div className="space-y-2">{[1,2,3].map((i) => <div key={i} className="h-4 bg-neutral-200 dark:bg-neutral-800 rounded animate-pulse" />)}</div>
                ) : (
                  <>
                    <ul className="text-sm space-y-1">
                      {splitSteps.map((s, i) => <li key={i}>{i + 1}. {s}</li>)}
                    </ul>
                    <button onClick={() => applySplit(task)} className="mt-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm">Save Steps</button>
                  </>
                )}
              </div>
            )}
            {task.micro_steps.length > 0 && (
              <ul className="mt-2 text-xs text-neutral-500 space-y-1">
                {task.micro_steps.map((m) => <li key={m.id}>• {m.text}{m.is_done ? ' ✓' : ''}</li>)}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}