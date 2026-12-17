import { useCallback, useEffect, useRef, useState } from 'react';
import { isSampleGame } from '../data/sample';
import { type EventStore, openStore } from '../data/store';
import { type Account, account as built, type User } from '../data/supabase';
import { localLedger, startSync, type Sync, type SyncStatus } from '../data/sync';
import type { GameEvent } from '../game/types';

const PLAYER_KEY = 'life-rpg-player';

function remembered(): User | null {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYER_KEY) ?? 'null') as User | null;
    return saved && typeof saved.id === 'string' ? saved : null;
  } catch {
    return null;
  }
}

export interface AccountState {
  /** False when this build has no Supabase project. Then the game is only on the device. */
  enabled: boolean;
  /** The player whose game is open. It stays when the login runs out, so the steps that wait are kept. */
  player: User | null;
  /** The player who is logged in now. */
  user: User | null;
  storeName: string;
  signIn(email: string, password: string): Promise<string | null>;
  /** Logs out and opens the game that is kept without an account. */
  signOut(): Promise<void>;
}

export function useAccount(account: Account | null = built): AccountState {
  const [player, setPlayer] = useState<User | null>(() => (account ? remembered() : null));
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!account) return;
    let open = true;
    const seen = (next: User | null) => {
      if (!open) return;
      setUser(next);
      if (!next) return;
      // A login opens the game of that player.
      localStorage.setItem(PLAYER_KEY, JSON.stringify(next));
      setPlayer((old) => (old?.id === next.id && old.email === next.email ? old : next));
    };
    void account.user().then(seen, () => {});
    const stop = account.onChange(seen);
    return () => {
      open = false;
      stop();
    };
  }, [account]);

  const signIn = useCallback(async (email: string, password: string) => (account ? account.signIn(email, password) : 'Sync is not set up in this version.'), [account]);
  const signOut = useCallback(async () => {
    await account?.signOut();
    localStorage.removeItem(PLAYER_KEY);
    setUser(null);
    setPlayer(null);
  }, [account]);

  return { enabled: account !== null, player, user, storeName: player?.id ?? 'local', signIn, signOut };
}

export interface SyncState {
  status: SyncStatus;
  now(): void;
  /** The own game that was played on this device without an account, while the account is still empty. */
  movable: GameEvent[];
}

/** Syncs the open game of the player who logged in. */
export function useSync(store: EventStore | null, events: GameEvent[], { player, user }: AccountState, account: Account | null = built): SyncState {
  /** Each status belongs to one player, so the status of the last player never shows for the next one. */
  const [reported, setReported] = useState<{ player: string; status: SyncStatus } | null>(null);
  const [local, setLocal] = useState<{ player: string; events: GameEvent[] } | null>(null);
  const sync = useRef<Sync | null>(null);
  const id = player?.id;

  useEffect(() => {
    // Only the game of the player who logged in. Right after a login the game without an account is still open for a moment.
    if (!account || !store || !id || store.name !== id) return;
    const next = startSync(store, account.remote, localLedger(id), (status) => setReported({ player: id, status }));
    sync.current = next;
    void next.now();
    return () => {
      next.stop();
      if (sync.current === next) sync.current = null;
    };
  }, [account, store, id]);

  // A new login sends the steps that waited for it.
  useEffect(() => {
    if (user) void sync.current?.now();
  }, [user]);

  // The game that was played before the first login can move into the account.
  useEffect(() => {
    if (!id) return;
    let open = true;
    void openStore('local').then((other) => other.all()).then((list) => {
      if (open) setLocal({ player: id, events: list.some((e) => e.type === 'content_set') && !isSampleGame(list) ? list : [] });
    }, () => {});
    return () => { open = false; };
  }, [id]);

  const now = useCallback(() => void sync.current?.now(), []);
  const status: SyncStatus = !account || !store || !id ? 'off' : store.name !== id ? 'waiting' : reported?.player === id ? reported.status : 'waiting';
  // Only into an account that has no game yet, so two games never mix.
  const movable = status === 'synced' && events.length === 0 && local && local.player === id ? local.events : [];
  return { status, now, movable };
}
