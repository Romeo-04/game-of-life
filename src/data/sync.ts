import type { GameEvent } from '../game/types';
import type { EventStore } from './store';

/** The server side of sync. Both calls throw a `SyncFailure` when they cannot finish. */
export interface Remote {
  /** Saves events. An id that the server has already is ignored, so a batch can be sent again. */
  push(events: GameEvent[]): Promise<void>;
  /** Events in the order the server got them, after `afterSeq`. `lastSeq` is the place to go on from. */
  pull(afterSeq: number, limit: number): Promise<{ events: GameEvent[]; lastSeq: number }>;
}

/** `off`: the server cannot be used now, for example a paused project. The game still works. */
export type SyncStatus = 'synced' | 'waiting' | 'offline' | 'login-needed' | 'off';

export class SyncFailure extends Error {
  constructor(readonly status: 'offline' | 'login-needed' | 'off', message: string = status) {
    super(message);
  }
}

/** What a device remembers about the server: how far it has read, and which ids the server has. */
export interface SyncMemory { seq: number; sent: string[] }
export interface Ledger { read(): SyncMemory; write(memory: SyncMemory): void }

export const PAGE = 500;

/** Keeps the memory in `localStorage`, one key for each player. */
export function localLedger(user: string): Ledger {
  const key = `life-rpg-sync-${user}`;
  return {
    read() {
      try {
        const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as SyncMemory | null;
        if (saved && typeof saved.seq === 'number' && Array.isArray(saved.sent)) return saved;
      } catch { /* A broken memory only costs a full sync. */ }
      return { seq: 0, sent: [] };
    },
    write: (memory) => localStorage.setItem(key, JSON.stringify(memory)),
  };
}

export interface Sync { now(): Promise<void>; status(): SyncStatus; stop(): void }

/**
 * Sends the events that the server does not have, then reads the new ones in pages.
 * It runs at the start, after an event, when the device is online again and when the app comes back.
 */
export function startSync(store: EventStore, remote: Remote, ledger: Ledger, onStatus: (status: SyncStatus) => void = () => {}): Sync {
  let status: SyncStatus = 'waiting';
  let running: Promise<void> | null = null;
  let again = false;
  let stopped = false;
  /** True while sync saves the events that it read. */
  let reading = false;
  const set = (next: SyncStatus) => {
    if (next === status) return;
    status = next;
    onStatus(next);
  };

  const once = async () => {
    const memory = ledger.read();
    const known = new Set(memory.sent);
    const remember = (events: GameEvent[], seq = memory.seq) => {
      for (const e of events) known.add(e.id);
      memory.seq = seq;
      memory.sent = [...known];
      ledger.write(memory);
    };
    const waiting = (await store.all()).filter((e) => !known.has(e.id));
    if (waiting.length > 0) set('waiting');
    for (let i = 0; i < waiting.length; i += PAGE) {
      const batch = waiting.slice(i, i + PAGE);
      await remote.push(batch);
      remember(batch);
    }
    for (;;) {
      const page = await remote.pull(memory.seq, PAGE);
      if (page.events.length > 0) {
        reading = true;
        try {
          await store.add(page.events);
        } finally {
          reading = false;
        }
      }
      remember(page.events, page.lastSeq);
      if (page.events.length < PAGE) break;
    }
  };

  const run = async () => {
    for (;;) {
      again = false;
      try {
        await once();
        set('synced');
      } catch (error) {
        set(error instanceof SyncFailure ? error.status : 'offline');
        return;
      }
      // A new event came while this run was busy.
      if (!again || stopped) return;
    }
  };

  const now = () => {
    if (stopped) return Promise.resolve();
    if (running) {
      again = true;
      return running;
    }
    running = run().finally(() => { running = null; });
    return running;
  };

  // Sync also saves the events that it reads, and that tells the listener. Only a new event of the player starts a new run.
  const unsubscribe = store.subscribe(() => {
    if (reading) return;
    if (running) again = true;
    else void now();
  });
  const wake = () => { if (document.visibilityState === 'visible') void now(); };
  const online = () => void now();
  window.addEventListener('online', online);
  document.addEventListener('visibilitychange', wake);
  return {
    now,
    status: () => status,
    stop() {
      stopped = true;
      unsubscribe();
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', wake);
    },
  };
}
