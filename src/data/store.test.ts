import 'fake-indexeddb/auto';
import { expect, test, vi } from 'vitest';
import type { GameEvent } from '../game/types';
import { openStore } from './store';

const rest = (id: string, localDate = '2027-03-01'): GameEvent => ({ id, occurredAt: `${localDate}T08:00:00.000Z`, localDate, type: 'rest_day' });

test('events are there after the store is opened again', async () => {
  await (await openStore('reopen')).add([rest('a'), rest('b')]);
  expect((await (await openStore('reopen')).all()).map((e) => e.id)).toEqual(['a', 'b']);
});

test('a saved event is there after the store is opened again, and listeners hear about it', async () => {
  const store = await openStore('save');
  const heard = vi.fn();
  store.subscribe(heard);
  await store.save([rest('a')]);
  expect(heard).toHaveBeenCalledTimes(1);
  expect(await (await openStore('save')).all()).toEqual([rest('a')]);
});

test('an id that exists keeps its first copy', async () => {
  const store = await openStore('repeat');
  await store.add([rest('a')]);
  await store.add([rest('a', '2027-03-09'), rest('b')]);
  expect(await store.all()).toEqual([rest('a'), rest('b')]);
});

test('stores with different names do not share events', async () => {
  await (await openStore('one')).add([rest('a')]);
  expect(await (await openStore('two')).all()).toEqual([]);
});

test('listeners hear about new events until they stop', async () => {
  const store = await openStore('listen');
  const heard = vi.fn();
  const stop = store.subscribe(heard);
  await store.add([rest('a')]);
  stop();
  await store.add([rest('b')]);
  expect(heard).toHaveBeenCalledTimes(1);
});

test('a closed connection opens again and nothing is lost', async () => {
  const store = await openStore('closed');
  await store.save([rest('a')]);
  const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
  const closed = () => { throw new DOMException('The database connection is closing.', 'InvalidStateError'); };
  transaction.mockImplementationOnce(closed);
  await store.save([rest('b')]);
  transaction.mockImplementationOnce(closed);
  expect((await store.all()).map((e) => e.id)).toEqual(['a', 'b']);
  transaction.mockRestore();
});
