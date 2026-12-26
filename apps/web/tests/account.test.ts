import { expect, it, vi } from 'vitest';
import { progressSync } from '../src/account/progress';
import { createMemoryKeyValue } from '../src/persistence/keyValue';
import { databaseFor, openProfile } from '../src/persistence/profiles';
import { testLearningStore } from './fixtures/learningStore';
import { at, pendingPractice, stored } from './learning/persistence/fixtures';

it('keeps the existing database on first login and isolates subsequent guests and accounts', async () => {
  const device = createMemoryKeyValue({ plan: 'HSK 2' });
  const guest = openProfile(device);
  const merge = vi.fn();
  await guest.claim('alice', merge);
  const alice = openProfile(device);
  expect(alice.owner).toBe('alice');
  expect(databaseFor(alice.active)).toBe('jiayou-learning');
  expect(alice.storage.read('plan')).toBe('HSK 2');
  await expect(guest.claim('bob', merge)).rejects.toThrow();
  alice.leave();
  const next = openProfile(device);
  expect(next.owner).toBeUndefined();
  expect(next.storage.read('plan')).toBeNull();
  expect(databaseFor(next.active)).not.toBe(databaseFor(alice.active));
  await next.claim('bob', merge);
  expect(merge).not.toHaveBeenCalled();
  openProfile(device).leave();
  const returning = openProfile(device);
  await expect(returning.claim('alice', async () => { throw Error('full'); })).rejects.toThrow('full');
  expect(returning.current()).toBe(true);
  await returning.claim('alice', merge);
  expect(merge).toHaveBeenCalledWith(alice.active);
  expect(openProfile(device).storage.read('plan')).toBe('HSK 2');
});

function server() {
  const rows: { position: number; kind: string; payload: string }[] = [];
  const call = vi.fn(async (name: string, input: Record<string, string | number> = {}) => {
    expect(input.account).toBe('alice');
    if (name === 'learning.read') return rows.filter(r => r.position > Number(input.after)).slice(0, 50);
    expect(name).toBe('learning.append');
    const payload = String(input.payload);
    expect(new TextEncoder().encode(payload).length).toBeLessThanOrEqual(48000);
    for (const record of JSON.parse(payload)) {
      rows.push({ position: rows.length + 1, kind: String(input.kind), payload: JSON.stringify(record) });
    }
  });
  return { rows, call };
}

const log = (device: string, count: number) => Array.from({ length: count }, (_, i) =>
  stored(pendingPractice(device + i, at(1) + i), device, i));

it('merges two histories across pages and retries without duplicating answers', async () => {
  const remote = server();
  const first = testLearningStore();
  const second = testLearningStore();
  const local = log('phone', 130);
  await first.mergeBackup({ ...await first.exportBackup(), events: local });
  await second.mergeBackup({ ...await second.exportBackup(), events: log('tablet', 1) });
  const upload = progressSync(remote, 'alice', first);
  const download = progressSync(remote, 'alice', second);
  remote.call.mockRejectedValueOnce(Error('offline'));
  await expect(upload()).rejects.toThrow('offline');
  expect(first.events()).toHaveLength(130);
  await upload();
  await download();
  await upload();
  await download();
  await progressSync(remote, 'alice', second)();
  expect(remote.call).toHaveBeenLastCalledWith('learning.read', { account: 'alice', after: remote.rows.length });
  await expect(progressSync(remote, 'bob', second)()).rejects.toThrow('otra cuenta');
  expect(first.events()).toEqual(second.events());
  expect(first.events()).toHaveLength(131);
  expect(remote.rows.filter(r => r.kind === 'event')).toHaveLength(131);
  first.close();
  second.close();
});

it('rejects invalid remote progress without losing local events or advancing the cursor', async () => {
  const remote = server();
  const store = testLearningStore();
  const local = log('phone', 1);
  await store.mergeBackup({ ...await store.exportBackup(), events: local });
  const sync = progressSync(remote, 'alice', store);
  remote.rows.push({ position: 1, kind: 'event', payload: '{}' });
  await expect(sync()).rejects.toThrow();
  expect(store.events()).toEqual(local);
  remote.rows[0].payload = JSON.stringify(log('tablet', 1)[0]);
  await sync();
  expect(store.events()).toHaveLength(2);
  store.close();
});
