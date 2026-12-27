import { expect, test, vi } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { contentHash, readResource, stageResource } from '../src/index.ts';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
const read = file => readFileSync(new URL('../../../konae/app/'+file,import.meta.url),'utf8');

test('only editors can stage immutable resources, and incomplete or damaged data fails verification', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(read('schema.sql'));
  db.exec("INSERT INTO dictionary_editors VALUES ('editor')");
  const { actions } = JSON.parse(read('actions.json'));
  let actor = 'student';
  vi.stubGlobal('miniapp', {actions: {call: (name, args) => {
    const action = actions[name];
    const params = action.bindings.map(b => b.source === 'actor' ? actor : args[b.key]);
    return db.prepare(action.statement).all(...params);
  }}});
  try {
    const data = { value: '中𠀀'.repeat(32000) };
    const digest = await contentHash(data);
    await expect(stageResource(data)).rejects.toThrow();
    actor = 'editor';
    expect(await stageResource(data)).toBe(digest);
    expect(await readResource(digest)).toEqual(data);
    expect(await stageResource(data)).toBe(digest);
    db.exec("DELETE FROM dictionary_resources WHERE position=1");
    await expect(readResource(digest)).rejects.toThrow();
  } finally { db.close(); vi.unstubAllGlobals(); }
});

test('Konae throttling retries the same action and leaves other errors alone', async () => {
  const { dictionaryAction } = await import('../src/konae.ts');
  vi.useFakeTimers();
  const call = vi.fn().mockRejectedValueOnce(new Error('rate-limited')).mockResolvedValueOnce([]).mockRejectedValue(new Error('forbidden'));
  vi.stubGlobal('miniapp', {actions:{call}});
  try {
    const saved = dictionaryAction('stage', {position: 3});
    await vi.runAllTimersAsync();
    expect(await saved).toEqual([]);
    expect(call.mock.calls[0]).toEqual(call.mock.calls[1]);
    await expect(dictionaryAction('stage')).rejects.toThrow('forbidden');
    expect(call).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});
