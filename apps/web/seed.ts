import type { ContentSnapshot } from '@jiayou/content';
import type { Plugin } from 'vite';
import { readSeedVersion } from '../../scripts/seed-catalog.mjs';

export function seedPlugin(snapshot?: ContentSnapshot, tests = false): Plugin {
  const name = 'virtual:jiayou-seed';
  return {
    name: 'jiayou-seed',
    resolveId: id => id === name ? '\0' + id : undefined,
    load(id) {
      if (id !== '\0' + name) return;
      const data = snapshot ? {
        ...snapshot,
        vocabulary: tests ? snapshot.vocabulary : snapshot.vocabulary.filter(word => !word.retired && (!word.level || word.level === 1)),
      } : { schemaVersion: 1, characters: [], vocabulary: [], topics: [] };
      return `export const snapshot = JSON.parse(${JSON.stringify(JSON.stringify(data))});
        export const version = ${JSON.stringify(snapshot ? readSeedVersion() : null)};`;
    },
  };
}
