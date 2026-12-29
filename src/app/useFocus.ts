import { useCallback, useState } from 'react';
import type { Task } from '../game/path';

/** One task and a clock. It lives on this device only, gives no XP and is not an event. */
export interface FocusSession { task: Task; startedAt: number; minutes: number }

export const LENGTHS = [5, 15, 25, 45] as const;
const KEY = 'life-rpg-focus';
const LENGTH_KEY = 'life-rpg-focus-minutes';
/** An older session is forgotten: the player went on with the day. */
const OLD_MS = 12 * 3_600_000;

function isSession(x: unknown): x is FocusSession {
  const s = x as FocusSession | null;
  return typeof s?.startedAt === 'number' && typeof s.minutes === 'number' && typeof s.task?.id === 'string';
}

function read(): FocusSession | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return isSession(saved) && Date.now() - saved.startedAt < OLD_MS ? saved : null;
  } catch {
    return null;
  }
}

/** With full or blocked storage the clock still runs. It only does not come back after a reload. */
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing to do: see above.
  }
}

function lastLength(): number {
  try {
    return LENGTHS.find((n) => n === Number(localStorage.getItem(LENGTH_KEY))) ?? 25;
  } catch {
    return 25;
  }
}

export function useFocus() {
  const [session, setSession] = useState(read);
  const set = useCallback((next: FocusSession | null) => {
    write(KEY, next && JSON.stringify(next));
    setSession(next);
  }, []);
  const start = (task: Task) => set({ task, startedAt: Date.now(), minutes: lastLength() });
  const stop = useCallback(() => set(null), [set]);
  /** The clock keeps the time that already passed. */
  const setLength = (minutes: number) => {
    write(LENGTH_KEY, String(minutes));
    if (session) set({ ...session, minutes });
  };
  const more = (minutes: number) => { if (session) set({ ...session, startedAt: Date.now(), minutes }); };
  return { session, start, stop, setLength, more };
}
