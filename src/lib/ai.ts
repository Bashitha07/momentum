import type { MicroStep } from '../types';
import { uid } from '../store';

/**
 * Local, rule-based helpers that imitate an "AI assistant".
 * There is no network call and no API key. The rules are simple text
 * heuristics so the app works offline and free.
 */

/** Split a task title into steps. Uses separators like "and", "then", commas. */
function splitTitle(title: string): string[] {
  const t = title.trim();
  const parts = t.split(/,|\band\b|\bthen\b|;/i).map((s) => s.trim()).filter(Boolean);
  // Only use the split if it gives a sane number of steps.
  if (parts.length >= 2 && parts.length <= 5) {
    return parts.map((p) => capitalize(p));
  }
  // Fallback: a generic 5-step breakdown that fits most tasks.
  return [
    `Open the file/app needed for "${t}"`,
    `Write a rough first draft / outline`,
    `Do the core 5 minutes of work`,
    `Review and tidy up`,
    `Mark complete and note next step`,
  ].slice(0, 4);
}

/** Upper-case the first letter of a string. */
function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Break a task into 3 to 5 micro steps.
 * Waits ~0.9s on purpose so the UI can show its loading placeholders.
 */
export async function breakDown(title: string): Promise<MicroStep[]> {
  await new Promise((r) => setTimeout(r, 400));
  const steps = splitTitle(title);
  const chosen = steps.slice(0, 5);
  // Keep the minimum of 3 steps.
  while (chosen.length < 3) chosen.push(`Continue working on "${title}"`);
  return chosen.map((text) => ({
    id: uid(),
    text,
    is_done: false,
  }));
}

/** Shrink one step into a 2-minute starter action. */
export async function splitSmaller(text: string): Promise<string> {
  await new Promise((r) => setTimeout(r, 300));
  return `Spend 2 minutes just opening and looking at: ${text}`;
}

/** Guess a time estimate from the title length. */
export function estimateMinutes(title: string): number {
  const len = title.length;
  if (len < 20) return 15;
  if (len < 60) return 30;
  return 45;
}

/** Guess friction from the title length. Longer titles usually feel harder. */
export function frictionLevel(title: string): 'Low' | 'Medium' | 'High' {
  const len = title.length;
  if (len > 60) return 'High';
  if (len > 30) return 'Medium';
  return 'Low';
}
