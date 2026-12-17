import { type DBSchema, openDB } from 'idb';
import type { GameEvent } from '../game/types';

export interface EventStore {
  /** `local`, or the id of the player whose game this is. */
  readonly name: string;
  all(): Promise<GameEvent[]>;
  /** Saves events with new ids. They are on their way to the device before this returns, so closing the app cannot lose them. */
  save(events: GameEvent[]): Promise<void>;
  /** Saves new events. An event whose id exists is ignored. */
  add(events: GameEvent[]): Promise<void>;
  subscribe(listener: () => void): () => void;
}

interface Schema extends DBSchema {
  events: { key: string; value: GameEvent };
}

export async function openStore(name = 'local'): Promise<EventStore> {
  const connect = () => openDB<Schema>(`life-rpg-${name}`, 1, {
    upgrade: (d) => void d.createObjectStore('events', { keyPath: 'id' }),
  });
  let db = await connect();
  // Ask the browser not to clear the game when the disk is full. It may refuse, and that is fine.
  void navigator.storage?.persist?.().catch(() => false);
  const listeners = new Set<() => void>();
  const tell = () => { for (const listener of listeners) listener(); };
  /** A phone can close the connection in the background, so each failure gets one try on a new one. */
  const withRetry = async <T>(work: () => Promise<T>): Promise<T> => {
    try {
      return await work();
    } catch {
      db.close();
      db = await connect();
      return work();
    }
  };
  return {
    name,
    all: () => withRetry(async () => db.getAll('events')),
    async save(events) {
      await withRetry(async () => {
        const tx = db.transaction('events', 'readwrite');
        const written = events.map((e) => tx.store.put(e));
        tx.commit();
        await Promise.all([...written, tx.done]);
      });
      tell();
    },
    async add(events) {
      await withRetry(async () => {
        const tx = db.transaction('events', 'readwrite');
        await Promise.all([tx.done, ...events.map(async (e) => {
          if ((await tx.store.getKey(e.id)) === undefined) await tx.store.put(e);
        })]);
      });
      tell();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
