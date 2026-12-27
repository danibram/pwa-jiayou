import { describe, expect, it } from 'vitest';
import { rawWords as catalog } from '../fixtures/seed';
import { ambiguityCases, pinyinCases } from './fixtures/contentCases';

const byId = new Map(catalog.map((entry) => [entry.id, entry]));

describe('learning content cases', () => {
  it('keeps the declared entries, readings and senses in the catalog', () => {
    for (const example of ambiguityCases) {
      for (const entry of example.entries) {
        const actual = byId.get(entry.id);
        expect(actual, entry.id).toMatchObject({ simplified: entry.simplified, pinyin: entry.pinyin });
        expect(actual?.senses.map((sense) => sense.text), entry.id).toContain(entry.sense);
      }
    }
    for (const entry of pinyinCases) {
      expect(byId.get(entry.id), entry.id).toMatchObject({ simplified: entry.simplified, pinyin: entry.pinyin });
    }
  });

  it('preserves the distinctions each ambiguity describes', () => {
    for (const example of ambiguityCases) {
      expect(example.requiresContext).toBe(true);
      const entries = [...example.entries];
      expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
      if (example.kind === 'homophone' || example.kind === 'particle') {
        expect(new Set(entries.map((entry) => entry.pinyin)).size).toBe(1);
        expect(new Set(entries.map((entry) => entry.simplified)).size).toBe(entries.length);
      } else if (example.kind === 'shared-sense') {
        expect(new Set(entries.map((entry) => entry.sense)).size).toBe(1);
      } else {
        expect(new Set(entries.map((entry) => entry.simplified)).size).toBe(1);
        expect(new Set(entries.map((entry) => entry.pinyin)).size).toBe(entries.length);
      }
    }
    expect(pinyinCases.map((entry) => entry.variants[0])).toEqual(['ba4 ba5', 'xie4 xie5', 'ng4']);
  });
});
