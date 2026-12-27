import { vi } from 'vitest';
import * as content from '@jiayou/content';

export function mockPublished(snapshot: content.ContentSnapshot) {
  const { manifest } = content.dictionaryParts(snapshot);
  vi.spyOn(content, 'currentDictionary').mockResolvedValue({
    revision: 'rev-1', version: 3, date: '2026-11-03', notes: 'Tercera.', manifest,
  });
  vi.spyOn(content, 'readDictionarySnapshot').mockImplementation(async () => structuredClone(snapshot));
}
