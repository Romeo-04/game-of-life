import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type EventStore, openStore } from '../data/store';
import type { Clock, Result } from '../game/actions';
import { derive } from '../game/derive';
import type { GameEvent, GameState } from '../game/types';
import { clock, msToMidnight } from './clock';

export type Outcome =
  | { ok: true; event: GameEvent; before: GameState; after: GameState }
  | { ok: false; reason: string };
export type Action = (state: GameState, c: Clock) => Result;

export interface Game {
  status: 'loading' | 'ready' | 'failed';
  events: GameEvent[];
  today: string;
  state: GameState;
  /** Runs at once, so a second tap already sees the result of the first. */
  act(action: Action): Outcome;
  /** Adds events from a file. Resolves when they are on the device. */
  addAll(events: GameEvent[]): Promise<void>;
  /** The open database of this player on the device, for sync. */
  store: EventStore | null;
}

function merge(a: GameEvent[], b: GameEvent[]): GameEvent[] {
  return [...new Map([...b, ...a].map((e) => [e.id, e])).values()];
}

const MINUTE = 60_000;
const NEW_DAY = 'A new day started. Check the page, then tap again.';

/**
 * `onSave(false)`: the last steps are not on the device yet. `onSave(true)`: they are now.
 * `storeName` picks the database on the device: `local`, or the id of the player who logged in.
 */
export function useGame(onSave: (ok: boolean) => void, storeName = 'local'): Game {
  const [status, setStatus] = useState<Game['status']>('loading');
  const [opened, setOpened] = useState<EventStore | null>(null);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [today, setToday] = useState(() => clock().today);
  const latest = useRef<GameEvent[]>([]);
  const store = useRef<EventStore | null>(null);
  const unsaved = useRef<GameEvent[]>([]);
  const trouble = useRef(false);
  /** The date on the screen. */
  const shown = useRef(today);

  const put = useCallback((list: GameEvent[]) => {
    latest.current = merge(latest.current, list);
    setEvents(latest.current);
  }, []);

  /** Writes everything that is not on the device yet. Steps that fail wait for the next try. */
  const save = useCallback(() => {
    const list = unsaved.current;
    if (list.length === 0) return;
    store.current?.save(list).then(
      () => {
        unsaved.current = unsaved.current.filter((e) => !list.includes(e));
        if (trouble.current && unsaved.current.length === 0) {
          trouble.current = false;
          onSave(true);
        }
      },
      () => {
        trouble.current = true;
        onSave(false);
      },
    );
  }, [onSave]);
  const showDay = useCallback((date: string) => {
    shown.current = date;
    setToday(date);
  }, []);

  useEffect(() => {
    let closed = false;
    let unsubscribe = () => {};
    let midnight: ReturnType<typeof setTimeout>;
    const load = async () => {
      const saved = await store.current?.all();
      if (saved && !closed) put(saved);
    };
    const newDay = () => {
      showDay(clock().today);
      clearTimeout(midnight);
      midnight = setTimeout(newDay, msToMidnight() + 50);
    };
    // A phone can sleep through midnight, and another tab can save events.
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      newDay();
      save();
      load().catch(() => {});
    };
    const start = async () => {
      try {
        // Another player's game never shows, not even for a moment.
        store.current = null;
        latest.current = [];
        unsaved.current = [];
        setEvents([]);
        setOpened(null);
        setStatus('loading');
        const next = await openStore(storeName);
        if (closed) return;
        store.current = next;
        await load();
        if (closed) return;
        unsubscribe = next.subscribe(() => void load().catch(() => {}));
        setOpened(next);
        setStatus('ready');
      } catch {
        if (!closed) setStatus('failed');
      }
    };
    newDay();
    void start();
    document.addEventListener('visibilitychange', wake);
    // A computer can sleep with the window open, and then the midnight timer is late.
    window.addEventListener('focus', wake);
    const everyMinute = setInterval(() => { newDay(); save(); }, MINUTE);
    return () => {
      closed = true;
      unsubscribe();
      clearTimeout(midnight);
      clearInterval(everyMinute);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
    };
  }, [put, save, showDay, storeName]);

  const act = useCallback((action: Action): Outcome => {
    const c = clock();
    if (shown.current !== c.today) {
      showDay(c.today);
      return { ok: false, reason: NEW_DAY };
    }
    const before = derive(latest.current, c.today);
    const result = action(before, c);
    if (!result.ok) return result;
    const { event } = result;
    const after = derive([...latest.current, event], c.today);
    const gained = Object.keys(after.awards).length - Object.keys(before.awards).length;
    if (event.type === 'quest_done' && gained < 1) return { ok: false, reason: 'This quest is already done.' };
    put([event]);
    unsaved.current = [...unsaved.current, event];
    save();
    return { ok: true, event, before, after };
  }, [put, save, showDay]);

  const addAll = useCallback(async (list: GameEvent[]) => {
    await store.current?.add(list);
    put(list);
  }, [put]);

  const state = useMemo(() => derive(events, today), [events, today]);
  return { status, events, today, state, act, addAll, store: opened };
}
