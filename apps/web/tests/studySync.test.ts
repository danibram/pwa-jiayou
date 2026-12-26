import { expect, it, vi } from 'vitest';
import { mergeGuestStudy, syncStudy } from '../src/account/study';
import { createMemoryKeyValue, type KeyValueStore } from '../src/persistence/keyValue';
import { KEYS } from '../src/persistence/keys';
import { createLearningSettings } from '../src/persistence/learningSettings';
import { createPersonalLists, FAVORITES, readPersonalLists } from '../src/stores/personalLists';

function server() {
  let position = 0;
  const rows = new Map<string, { position: number }>();
  const call = vi.fn(async (name: string, input: Record<string, string | number> = {}) => {
    expect(input.account).toBe('alice');
    if (name === 'study.read') return [...rows.values()]
      .filter(row => row.position > Number(input.after)).sort((a, b) => a.position - b.position).slice(0, 250);
    expect(name).toBe('study.save');
    expect(new TextEncoder().encode(String(input.payload)).length).toBeLessThanOrEqual(48000);
    for (const row of JSON.parse(String(input.payload))) {
      rows.set(JSON.stringify([row.section, row.item]), { ...row, position: ++position });
    }
  });
  const sync = (repo: KeyValueStore) => syncStudy({ call }, 'alice', repo, () => {});
  return { sync, call };
}

const save = (kv: KeyValueStore, word: string, list = '') => {
  const personal = createPersonalLists(kv);
  const added = list ? [{ id: list, title: 'Viaje', wordIds: [] }] : [];
  personal.save(word, new Set([FAVORITES, list]), added);
};

it('links guest lists even when the account on this browser already has a plan', async () => {
  const { sync } = server();
  const account = createMemoryKeyValue({ [KEYS.studyLists]: '{"selectedLists":["hsk-3"]}' });
  createLearningSettings(account).update({ todayNewPerDay: 10 });
  save(account, 'a', 'my-a');
  await sync(account);
  const guest = createMemoryKeyValue({ [KEYS.studyLists]: '{"selectedLists":["hsk-1"]}' });
  createLearningSettings(guest).update({ todayNewPerDay: 5 });
  save(guest, 'b', 'my-b');
  mergeGuestStudy(guest, account);
  await sync(account);
  const other = createMemoryKeyValue();
  await sync(other);
  expect(readPersonalLists(other)).toEqual([
    { id: FAVORITES, title: 'Favoritas', wordIds: ['a', 'b'] },
    { id: 'my-a', title: 'Viaje', wordIds: ['a'] },
    { id: 'my-b', title: 'Viaje 2', wordIds: ['b'] },
  ]);
  expect(other.read(KEYS.studyLists)).toBe(account.read(KEYS.studyLists));
  expect(createLearningSettings(other).settings().todayNewPerDay).toBe(10);
});

it('combines first login with a remote plan, then propagates offline removals and new words', async () => {
  const { sync, call } = server();
  const a = createMemoryKeyValue({ [KEYS.studyLists]: '{"selectedLists":["hsk-3"]}' });
  const b = createMemoryKeyValue({ [KEYS.studyLists]: '{"selectedLists":["hsk-1"]}' });
  save(a, 'before', 'my-travel');
  save(b, 'other');
  await sync(a);
  await sync(b);
  expect(b.read(KEYS.studyLists)).toBe(a.read(KEYS.studyLists));
  createPersonalLists(b).save('before', new Set(), []);
  b.write(KEYS.studyLists, '{"selectedLists":["hsk-2","extra"]}');
  call.mockRejectedValueOnce(Error('offline'));
  await expect(sync(b)).rejects.toThrow('offline');
  save(a, 'new');
  await sync(a);
  await sync(b);
  await sync(a);
  expect(readPersonalLists(a)).toEqual(readPersonalLists(b));
  expect(readPersonalLists(a).map(list => list.wordIds)).toEqual([['other', 'new'], []]);
  expect(a.read(KEYS.studyLists)).toBe(b.read(KEYS.studyLists));
  expect(a.read(KEYS.studyLists)).toContain('extra');
  await sync(a);
  expect(call.mock.calls.at(-1)?.[0]).toBe('study.read');
});

it('restores large lists across pages and rejects a local checkpoint from another account', async () => {
  const { sync, call } = server();
  const a = createMemoryKeyValue();
  const b = createMemoryKeyValue();
  const words = Array.from({ length: 950 }, (_, i) => 'word-汉字-' + i);
  createPersonalLists(a).save(words[0], new Set(['my-long']), [{ id: 'my-long', title: 'Larga', wordIds: words }]);
  await sync(a);
  await sync(b);
  expect(readPersonalLists(b)[1].wordIds).toEqual(words);
  expect(call.mock.calls.filter(([name]) => name === 'study.save').length).toBeGreaterThan(1);
  await expect(syncStudy({ call }, 'bob', b, () => {})).rejects.toThrow('otra cuenta');
});

it('keeps a later removal when the server saved a favourite but the response was lost', async () => {
  const { call, sync } = server();
  const phone = createMemoryKeyValue();
  save(phone, 'a');
  const interrupted = { call: async (name: string, input?: Record<string, string | number>) => {
    const result = await call(name, input);
    if (name === 'study.save') throw Error('offline');
    return result;
  } };
  await expect(syncStudy(interrupted, 'alice', phone, () => {})).rejects.toThrow('offline');
  createPersonalLists(phone).save('a', new Set(), []);
  await sync(phone);
  const other = createMemoryKeyValue();
  await sync(other);
  expect(readPersonalLists(phone)[0].wordIds).toEqual([]);
  expect(readPersonalLists(other)).toEqual(readPersonalLists(phone));
});
