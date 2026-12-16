import { type DBSchema, openDB } from 'idb';
import type { GameEvent } from '../game/types';

export interface EventStore {
  all(): Promise<GameEvent[]>;
  /** Saves one event with a new id. It is on its way to the device before this returns, so closing the app cannot lose it. */
  save(event: GameEvent): Promise<void>;
  /** Saves new events. An event whose id exists is ignored. */
  add(events: GameEvent[]): Promise<void>;
  subscribe(listener: () => void): () => void;
}

interface Schema extends DBSchema {
  events: { key: string; value: GameEvent };
}

export async function openStore(name = 'local'): Promise<EventStore> {
  const db = await openDB<Schema>(`life-rpg-${name}`, 1, {
    upgrade: (d) => void d.createObjectStore('events', { keyPath: 'id' }),
  });
  // Ask the browser not to clear the game when the disk is full. It may refuse, and that is fine.
  void navigator.storage?.persist?.().catch(() => false);
  const listeners = new Set<() => void>();
  const tell = () => { for (const listener of listeners) listener(); };
  return {
    all: () => db.getAll('events'),
    async save(event) {
      const tx = db.transaction('events', 'readwrite');
      const written = tx.store.put(event);
      tx.commit();
      await Promise.all([written, tx.done]);
      tell();
    },
    async add(events) {
      const tx = db.transaction('events', 'readwrite');
      await Promise.all(events.map(async (e) => {
        if ((await tx.store.getKey(e.id)) === undefined) await tx.store.put(e);
      }));
      await tx.done;
      tell();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
