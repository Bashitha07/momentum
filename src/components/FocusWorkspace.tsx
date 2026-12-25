import { useEffect, useState, useRef } from 'react';
import { useStore, uid, todayKey } from '../store';
import type { Task, TimerMode, FocusSession } from '../types';
import { breakDown } from '../lib/ai';
import { chime, startAmbient, stopAmbient } from '../lib/audio';
import { confetti } from '../lib/confetti';
import BrainDumpBar from './BrainDumpBar';
import TaskCard from './TaskCard';
import FocusTimer from './FocusTimer';
import ParkingLot from './ParkingLot';
import FrictionModal from './FrictionModal';
import ParkingLotReview from './ParkingLotReview';

/** Length of each timer preset in seconds. */
const DURATIONS: Record<TimerMode, number> = {
  '5-Min Ignition': 5 * 60,
  'Pomodoro': 25 * 60,
  'Deep Work': 50 * 60,
  'Rest': 5 * 60,
};

/**
 * Focus Workspace: the main working screen.
 * Holds the Rule of 3 queue, the focus timer, the distraction shield,
 * the parking lot, the friction check-in and the session review dialog.
 */
export default function FocusWorkspace() {
  const { state, dispatch } = useStore();
  const user = state.user!;
  const tasks = state.tasks;

  // Rule of 3: never show more than three tasks in Today.
  const todayTasks = tasks.filter((t) => t.status === 'Today' || t.status === 'In-Progress').slice(0, 3);

  // Timer state
  const [mode, setMode] = useState<TimerMode>('5-Min Ignition');
  const [secondsLeft, setSecondsLeft] = useState(DURATIONS['5-Min Ignition']);
  const [running, setRunning] = useState(false);
  const [activeMicroStepId, setActiveMicroStepId] = useState<string | null>(null);
  const [parkingNotes, setParkingNotes] = useState<string[]>([]);
  const [showMomentum, setShowMomentum] = useState(false);
  const [showFriction, setShowFriction] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [showPerf, setShowPerf] = useState(false);
  const [ambient, setAmbient] = useState<'none' | 'rain' | 'brown' | 'lofi'>('none');
  const [breakingDown, setBreakingDown] = useState(false);
  const [splitTaskId, setSplitTaskId] = useState<string | null>(null);
  const [splitSteps, setSplitSteps] = useState<{ text: string }[]>([]);

  const intervalRef = useRef<number | null>(null);
  // Always points at the latest handleTimerFinish. The interval callback reads it,
  // so the timer never runs a stale closure when state changes mid-session.
  const finishRef = useRef<() => void>(() => {});

  const today = todayKey();
  const [intentionText, setIntentionText] = useState(state.intention.date === today ? state.intention.text : '');

  // Show the full duration of the selected mode while the timer is not running.
  useEffect(() => {
    if (!running) setSecondsLeft(DURATIONS[mode]);
  }, [mode, running]);

  // Run the countdown while the timer is running. Clean up on stop or unmount.
  useEffect(() => {
    if (!running) return;
    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          // Timer reached zero. Stop the interval now.
          clearInterval(intervalRef.current!);
          intervalRef.current = null;
          // Defer completion out of the state updater so it sees the latest state.
          window.setTimeout(() => finishRef.current(), 0);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running]);

  /**
   * Called when a timer reaches zero.
   * Marks the session done, gives XP, ticks the active micro step, adds the
   * streak and focus minutes, then opens the right follow-up dialog.
   */
  function handleTimerFinish() {
    setRunning(false);
    chime();
    const session = state.sessions.find((s) => s.id === state.activeSessionId);
    if (session) {
      dispatch({ type: 'UPDATE_SESSION', payload: { ...session, completed: true, distraction_notes: parkingNotes } });
    }
    dispatch({ type: 'ADD_XP', payload: 50 });
    // mark micro-step done
    if (activeMicroStepId && state.activeTaskId) {
      const task = tasks.find((t) => t.id === state.activeTaskId);
      if (task) {
        const updated = {
          ...task,
          micro_steps: task.micro_steps.map((ms) => ms.id === activeMicroStepId ? { ...ms, is_done: true } : ms),
        };
        dispatch({ type: 'UPDATE_TASK', payload: updated });
        dispatch({ type: 'ADD_XP', payload: 10 });
      }
    }
    // streak
    dispatch({ type: 'INCREMENT_STREAK' });
    // total focus minutes
    dispatch({ type: 'UPDATE_USER', payload: { total_focus_minutes: user.total_focus_minutes + Math.round(DURATIONS[mode] / 60) } });

    if (mode === '5-Min Ignition') {
      setShowMomentum(true);
    } else {
      // exit shield, show review
      dispatch({ type: 'SET_SHIELD', payload: false });
      setShowReview(true);
      confetti();
    }
  }
  // Refresh the ref on every render so it never calls an old closure.
  finishRef.current = handleTimerFinish;

  /** Create a session, set the task active, start the timer and raise the shield. */
  function startSession(taskId: string, microStepId: string | null, m: TimerMode) {
    const session: FocusSession = {
      id: uid(),
      user_id: user.id,
      task_id: taskId,
      duration_minutes: DURATIONS[m] / 60,
      mode: m,
      completed: false,
      distraction_notes: [],
      blocker_reason: '',
      timestamp: Date.now(),
    };
    dispatch({ type: 'ADD_SESSION', payload: session });
    dispatch({ type: 'SET_ACTIVE', payload: { taskId, sessionId: session.id } });
    dispatch({ type: 'UPDATE_TASK', payload: { ...tasks.find((t) => t.id === taskId)!, status: 'In-Progress' } });
    setMode(m);
    setSecondsLeft(DURATIONS[m]);
    setParkingNotes([]);
    setActiveMicroStepId(microStepId);
    setRunning(true);
    dispatch({ type: 'SET_SHIELD', payload: true });
    if (ambient !== 'none') startAmbient(ambient);
  }

  /** Pause the timer and open the friction check-in. */
  function pause() {
    setRunning(false);
    setShowFriction(true);
  }

  /**
   * Apply the user's choice from the friction check-in:
   * split = shrink the current step, rest = 5-minute rest timer,
   * swap = switch to a low-friction task, perfectionism = show a reminder,
   * brown = play brown noise. Any other fix just resumes the timer.
   */
  function handleFrictionFix(fix: string, option: string) {
    // log blocker
    const session = state.sessions.find((s) => s.id === state.activeSessionId);
    if (session) {
      dispatch({ type: 'UPDATE_SESSION', payload: { ...session, blocker_reason: option, distraction_notes: parkingNotes } });
    }
    setShowFriction(false);
    if (fix === 'split') {
      // split current micro step
      if (state.activeTaskId && activeMicroStepId) {
        const task = tasks.find((t) => t.id === state.activeTaskId);
        if (task) {
          const ms = task.micro_steps.find((m) => m.id === activeMicroStepId);
          if (ms) {
            // replace with smaller
            const newMs = { id: uid(), text: `Spend 2 minutes just starting: ${ms.text}`, is_done: false };
            const updated = {
              ...task,
              micro_steps: task.micro_steps.map((m) => (m.id === activeMicroStepId ? newMs : m)),
            };
            dispatch({ type: 'UPDATE_TASK', payload: updated });
            setActiveMicroStepId(newMs.id);
          }
        }
      }
      setSecondsLeft(DURATIONS['5-Min Ignition']);
      setMode('5-Min Ignition');
      setRunning(true);
    } else if (fix === 'rest') {
      setMode('Rest');
      setSecondsLeft(DURATIONS['Rest']);
      setRunning(true);
    } else if (fix === 'swap') {
      // find low friction task
      const low = tasks.find((t) => t.friction_level === 'Low' && t.status !== 'Completed');
      if (low) {
        dispatch({ type: 'SET_ACTIVE', payload: { taskId: low.id, sessionId: state.activeSessionId } });
        setActiveMicroStepId(low.micro_steps[0]?.id ?? null);
      }
      setSecondsLeft(DURATIONS['5-Min Ignition']);
      setMode('5-Min Ignition');
      setRunning(true);
    } else if (fix === 'perfectionism') {
      setShowPerf(true);
      setSecondsLeft(DURATIONS['5-Min Ignition']);
      setMode('5-Min Ignition');
      setRunning(true);
    } else if (fix === 'brown') {
      setAmbient('brown');
      startAmbient('brown');
      setRunning(true);
    } else {
      setRunning(true);
    }
  }

  /** After the 5-minute ignition: continue with a 20-minute deep work block. */
  function keepGoing() {
    setShowMomentum(false);
    setMode('Deep Work');
    setSecondsLeft(20 * 60);
    setRunning(true);
    dispatch({ type: 'SET_SHIELD', payload: true });
  }

  /** After the 5-minute ignition: take a 5-minute rest block. */
  function takeBreak() {
    setShowMomentum(false);
    setMode('Rest');
    setSecondsLeft(5 * 60);
    setRunning(true);
    dispatch({ type: 'SET_SHIELD', payload: true });
  }

  /** Add a distracting thought to the session notes. */
  function parkNote(note: string) {
    setParkingNotes((n) => [...n, note]);
  }

  /** Save today's one-line intention. Older intentions are ignored by date. */
  function saveIntention() {
    dispatch({ type: 'SET_INTENTION', payload: { date: today, text: intentionText.trim() } });
  }

  /**
   * "I'm stuck — pick one": choose the easiest, shortest open task
   * and start a 5-minute ignition with it.
   */
  function pickForMe() {
    const candidates = tasks.filter((t) => t.status !== 'Completed');
    if (candidates.length === 0) {
      alert('Add one task first, then I can pick for you.');
      return;
    }
    const rank = { Low: 0, Medium: 1, High: 2 } as const;
    const picked = [...candidates].sort(
      (a, b) => rank[a.friction_level] - rank[b.friction_level] || a.estimated_minutes - b.estimated_minutes
    )[0];
    startSession(picked.id, picked.micro_steps.find((m) => !m.is_done)?.id ?? null, '5-Min Ignition');
  }

  /** Get rule-based micro steps for a task and show the preview dialog. */
  async function handleBreakDown(task: Task) {
    setBreakingDown(true);
    setSplitTaskId(task.id);
    const steps = await breakDown(task.title);
    setSplitSteps(steps.map((s) => ({ text: s.text })));
    setBreakingDown(false);
  }

  /** Move a task to Today. Blocked when Today already has 3 tasks. */
  function promoteToToday(task: Task) {
    const todayCount = tasks.filter((t) => t.status === 'Today').length;
    if (todayCount >= 3) {
      alert('Today queue is full (max 3). Complete or move one first.');
      return;
    }
    dispatch({ type: 'UPDATE_TASK', payload: { ...task, status: 'Today' } });
  }

  /** Save the previewed micro steps on the task, then try to move it to Today. */
  function promoteSplitToToday(task: Task) {
    const micro = splitSteps.map((s) => ({ id: uid(), text: s.text, is_done: false }));
    const updated = { ...task, micro_steps: micro };
    dispatch({ type: 'UPDATE_TASK', payload: updated });
    setSplitTaskId(null);
    setSplitSteps([]);
    // promote if today has room
    promoteToToday(updated);
  }

  const activeTask = tasks.find((t) => t.id === state.activeTaskId) || null;
  const activeMicro = activeTask?.micro_steps.find((m) => m.id === activeMicroStepId) || null;

  /**
   * End the session early from inside the shield.
   * Same rewards as a finished timer, but focus minutes count only the time used.
   */
  function completeNow() {
    setRunning(false);
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    chime();
    const session = state.sessions.find((s) => s.id === state.activeSessionId);
    if (session) {
      dispatch({ type: 'UPDATE_SESSION', payload: { ...session, completed: true, distraction_notes: parkingNotes } });
    }
    dispatch({ type: 'ADD_XP', payload: 50 });
    if (activeMicroStepId && state.activeTaskId) {
      const task = tasks.find((t) => t.id === state.activeTaskId);
      if (task) {
        const updated = {
          ...task,
          micro_steps: task.micro_steps.map((ms) => ms.id === activeMicroStepId ? { ...ms, is_done: true } : ms),
        };
        dispatch({ type: 'UPDATE_TASK', payload: updated });
        dispatch({ type: 'ADD_XP', payload: 10 });
      }
    }
    dispatch({ type: 'INCREMENT_STREAK' });
    dispatch({ type: 'UPDATE_USER', payload: { total_focus_minutes: user.total_focus_minutes + Math.max(1, Math.round((DURATIONS[mode] - secondsLeft) / 60)) } });
    dispatch({ type: 'SET_SHIELD', payload: false });
    setShowReview(true);
    confetti();
  }

  return (
    <div className="p-6">
      <BrainDumpBar />

      <div className="mt-4 bg-white dark:bg-neutral-900 rounded-xl p-4 border border-neutral-200 dark:border-neutral-800">
        <label className="text-xs text-neutral-500">Today's intention</label>
        <div className="mt-1 flex gap-2">
          <input
            value={intentionText}
            onChange={(e) => setIntentionText(e.target.value)}
            onBlur={saveIntention}
            onKeyDown={(e) => { if (e.key === 'Enter') saveIntention(); }}
            placeholder="One line: what matters most today?"
            className="flex-1 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {state.intention.date === today && state.intention.text && (
            <span className="text-xs text-neutral-400 self-center">Saved</span>
          )}
        </div>
      </div>

      <div className="mt-6 grid lg:grid-cols-2 gap-6">
        {/* Left: Rule of 3 */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Today (max 3)</h2>
            <button onClick={pickForMe} className="text-xs px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              I'm stuck — pick one
            </button>
          </div>
          {todayTasks.length === 0 && (
            <div className="text-sm text-neutral-500 bg-white dark:bg-neutral-900 rounded-xl p-6 border border-dashed border-neutral-300 dark:border-neutral-700">
              Your Today queue is clear — pick 1 tiny thing to start.
            </div>
          )}
          <div className="space-y-3">
            {todayTasks.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                onStart={(msId) => startSession(t.id, msId, '5-Min Ignition')}
                onBreakDown={() => handleBreakDown(t)}
              />
            ))}
          </div>

          {/* Split review modal */}
          {splitTaskId && (
            <div className="mt-4 bg-white dark:bg-neutral-900 rounded-xl p-4 border border-neutral-200 dark:border-neutral-800">
              <h3 className="font-semibold text-sm">Micro-steps</h3>
              {breakingDown ? (
                <div className="mt-2 space-y-2">
                  {[1,2,3].map((i) => <div key={i} className="h-4 bg-neutral-200 dark:bg-neutral-800 rounded animate-pulse" />)}
                </div>
              ) : (
                <>
                  <ul className="mt-2 space-y-1 text-sm">
                    {splitSteps.map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-neutral-400">{i + 1}.</span> {s.text}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => promoteSplitToToday(tasks.find((t) => t.id === splitTaskId)!)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm"
                    >
                      Promote to Today
                    </button>
                    <button onClick={() => { setSplitTaskId(null); setSplitSteps([]); }} className="px-3 py-1.5 rounded-lg border text-sm">
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Backlog quick list */}
          <details className="mt-6">
            <summary className="cursor-pointer text-sm text-neutral-500">Backlog ({tasks.filter((t) => t.status === 'Backlog').length})</summary>
            <div className="mt-3 space-y-2">
              {tasks.filter((t) => t.status === 'Backlog').map((t) => (
                <div key={t.id} className="flex items-center justify-between bg-white dark:bg-neutral-900 rounded-lg p-3 border border-neutral-200 dark:border-neutral-800">
                  <span className="text-sm">{t.title}</span>
                  <div className="flex gap-2">
                    <button onClick={() => handleBreakDown(t)} className="text-xs text-indigo-600">Break It Down</button>
                    <button onClick={() => promoteToToday(t)} className="text-xs text-neutral-500">Promote</button>
                  </div>
                </div>
              ))}
            </div>
          </details>
        </div>

        {/* Right: Timer + Parking Lot */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Focus Timer</h2>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as TimerMode)}
              disabled={running}
              className="text-sm border border-neutral-300 dark:border-neutral-700 rounded-lg px-2 py-1 bg-transparent"
            >
              <option value="5-Min Ignition">5-Min Ignition</option>
              <option value="Pomodoro">Pomodoro 25/5</option>
              <option value="Deep Work">Deep Work 50/10</option>
            </select>
          </div>

          <FocusTimer secondsLeft={secondsLeft} running={running} mode={mode} />

          <div className="mt-4 flex gap-2 justify-center">
            {import.meta.env.DEV && (
              <button onClick={() => finishRef.current()} className="px-3 py-2.5 rounded-xl border border-dashed border-amber-400 text-amber-600 text-xs font-medium hover:bg-amber-50 dark:hover:bg-amber-900/20">
                Debug finish
              </button>
            )}
            {!running ? (
              <button
                onClick={() => {
                  const t = activeTask || todayTasks[0];
                  if (!t) { alert('Pick a task first.'); return; }
                  startSession(t.id, t.micro_steps.find((m) => !m.is_done)?.id ?? null, mode);
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700"
              >
                Start
              </button>
            ) : (
              <button onClick={pause} className="px-5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 font-medium">
                Pause
              </button>
            )}
          </div>

          <div className="mt-4">
            <label className="text-xs text-neutral-500">Ambient sound</label>
            <div className="flex gap-2 mt-1">
              {(['none', 'rain', 'brown', 'lofi'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    setAmbient(k);
                    if (k === 'none') stopAmbient();
                    else if (running) startAmbient(k);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs border ${ambient === k ? 'bg-indigo-600 text-white border-indigo-600' : 'border-neutral-300 dark:border-neutral-700'}`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <ParkingLot onPark={parkNote} />
            {parkingNotes.length > 0 && (
              <ul className="mt-2 text-xs text-neutral-500 space-y-1">
                {parkingNotes.map((n, i) => <li key={i}>• {n}</li>)}
              </ul>
            )}
          </div>

          {activeTask && (
            <div className="mt-4 text-sm text-neutral-500">
              Working on: <span className="font-medium text-neutral-800 dark:text-neutral-200">{activeTask.title}</span>
            </div>
          )}
        </div>
      </div>

      {showMomentum && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-sm w-full border border-neutral-200 dark:border-neutral-800">
            <h3 className="font-semibold">You beat the hardest part!</h3>
            <p className="text-sm text-neutral-500 mt-2">Keep going for 20 more minutes, or take a 5-minute break?</p>
            <div className="mt-4 flex gap-2">
              <button onClick={keepGoing} className="flex-1 py-2 rounded-lg bg-indigo-600 text-white text-sm">Keep Going</button>
              <button onClick={takeBreak} className="flex-1 py-2 rounded-lg border text-sm">Take a Break</button>
            </div>
          </div>
        </div>
      )}

      {showFriction && (
        <FrictionModal
          onClose={() => { setShowFriction(false); setRunning(true); }}
          onFix={handleFrictionFix}
        />
      )}

      {showPerf && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-sm w-full border border-neutral-200 dark:border-neutral-800 text-center">
            <p className="text-sm">Done is better than perfect — aim for a messy first draft.</p>
            <button onClick={() => setShowPerf(false)} className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm">Got it</button>
          </div>
        </div>
      )}

      {showReview && (
        <ParkingLotReview
          notes={parkingNotes}
          onClose={() => { setShowReview(false); setParkingNotes([]); dispatch({ type: 'SET_ACTIVE', payload: { taskId: null, sessionId: null } }); }}
        />
      )}

      {state.distractionShield && (
        <div className="fixed inset-0 z-50 bg-neutral-50 dark:bg-neutral-950 flex flex-col items-center justify-center p-6">
          <div className="text-xs text-neutral-500 mb-2">Distraction Shield · {mode}</div>
          <div className="text-2xl font-medium text-center max-w-xl mb-6">{activeMicro ? activeMicro.text : activeTask?.title}</div>
          <FocusTimer secondsLeft={secondsLeft} running={running} mode={mode} />
          <div className="mt-6 flex gap-3">
            <button onClick={pause} className="px-5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 font-medium">Pause</button>
            <button onClick={completeNow} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-medium">Complete</button>
            {import.meta.env.DEV && (
              <button onClick={() => finishRef.current()} className="px-4 py-2.5 rounded-xl border border-dashed border-amber-400 text-amber-600 text-xs font-medium">Debug finish</button>
            )}
          </div>
          <div className="mt-8 w-full max-w-md">
            <ParkingLot onPark={parkNote} />
          </div>
        </div>
      )}
    </div>
  );
}