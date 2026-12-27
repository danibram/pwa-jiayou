// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wordRevision, type ContentDraft } from '@jiayou/content';
import { exportDraft, REGISTRY_PATH, type ContentRegistry } from '../../../scripts/content-publish.mjs';
import { readHistory, storeHistory } from '../../../scripts/seed-history.mjs';
import { readSeed, readSeedVersion, seedPath } from '../../../scripts/seed-catalog.mjs';

const root = resolve(dirname(seedPath), '..');
const original = readFileSync(seedPath);
const base = readSeed();
const version = readSeedVersion();
const registry = readHistory();
const draft = (): ContentDraft => ({ schemaVersion: 1, baseRevision: version.revision, snapshot: structuredClone(base) });
let dir: string;
const seedCopy = () => join(dir, 'content/seed.sqlite');
const output = (file = 'jiayou-borrador.json') => join(dir, 'apps/editor/export', file);
const exported = (): ContentDraft => JSON.parse(readFileSync(output(), 'utf8'));

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'jiayou-export-'));
  mkdirSync(dirname(seedCopy()), { recursive: true });
  copyFileSync(seedPath, seedCopy());
});
afterEach(() => {
  try {
    expect(original.equals(readFileSync(seedCopy()))).toBe(true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('standalone content export', () => {
  it('exports authored examples without imported reference phrases or duplicate catalog files', async () => {
    const candidate = draft();
    const word = candidate.snapshot.vocabulary.find(row => row.examples?.length)!;
    word.examples![0].spanish = 'Ejemplo corregido.';
    candidate.references = { [word.id]: { url: 'https://example.com/dictionary', retrieved: '2026-11-04',
      examples: [{ chinese: '一二三。', pinyin: 'Yī èr sān.', spanish: 'Uno, dos, tres.' }] } };
    expect(await exportDraft(candidate, dir)).toEqual(['jiayou-borrador.json']);
    const saved = exported();
    expect(saved.baseRevision).toBe(version.revision);
    expect(saved.snapshot.vocabulary.find(row => row.id === word.id)?.examples).toEqual(word.examples);
    expect(saved.references).toBeUndefined();
  });

  it('exports edited cards and keeps the remaining data intact', async () => {
    const candidate = draft();
    candidate.snapshot.characters.find(row => row.character === '的')!.example!.es = 'mi';
    candidate.snapshot.characters.find(row => row.character === '氢')!.definition = 'hidrógeno revisado';
    candidate.snapshot.topics.unshift({ id: 'newtopic', title: 'Nuevo', glyph: '一', kind: 'theme', characters: ['一', '二', '三', '四', '五'] });
    await exportDraft(candidate, dir);
    const saved = exported();
    expect(saved.snapshot.characters).toHaveLength(6500);
    expect(saved.snapshot).toEqual(candidate.snapshot);
  });

  it('only removes files written by the previous export when there are no edits', async () => {
    const candidate = draft();
    candidate.snapshot.characters[0].definition = 'Corrección';
    await exportDraft(candidate, dir);
    writeFileSync(output('notes.txt'), 'Guardar');
    expect(await exportDraft(draft(), dir)).toEqual([]);
    expect(existsSync(output())).toBe(false);
    expect(readFileSync(output('notes.txt'), 'utf8')).toBe('Guardar');
  });

  it('rejects a stale draft before writing files', async () => {
    await expect(exportDraft({ ...draft(), baseRevision: 'stale' }, dir)).rejects.toThrow(/versión anterior/);
    expect(existsSync(output())).toBe(false);
  });

  it('rejects a changed identifier before writing files', async () => {
    const candidate = draft();
    candidate.snapshot.vocabulary[0].id = 'other';
    await expect(exportDraft(candidate, dir)).rejects.toThrow();
    expect(existsSync(output())).toBe(false);
  });

  it('refuses a new word that takes a published id', async () => {
    const candidate = draft();
    const id = 'word-retired';
    storeHistory(seedCopy(), { schemaVersion: 2, characters: {}, words: {
      [id]: { list: 'extra', status: 'retired', revisions: ['w1:retired'] },
    } });
    candidate.snapshot.vocabulary.push({ ...candidate.snapshot.vocabulary[0], id });
    const before = readFileSync(seedCopy());
    await expect(exportDraft(candidate, dir)).rejects.toThrow(/ya se publicó/);
    expect(before.equals(readFileSync(seedCopy()))).toBe(true);
    copyFileSync(seedPath, seedCopy());
  });

  it('rejects command-line publication', () => {
    expect(() => execFileSync(process.execPath, [join(root, 'scripts/content-publish.mjs'), 'promote'],
      { cwd: dir, stdio: 'pipe' })).toThrow(/Konae/);
  });

  it('keeps ids through a corrected reading, a move to Extra and a retirement', async () => {
    const candidate = draft();
    const words = candidate.snapshot.vocabulary;
    const ai = words.find(row => row.id === 'word-7231-ai4')!;
    ai.pinyin = 'ǎi';
    delete words.find(row => row.id === 'word-8fd8-hai2')!.level;
    words.find(row => row.id === 'word-8fd8-huan2')!.retired = true;
    for (const word of words) {
      if (!word.relations) continue;
      word.relations = word.relations.filter(link => link.id !== 'word-8fd8-huan2');
      if (!word.relations.length) delete word.relations;
    }
    await exportDraft(candidate, dir);
    const next: ContentRegistry = JSON.parse(readFileSync(output(REGISTRY_PATH), 'utf8'));
    expect(Object.keys(next.words)).toEqual(Object.keys(registry.words));
    expect(Object.keys(next.characters)).toEqual(Object.keys(registry.characters));
    expect(next.words[ai.id].revisions).toEqual([...registry.words[ai.id].revisions, wordRevision(ai)]);
    expect(next.words['word-8fd8-hai2']).toEqual({ ...registry.words['word-8fd8-hai2'], list: 'extra' });
    expect(next.words['word-8fd8-huan2']).toEqual({ ...registry.words['word-8fd8-huan2'], status: 'retired' });
    expect(exported().snapshot.vocabulary.find(row => row.id === 'word-8fd8-huan2')?.retired).toBe(true);
  });
});
