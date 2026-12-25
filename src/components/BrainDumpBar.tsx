import React, { useState } from 'react';
import { useStore, uid } from '../store';
import { estimateMinutes, frictionLevel } from '../lib/ai';
import type { Task, Category } from '../types';

/**
 * One-line capture bar. It guesses time and friction from the title,
 * saves the task to the backlog, and clears the input.
 */
export default function BrainDumpBar() {
  const { dispatch, state } = useStore();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<Category>('Work');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const task: Task = {
      id: uid(),
      user_id: state.user!.id,
      title: text.trim(),
      category,
      estimated_minutes: estimateMinutes(text),
      friction_level: frictionLevel(text),
      status: 'Backlog',
      micro_steps: [],
      created_at: Date.now(),
    };
    dispatch({ type: 'ADD_TASK', payload: task });
    setText('');
  };

  return (
    <form onSubmit={submit} className="flex gap-2 items-center">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Brain dump a task... (e.g. Write the report)"
        className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="px-3 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm">
        <option>Work</option>
        <option>Study</option>
        <option>Personal</option>
      </select>
      <button type="submit" className="px-5 py-3 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700">
        Capture
      </button>
    </form>
  );
}