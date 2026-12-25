import React, { createContext, useContext, useReducer, useEffect } from 'react';
import type { AppState, User, Task, FocusSession, View, Schedule, ScheduleSettings } from './types';
import { generateSchedule } from './lib/scheduler';

/**
 * Global app state.
 * There is no backend. State lives in memory and is saved to localStorage
 * on every change, so a refresh keeps the user, tasks and plan.
 */

/** localStorage key. Bump the version suffix if the saved shape changes. */
const STORAGE_KEY = 'momentum_state_v1';

/** Default planner inputs, used on first run and when a saved state has none. */
const defaultScheduleSettings: ScheduleSettings = {
  dayStart: '09:00',
  dayEnd: '18:00',
  energyPeak: 'Morning',
  blockMinutes: 50,
  breakMinutes: 10,
  bufferMinutes: 45,
  scrollWindow: true,
};

/** Starting state: no user, no tasks, no plan. The landing page shows first. */
export const initialState: AppState = {
  user: null,
  tasks: [],
  sessions: [],
  darkMode: false,
  view: 'landing',
  activeTaskId: null,
  activeSessionId: null,
  distractionShield: false,
  intention: { date: '', text: '' },
  schedule: null,
  scheduleSettings: defaultScheduleSettings,
};

/** Every state change goes through one of these actions. */
type Action =
  | { type: 'HYDRATE'; payload: Partial<AppState> }
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'LOGOUT' }
  | { type: 'SET_VIEW'; payload: View }
  | { type: 'TOGGLE_DARK' }
  | { type: 'ADD_TASK'; payload: Task }
  | { type: 'UPDATE_TASK'; payload: Task }
  | { type: 'DELETE_TASK'; payload: string }
  | { type: 'SET_TASKS'; payload: Task[] }
  | { type: 'ADD_SESSION'; payload: FocusSession }
  | { type: 'UPDATE_SESSION'; payload: FocusSession }
  | { type: 'SET_ACTIVE'; payload: { taskId: string | null; sessionId: string | null } }
  | { type: 'SET_SHIELD'; payload: boolean }
  | { type: 'UPDATE_USER'; payload: Partial<User> }
  | { type: 'ADD_XP'; payload: number }
  | { type: 'INCREMENT_STREAK' }
  | { type: 'SET_INTENTION'; payload: { date: string; text: string } }
  | { type: 'SET_SCHEDULE'; payload: Schedule | null }
  | { type: 'SET_SCHEDULE_SETTINGS'; payload: ScheduleSettings };

/**
 * Rebuild an existing plan when the task list changes, so the timetable
 * never shows stale data after an add, edit or delete.
 * If no plan exists yet, return null. The Timetable page builds the first plan.
 */
function withFreshSchedule(state: AppState, tasks: Task[]): Schedule | null {
  if (!state.schedule) return null;
  return generateSchedule(tasks, state.scheduleSettings);
}

/** Pure state transitions. Keep this function free of side effects. */
function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.payload };
    case 'SET_USER':
      // A signed-in user always lands in the workspace. Logging out lands on the landing page.
      return { ...state, user: action.payload, view: action.payload ? 'workspace' : 'landing' };
    case 'LOGOUT':
      // Drop all user data. Keep only the theme preference.
      return { ...initialState, darkMode: state.darkMode };
    case 'SET_VIEW':
      return { ...state, view: action.payload };
    case 'TOGGLE_DARK':
      return { ...state, darkMode: !state.darkMode };
    case 'ADD_TASK': {
      const tasks = [action.payload, ...state.tasks];
      return { ...state, tasks, schedule: withFreshSchedule(state, tasks) };
    }
    case 'UPDATE_TASK': {
      const tasks = state.tasks.map((t) => (t.id === action.payload.id ? action.payload : t));
      return { ...state, tasks, schedule: withFreshSchedule(state, tasks) };
    }
    case 'DELETE_TASK': {
      const tasks = state.tasks.filter((t) => t.id !== action.payload);
      return { ...state, tasks, schedule: withFreshSchedule(state, tasks) };
    }
    case 'SET_TASKS': {
      return { ...state, tasks: action.payload, schedule: withFreshSchedule(state, action.payload) };
    }
    case 'ADD_SESSION':
      return { ...state, sessions: [action.payload, ...state.sessions] };
    case 'UPDATE_SESSION':
      return { ...state, sessions: state.sessions.map((s) => (s.id === action.payload.id ? action.payload : s)) };
    case 'SET_ACTIVE':
      return { ...state, activeTaskId: action.payload.taskId, activeSessionId: action.payload.sessionId };
    case 'SET_SHIELD':
      return { ...state, distractionShield: action.payload };
    case 'UPDATE_USER':
      // Merge into the current user. Do nothing if nobody is signed in.
      return { ...state, user: state.user ? { ...state.user, ...action.payload } : null };
    case 'ADD_XP': {
      if (!state.user) return state;
      const xp = state.user.xp_points + action.payload;
      // One level every 500 XP, starting at level 1.
      const level = Math.floor(xp / 500) + 1;
      return { ...state, user: { ...state.user, xp_points: xp, level } };
    }
    case 'INCREMENT_STREAK': {
      if (!state.user) return state;
      return { ...state, user: { ...state.user, streak_count: state.user.streak_count + 1 } };
    }
    case 'SET_INTENTION':
      return { ...state, intention: action.payload };
    case 'SET_SCHEDULE':
      return { ...state, schedule: action.payload };
    case 'SET_SCHEDULE_SETTINGS':
      return { ...state, scheduleSettings: action.payload };
    default:
      return state;
  }
}

/** What components get from `useStore()`. */
interface StoreContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

/**
 * Read saved state from localStorage and fill in any missing fields.
 * Runs synchronously in the useReducer initializer so the first render is correct.
 * A signed-in user always opens in the workspace; no user opens the landing page.
 */
function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...initialState,
      ...parsed,
      schedule: parsed.schedule ?? null,
      scheduleSettings: parsed.scheduleSettings ?? defaultScheduleSettings,
      intention: parsed.intention ?? initialState.intention,
      view: parsed.user ? 'workspace' : 'landing',
    };
  } catch {
    // Bad or blocked storage must not crash the app. Start clean instead.
    return initialState;
  }
}

/** Holds the reducer and writes every state change to localStorage. */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore: storage may be full or blocked */
    }
  }, [state]);

  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
}

/** Get the app state and dispatch. Must be used inside StoreProvider. */
export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}

/** Shortcut for the signed-in user. Null when nobody is signed in. */
export function useUser() {
  const { state } = useStore();
  return state.user;
}

/** Small id generator. Good enough for local-only data. */
export const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Today as YYYY-MM-DD in UTC. Used for the daily intention and schedule date. */
export const todayKey = () => new Date().toISOString().slice(0, 10);
