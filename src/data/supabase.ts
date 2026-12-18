import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { GameEvent } from '../game/types';
import { type Remote, SyncFailure } from './sync';

export interface User { id: string; email: string }

/** Login and the server side of sync. `null` when this build has no Supabase project. */
export interface Account {
  user(): Promise<User | null>;
  /** Resolves to an error text for the player, or `null` when the login worked. */
  signIn(email: string, password: string): Promise<string | null>;
  signOut(): Promise<void>;
  /** Called when a login starts or ends, also when it ends because it ran out. */
  onChange(listener: (user: User | null) => void): () => void;
  remote: Remote;
}

const toUser = (user: { id: string; email?: string } | null | undefined): User | null => (user ? { id: user.id, email: user.email ?? '' } : null);

/** Turns an answer of the server into the state that the player sees. */
export function failureOf(status: number, code = ''): SyncFailure {
  if (status === 401 || status === 403 || code === 'PGRST301' || code === 'PGRST303' || code === '42501') return new SyncFailure('login-needed');
  // No answer at all: the device is offline, or the project cannot be reached.
  if (status < 100) return new SyncFailure(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'off');
  return new SyncFailure('off');
}

export function makeAccount(client: SupabaseClient): Account {
  const session = async () => {
    const { data } = await client.auth.getSession();
    if (!data.session) throw new SyncFailure('login-needed');
    return data.session;
  };
  return {
    async user() {
      const { data } = await client.auth.getSession();
      return toUser(data.session?.user);
    },
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (!error) return null;
      if (error.status === 400) return 'The email or the password is wrong.';
      return 'The login did not work. Check the connection and try again.';
    },
    async signOut() {
      await client.auth.signOut({ scope: 'local' });
    },
    onChange(listener) {
      const { data } = client.auth.onAuthStateChange((_event, next) => listener(toUser(next?.user)));
      return () => data.subscription.unsubscribe();
    },
    remote: {
      async push(events: GameEvent[]) {
        const { user } = await session();
        const rows = events.map((e) => ({ user_id: user.id, id: e.id, type: e.type, occurred_at: e.occurredAt, local_date: e.localDate, payload: e }));
        // The key is (user_id, id), so an event that is there already is skipped.
        const { error, status } = await client.from('events').upsert(rows, { onConflict: 'user_id,id', ignoreDuplicates: true });
        if (error) throw failureOf(status, error.code);
      },
      async pull(afterSeq, limit) {
        await session();
        const { data, error, status } = await client.from('events').select('seq, payload').gt('seq', afterSeq).order('seq').limit(limit);
        if (error) throw failureOf(status, error.code);
        const rows = (data ?? []) as { seq: number; payload: GameEvent }[];
        return { events: rows.map((row) => row.payload), lastSeq: rows.at(-1)?.seq ?? afterSeq };
      },
    },
  };
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** Only the publishable key is in the page. The rules of the table protect the data. */
export const account: Account | null = url && key
  ? makeAccount(createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'life-rpg-login' } }))
  : null;
