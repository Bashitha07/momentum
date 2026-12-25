import React, { useState } from 'react';
import { useStore, uid } from '../store';
import type { User } from '../types';

/**
 * Local sign-up / log-in form.
 * There is no real account: submit creates a fresh user profile in this browser.
 * The isLogin flag only changes the labels and hides the name field.
 */
export default function Auth() {
  const { dispatch } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [isLogin, setIsLogin] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const user: User = {
      id: uid(),
      name: name || 'Friend',
      email: email || 'user@example.com',
      streak_count: 0,
      total_focus_minutes: 0,
      xp_points: 0,
      level: 1,
    };
    dispatch({ type: 'SET_USER', payload: user });
  };

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex items-center justify-center px-6">
      <div className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-2xl p-8 border border-neutral-200 dark:border-neutral-800 shadow-sm">
        <h2 className="text-2xl font-bold">{isLogin ? 'Welcome back' : 'Create your account'}</h2>
        <p className="text-sm text-neutral-500 mt-1">Start beating procrastination today.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {!isLogin && (
            <div>
              <label className="text-sm font-medium">Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" placeholder="Ada" />
            </div>
          )}
          <div>
            <label className="text-sm font-medium">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" placeholder="you@example.com" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">
            {isLogin ? 'Log In' : 'Sign Up'}
          </button>
        </form>
        <button onClick={() => setIsLogin((v) => !v)} className="mt-4 text-sm text-indigo-600 hover:underline w-full text-center">
          {isLogin ? 'Need an account? Sign up' : 'Already have an account? Log in'}
        </button>
        <button onClick={() => dispatch({ type: 'SET_VIEW', payload: 'landing' })} className="mt-2 text-sm text-neutral-500 w-full text-center">
          Back to home
        </button>
      </div>
    </div>
  );
}