/**
 * Shared type definitions for Momentum.
 * All app data stays in the browser (localStorage), so these types are also
 * the shape of the saved state.
 */

/** Task category used for grouping and filters. */
export type Category = 'Work' | 'Study' | 'Personal';
/** How hard a task feels to start. Drives the planner and the "pick one" helper. */
export type FrictionLevel = 'Low' | 'Medium' | 'High';
/** Where a task sits in the workflow. "Today" is capped by the Rule of 3. */
export type TaskStatus = 'Backlog' | 'Today' | 'In-Progress' | 'Completed';
/** Timer presets. Rest is used by the friction check-in. */
export type TimerMode = '5-Min Ignition' | 'Pomodoro' | 'Deep Work' | 'Rest';

/** One small step inside a task. Checking it off gives a little XP. */
export interface MicroStep {
  id: string;
  text: string;
  is_done: boolean;
}

/** A single task. Created by the brain dump bar or by splitting a distraction. */
export interface Task {
  id: string;
  user_id: string;
  title: string;
  category: Category;
  estimated_minutes: number;
  friction_level: FrictionLevel;
  status: TaskStatus;
  micro_steps: MicroStep[];
  created_at: number;
  /** Optional deadline, as a timestamp. */
  due?: number;
  /** Optional importance, 1 = low, 3 = high. */
  importance?: 1 | 2 | 3;
}

/** One focus attempt. Saved when a session starts and updated when it ends. */
export interface FocusSession {
  id: string;
  user_id: string;
  task_id: string;
  duration_minutes: number;
  mode: TimerMode;
  completed: boolean;
  distraction_notes: string[];
  blocker_reason: string;
  timestamp: number;
}

/** Local profile. There is no server account; a user lives only in this browser. */
export interface User {
  id: string;
  name: string;
  email: string;
  streak_count: number;
  total_focus_minutes: number;
  xp_points: number;
  level: number;
}

/** Top-level screens. "landing" shows the marketing page, the rest need a user. */
export type View = 'landing' | 'workspace' | 'timetable' | 'backlog' | 'analytics';

/** Part of the day when a person has the most energy. */
export type EnergyPeak = 'Morning' | 'Afternoon' | 'Evening';
/** Kind of block the timetable planner can place on a day. */
export type BlockType = 'Focus' | 'Break' | 'Scroll' | 'Buffer';

/** User-tunable inputs for the timetable planner. */
export interface ScheduleSettings {
  dayStart: string;
  dayEnd: string;
  energyPeak: EnergyPeak;
  blockMinutes: number;
  breakMinutes: number;
  bufferMinutes: number;
  scrollWindow: boolean;
}

/** One row on the day plan. */
export interface ScheduleBlock {
  id: string;
  type: BlockType;
  /** Minutes from midnight. */
  start: number;
  /** Minutes from midnight. */
  end: number;
  title: string;
  taskId: string | null;
  note: string;
}

/** A complete day plan. Rebuilt automatically when tasks change. */
export interface Schedule {
  /** Day the plan was built for, as YYYY-MM-DD (UTC). */
  date: string;
  created_at: number;
  /** Settings used to build the plan. */
  settings: ScheduleSettings;
  blocks: ScheduleBlock[];
  /** Ids of tasks that did not fit into the day. */
  unscheduled: string[];
  focusMinutes: number;
}

/** Everything the app saves to localStorage under one key. */
export interface AppState {
  user: User | null;
  tasks: Task[];
  sessions: FocusSession[];
  darkMode: boolean;
  view: View;
  activeTaskId: string | null;
  activeSessionId: string | null;
  distractionShield: boolean;
  intention: { date: string; text: string };
  schedule: Schedule | null;
  scheduleSettings: ScheduleSettings;
}
