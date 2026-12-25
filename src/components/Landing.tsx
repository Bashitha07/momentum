import React, { useState } from 'react';
import { useStore } from '../store';

/**
 * Public landing page with a short pitch and a working 5-minute demo timer.
 * The demo timer is local state only; it does not touch the store.
 * Every entry button sets the view away from "landing" so Auth renders.
 */
export default function Landing() {
  const { dispatch } = useStore();
  const [demoSeconds, setDemoSeconds] = useState(300);
  const [demoRunning, setDemoRunning] = useState(false);

  // Tick the demo timer once per second while it runs. Reset to 5:00 at zero.
  React.useEffect(() => {
    if (!demoRunning) return;
    const id = setInterval(() => {
      setDemoSeconds((s) => {
        if (s <= 1) {
          setDemoRunning(false);
          return 300;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [demoRunning]);

  const mm = String(Math.floor(demoSeconds / 60)).padStart(2, '0');
  const ss = String(demoSeconds % 60).padStart(2, '0');

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      <nav className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="font-bold text-xl">Momentum</div>
        <div className="flex gap-3">
          {/* No user yet, so any view other than "landing" shows the Auth form. */}
          <button onClick={() => dispatch({ type: 'HYDRATE', payload: { view: 'backlog' } })} className="text-sm text-neutral-600 dark:text-neutral-300">Log In</button>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 py-16 text-center">
        <h1 className="text-5xl md:text-6xl font-bold tracking-tight">Beat procrastination in 5 minutes.</h1>
        <p className="mt-6 text-lg text-neutral-600 dark:text-neutral-400 max-w-2xl mx-auto">
          Momentum uses the 5-Minute Rule: commit to just five minutes of work. Starting is the hardest part — once you begin, momentum carries you forward.
        </p>
        {/* Both buttons open the Auth form. Auth starts in sign-up mode. */}
        <div className="mt-8 flex gap-3 justify-center">
          <button
            onClick={() => dispatch({ type: 'HYDRATE', payload: { view: 'backlog' } })}
            className="px-6 py-3 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700"
          >
            Get Started — Sign Up
          </button>
          <button
            onClick={() => dispatch({ type: 'HYDRATE', payload: { view: 'backlog' } })}
            className="px-6 py-3 rounded-xl border border-neutral-300 dark:border-neutral-700 font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            Log In
          </button>
        </div>

        <p className="mt-3 text-xs text-neutral-500">No credit card. Data stays in your browser.</p>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-12">
        <div className="bg-white dark:bg-neutral-900 rounded-2xl p-8 shadow-sm border border-neutral-200 dark:border-neutral-800 max-w-md mx-auto">
          <h3 className="font-semibold text-center mb-4">Try the 5-Minute Ignition</h3>
          <div className="text-6xl font-mono text-center tabular-nums">{mm}:{ss}</div>
          <div className="mt-6 flex gap-3 justify-center">
            <button
              onClick={() => setDemoRunning((r) => !r)}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium"
            >
              {demoRunning ? 'Pause' : 'Start'}
            </button>
            <button
              onClick={() => { setDemoRunning(false); setDemoSeconds(300); }}
              className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm"
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16 grid md:grid-cols-3 gap-6">
        {[
          { title: 'Brain Dump', desc: 'Capture overwhelming tasks in one line. AI splits them into 2-minute steps.' },
          { title: 'Rule of 3', desc: 'Only 3 tasks in Today. No decision paralysis.' },
          { title: 'Distraction Shield', desc: 'Full-screen focus. Park distracting thoughts without breaking flow.' },
        ].map((f) => (
          <div key={f.title} className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
            <h4 className="font-semibold">{f.title}</h4>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{f.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}