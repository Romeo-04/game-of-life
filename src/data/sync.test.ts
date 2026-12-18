import 'fake-indexeddb/auto';
import { describe, expect, test } from 'vitest';
import { derive } from '../game/derive';
import type { GameEvent, Quest } from '../game/types';
import { SAMPLE } from './sample';
import { openStore } from './store';
import { type Ledger, PAGE, type Remote, startSync, SyncFailure } from './sync';

const DAY = '2027-03-10';
let next = 0;
const uid = () => `00000000-0000-4000-8000-${String((next += 1)).padStart(12, '0')}`;
const at = (localDate = DAY) => ({ id: uid(), occurredAt: `${localDate}T01:00:00.000Z`, localDate });
const quest = (q: Quest, localDate = DAY): GameEvent => ({ ...at(localDate), type: 'quest_done', quest: q });
const content = (): GameEvent => ({ ...at('2027-03-01'), type: 'content_set', content: SAMPLE });

/** A server for several players. It keeps the order of arrival and ignores an id it has. */
function server() {
  const rows: { user: string; seq: number; event: GameEvent }[] = [];
  let seq = 0;
  const state = { offline: false, paused: false, loggedOut: false, dropAfterSave: false };
  const check = () => {
    if (state.offline) throw new SyncFailure('offline');
    if (state.paused) throw new SyncFailure('off');
    if (state.loggedOut) throw new SyncFailure('login-needed');
  };
  const remote = (user: string): Remote => ({
    async push(events) {
      check();
      for (const event of events) {
        if (!rows.some((row) => row.user === user && row.event.id === event.id)) rows.push({ user, seq: (seq += 1), event: structuredClone(event) });
      }
      // The server saved the batch, but the answer never arrived.
      if (state.dropAfterSave) {
        state.dropAfterSave = false;
        throw new SyncFailure('offline');
      }
    },
    async pull(afterSeq, limit) {
      check();
      const page = rows.filter((row) => row.user === user && row.seq > afterSeq).slice(0, limit);
      return { events: page.map((row) => structuredClone(row.event)), lastSeq: page.at(-1)?.seq ?? afterSeq };
    },
  });
  return { rows, state, remote, count: (user: string) => rows.filter((row) => row.user === user).length };
}

function memory(): Ledger {
  let saved = { seq: 0, sent: [] as string[] };
  return { read: () => structuredClone(saved), write: (m) => { saved = structuredClone(m); } };
}

let devices = 0;
/** One device of one player: its own database and its own sync memory. */
async function device(remote: Remote) {
  const store = await openStore(`test-${(devices += 1)}`);
  const sync = startSync(store, remote, memory());
  return { store, sync };
}

const [read, train] = SAMPLE.quests;

describe('sync', () => {
  test('two devices that played offline end with the same game', async () => {
    const cloud = server();
    cloud.state.offline = true;
    const phone = await device(cloud.remote('a'));
    const laptop = await device(cloud.remote('a'));
    await phone.store.save([content(), quest(read!)]);
    await laptop.store.save([quest(train!)]);
    await phone.sync.now();
    expect(phone.sync.status()).toBe('offline');

    cloud.state.offline = false;
    await phone.sync.now();
    await laptop.sync.now();
    await phone.sync.now();
    const [a, b] = [await phone.store.all(), await laptop.store.all()];
    expect(a).toHaveLength(3);
    expect(derive(b, DAY)).toEqual(derive(a, DAY));
    // Both quests count on both devices.
    expect(derive(a, DAY).xp[read!.stat]).toBe(read!.xp);
    expect(derive(a, DAY).xp[train!.stat]).toBe(train!.xp);
    expect([phone.sync.status(), laptop.sync.status()]).toEqual(['synced', 'synced']);
  });

  test('when the login ends, waiting events stay and go after the next login', async () => {
    const cloud = server();
    const phone = await device(cloud.remote('a'));
    cloud.state.loggedOut = true;
    await phone.store.save([content(), quest(read!)]);
    await phone.sync.now();
    expect(phone.sync.status()).toBe('login-needed');
    expect(await phone.store.all()).toHaveLength(2);
    expect(cloud.count('a')).toBe(0);

    cloud.state.loggedOut = false;
    await phone.sync.now();
    expect(cloud.count('a')).toBe(2);
    expect(phone.sync.status()).toBe('synced');
  });

  test('a batch that the server saved and that is sent again adds nothing', async () => {
    const cloud = server();
    const phone = await device(cloud.remote('a'));
    await phone.store.save([content(), quest(read!)]);
    cloud.state.dropAfterSave = true;
    await phone.sync.now();
    expect(phone.sync.status()).toBe('offline');
    await phone.sync.now();
    expect(cloud.count('a')).toBe(2);
    expect(await phone.store.all()).toHaveLength(2);
    expect(phone.sync.status()).toBe('synced');
  });

  test('a new device gets all pages when there are more than 1,000 events', async () => {
    const cloud = server();
    const old = await device(cloud.remote('a'));
    const many = [content(), ...Array.from({ length: 1205 }, (_, i) => quest(read!, `2026-${String((i % 12) + 1).padStart(2, '0')}-01`))];
    await old.store.save(many);
    await old.sync.now();
    expect(cloud.count('a')).toBe(1206);

    const fresh = await device(cloud.remote('a'));
    await fresh.sync.now();
    expect(await fresh.store.all()).toHaveLength(1206);
    expect(PAGE).toBe(500);
  });

  test('a paused project keeps the game working and says sync is off', async () => {
    const cloud = server();
    cloud.state.paused = true;
    const phone = await device(cloud.remote('a'));
    await phone.store.save([content(), quest(read!)]);
    await phone.sync.now();
    expect(phone.sync.status()).toBe('off');
    expect(derive(await phone.store.all(), DAY).content).not.toBeNull();
  });

  test('a second person on the same device never sees the events of the first', async () => {
    const cloud = server();
    const first = await device(cloud.remote('a'));
    await first.store.save([content(), quest(read!)]);
    await first.sync.now();

    const second = await device(cloud.remote('b'));
    await second.sync.now();
    expect(await second.store.all()).toEqual([]);
    await second.store.save([quest(train!)]);
    await second.sync.now();
    await first.sync.now();
    expect(await first.store.all()).toHaveLength(2);
    expect(cloud.count('b')).toBe(1);
  });

  test('a new event on the device is sent without a call to now()', async () => {
    const cloud = server();
    const phone = await device(cloud.remote('a'));
    await phone.sync.now();
    await phone.store.save([content()]);
    await expect.poll(() => cloud.count('a')).toBe(1);
    phone.sync.stop();
  });

  test('events stay waiting while a sync is late', async () => {
    const cloud = server();
    cloud.state.offline = true;
    const phone = await device(cloud.remote('a'));
    await phone.store.save([content()]);
    await phone.sync.now();
    cloud.state.offline = false;
    expect(phone.sync.status()).toBe('offline');
    await phone.sync.now();
    expect(phone.sync.status()).toBe('synced');
  });
});
