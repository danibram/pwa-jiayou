import { createRoot } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import { dictionaryParts, type DictionaryPart } from '@jiayou/content';
import { createEditorStore, validateEditableDraft } from '../lib/store';

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it('publishes explicit histories and sentences and keeps a removed origin absent', async () => {
  const { manifest, parts } = dictionaryParts({
    schemaVersion: 1, topics: [], vocabulary: [],
    characters: ['水', '木'].map((character, i) => ({
      character, traditional: character, pinyin: i ? 'mù' : 'shuǐ', definition: i ? 'árbol' : 'agua',
      radical: character, stroke_count: 4, general_standard: 0, frequency_rank: 0, hsk_level: 1,
      origin: i ? { type: 'forma', text: 'Nota de 木 ya publicada' } : undefined,
    })),
  });
  manifest.charIndex.cards = 1;
  const base = { version: 18, revision: 'previous', date: '', notes: '', manifest: JSON.stringify(manifest) };
  const staged: DictionaryPart[] = [];
  const actions: string[] = [];
  let release = base;
  vi.stubGlobal('miniapp', { actions: { call: async (name: string, input: DictionaryPart & { revision: string; manifest: string }) => {
    if (name === 'dictionary.current') return [base];
    if (name === 'dictionary.read') return parts.filter(part => part.list === input.list);
    if (name === 'dictionary.stage' || name === 'dictionary.cardstage') { staged.push(input); actions.push(name); }
    if (name === 'dictionary.publish') release = { ...base, revision: input.revision, version: 19, manifest: input.manifest };
    if (name === 'dictionary.release') return [release];
  } } });
  let dispose = () => {};
  const editor = createRoot(done => { dispose = done; return createEditorStore(); });
  try {
    await editor.load();
    expect(editor.error()).toBe('');
    expect(editor.snapshot().characters[0].origin).toBeUndefined();
    expect(editor.changes()).toHaveLength(0);
    const old = editor.draft();
    old.baseRevision = 'obsolete';
    expect(() => validateEditableDraft(old, editor.base()!, editor.revision())).toThrow('versión anterior');
    editor.setSelected('水');
    editor.editCharacter(c => {
      c.origin = { type: 'origen', text: 'Agua, 水', evolution: { reference: '水', images: ['水-oracle'], descriptions: ['Un río'] } };
      c.sentence = { chinese: '我喝水。', pinyin: 'Wǒ hē shuǐ.', spanish: 'Bebo agua.' };
    });
    editor.editCharacter(c => { c.origin!.evolution!.images[0] = '水-variant'; });
    await expect(editor.plan()).rejects.toThrow('La grafía 水-variant');
    await expect(editor.promote('Imagen ausente')).rejects.toThrow('La grafía 水-variant');
    editor.editCharacter(c => { c.origin!.evolution!.images[0] = '水-oracle'; });
    editor.setSelected('木');
    editor.editCharacter(c => { delete c.origin; });
    expect(editor.changes().map(change => change.fields.map(f => f.name))).toEqual([
      ['Frase del carácter', 'Historia del carácter'], ['Historia del carácter'],
    ]);
    expect(staged).toHaveLength(0);
    await editor.plan();
    await editor.promote('Historia de 水');
    expect(actions[staged.findIndex(part => part.list === 'char1')]).toBe('dictionary.cardstage');
    const [water, tree] = JSON.parse(staged.find(part => part.list === 'char1')!.payload);
    expect(water.origin.evolution.reference).toBe('水');
    expect(water.sentence.spanish).toBe('Bebo agua.');
    expect(tree.origin).toBeUndefined();
    expect(editor.changes()).toHaveLength(0);
  } finally { dispose(); }
});

it('restores a compact draft including a reorder, a new row and an unfinished edit', async () => {
  const { compactDraft, expandDraft } = await import('../lib/remoteDraft');
  const base = { schemaVersion: 1 as const, characters: [], vocabulary: [], topics: [
    { id: 'a', title: 'A', glyph: '中', kind: 'theme' as const, characters: [] }, { id: 'b', title: 'B', glyph: '文', kind: 'theme' as const, characters: [] },
  ] };
  const draft = { schemaVersion: 1 as const, baseRevision: 'v1', snapshot: { ...base,
    topics: [base.topics[1], { ...base.topics[0], title: '' }, { ...base.topics[1], id: 'c' }] } };
  expect(JSON.parse(expandDraft(compactDraft(draft,base),base))).toEqual(draft);
});
