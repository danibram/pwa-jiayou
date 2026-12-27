import { mockPublished } from './published';
import { fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Editor from '../Editor';
import { compactDraft, expandDraft } from '../lib/remoteDraft';
import { validateEditableDraft } from '../lib/store';
import type { ContentSnapshot } from '@jiayou/content';
import * as content from '@jiayou/content';

const base: ContentSnapshot = {
  schemaVersion: 1,
  vocabulary: [{ id: 'word-1', simplified: '好', traditional: '好', pinyin: 'hǎo', senses: [{ text: 'bueno' }], level: 1, characters: ['好'], topicIds: [], sourceId: 'hsk-2-0' }],
  characters: ['好', '一', '二', '三', '四', '五'].map((character, index) => ({ character, traditional: character, pinyin: 'hǎo', definition: 'bueno', radical: '女', stroke_count: 6, hsk_level: 1, general_standard: index + 1, frequency_rank: index + 1 })),
  topics: [
    { id: 'personas', title: 'Personas', glyph: '好', kind: 'theme', characters: ['好', '一', '二', '三', '四'] },
    { id: 'saludos', title: 'Saludos', glyph: '好', kind: 'subtopic', parentId: 'personas', characters: ['好', '一', '二', '三', '四'] },
  ],
};
beforeEach(() => {
  localStorage.clear();
  mockPublished(base);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });

const openWord = async (pinyin = 'hǎo') => fireEvent.click(await screen.findByRole('button', { name: new RegExp(`好.*${pinyin}`) }));

describe('content editor', () => {
  it('uses the word record even when an older release left a separate examples file', async () => {
    const { manifest } = content.dictionaryParts(base);
    manifest.charIndex.relational = 1;
    manifest.charIndex.resources = 'directory';
    vi.mocked(content.currentDictionary).mockResolvedValue({
      revision: 'rev-1', version: 19, date: '', notes: '', manifest,
    });
    const read = vi.spyOn(content, 'readResource').mockResolvedValue({
      groups: [], data: { 'vocabulary/examples': 'legacy' },
    });
    render(() => <Editor />);
    await openWord();
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith('directory');
    expect(screen.queryByLabelText('Frase en chino')).toBeNull();
  });

  it('links a word and a character, edits either copy and removes only the chosen link', async () => {
    const data = structuredClone(base);
    const sentence = { chinese: '你好。', pinyin: 'Nǐ hǎo.', spanish: 'Hola.' };
    data.vocabulary[0].examples = [{ ...sentence, context: ['你'] }];
    mockPublished(data);
    render(() => <Editor />);
    await openWord();
    const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
    const saved = () => {
      click('Guardar borrador');
      const draft = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!);
      return JSON.parse(expandDraft(compactDraft(draft, data), data)).snapshot as ContentSnapshot;
    };
    click('Abrir carácter 好');
    click('Usar una frase existente');
    click(/你好。.*Compartir/);
    expect(screen.getByText(/Al editar la frase/)).toBeInTheDocument();
    const linked = saved();
    const sentenceId = linked.vocabulary[0].examples![0].sentenceId;
    expect(sentenceId).toBeTruthy();
    expect(linked.characters[0].sentence).toEqual({ ...sentence, sentenceId });

    fireEvent.input(screen.getByLabelText('Traducción de la frase'), { target: { value: '¡Hola!' } });
    click('Abrir palabra 好 · hǎo');
    expect(screen.getByLabelText('Traducción de la frase')).toHaveValue('¡Hola!');
    fireEvent.input(screen.getByLabelText('Traducción de la frase'), { target: { value: 'Buenas.' } });
    const updated = saved();
    expect(updated.characters[0].sentence).toEqual({ ...sentence, sentenceId, spanish: 'Buenas.' });
    expect(updated.vocabulary[0].examples).toEqual([{ ...updated.characters[0].sentence, context: ['你'] }]);
    click('Revisar');
    expect(screen.getByText('2 elementos modificados.')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: /Buenas\./ })).toBeInTheDocument();
    click('Siguiente');
    expect(screen.getByRole('cell', { name: /Buenas\./ })).toBeInTheDocument();
    click('Palabras');
    await openWord();
    click('Quitar frase');
    const unlinked = saved();
    expect(unlinked.vocabulary[0].examples).toEqual([]);
    expect(unlinked.characters[0].sentence).toEqual(updated.characters[0].sentence);
  });

  it('reuses the published sentence ID when adding an existing sentence to a word', async () => {
    const data = structuredClone(base);
    const sentence = { sentenceId: '639efcfc-fef5-45d0-b41e-ad6f5f69b6b9', chinese: '你好。', pinyin: 'Nǐ hǎo.', spanish: 'Hola.' };
    data.characters[0].sentence = sentence;
    mockPublished(data);
    render(() => <Editor />);
    await openWord();
    const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
    click('Usar una frase existente');
    fireEvent.input(screen.getByLabelText('Buscar una frase con 好'), { target: { value: 'Hola' } });
    click(/你好。.*Compartir/);
    click('Carácter 好');
    click('Quitar frase de esta ficha');
    click('Guardar borrador');
    const saved: ContentSnapshot = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot;
    expect(saved.vocabulary[0].examples).toEqual([sentence]);
    expect(saved.characters[0].sentence).toBeUndefined();
  });

  it('reorders the first words in HSK 1 and closes the gap when a word changes level', async () => {
    const data = structuredClone(base);
    data.vocabulary.push({ ...data.vocabulary[0], id: 'word-2', simplified: '一', traditional: '一', characters: ['一'], starterRank: 1 });
    mockPublished(data);
    render(() => <Editor />);
    await openWord();
    const ranks = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
      const snapshot: ContentSnapshot = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot;
      return snapshot.vocabulary.map(word => word.starterRank);
    };
    fireEvent.change(screen.getByLabelText('Orden inicial'), { target: { value: '1' } });
    expect(ranks()).toEqual([1, 2]);
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getAllByRole('button', { name: /Orden inicial/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Palabras' }));
    await openWord();
    expect(screen.getByLabelText('Orden inicial')).toHaveValue('1');
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Lista' })).getByRole('radio', { name: '2' }));
    expect(screen.queryByLabelText('Orden inicial')).toBeNull();
    expect(ranks()).toEqual([undefined, 1]);
  });

  it('creates a public list from topic and level filters, then edits the selection by hand', async () => {
    const data = structuredClone(base);
    data.vocabulary[0].topicIds = ['saludos'];
    data.vocabulary.push({ ...data.vocabulary[0], id: 'word-2', level: 2, simplified: '佳', characters: ['佳'] });
    data.vocabulary.push({ ...data.vocabulary[0], id: 'word-3', topicIds: [], simplified: '妙', characters: ['妙'] });
    mockPublished(data);
    render(() => <Editor />);
    fireEvent.click(await screen.findByRole('button', { name: 'Listas' }));
    fireEvent.click(screen.getByText('Nueva lista'));
    fireEvent.input(screen.getByLabelText('Nombre de la lista'), { target: { value: 'Viaje a China' } });
    fireEvent.click(screen.getByLabelText('HSK 1'));
    fireEvent.click(screen.getByLabelText('Personas'));
    expect(screen.getByText('1 resultado')).toBeTruthy();
    fireEvent.click(screen.getByText('Añadir resultados'));
    fireEvent.click(screen.getByText('Limpiar filtros'));
    fireEvent.click(screen.getByText('佳'));
    fireEvent.click(screen.getByText('好'));
    fireEvent.click(screen.getByLabelText('Solo asignadas'));
    expect(screen.getByText('佳')).toBeTruthy();
    expect(screen.queryByText('好')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getByText('Lista nueva')).toBeTruthy();
    expect(screen.getByText('1 elemento modificado.')).toBeTruthy();
  });

  it('puts a list inside another and offers no list that would close a circle', async () => {
    const data = structuredClone(base);
    const list = (id: string, title: string) => ({ id, title, glyph: '集', kind: 'collection' as const, characters: [], wordIds: ['word-1'] });
    data.topics.push(list('libro', 'Libro'), list('leccion', 'Lección'), list('viaje', 'Viaje'));
    mockPublished(data);
    render(() => <Editor />);
    fireEvent.click(await screen.findByRole('button', { name: 'Listas' }));
    fireEvent.click(screen.getByRole('button', { name: /Lección/ }));
    fireEvent.change(screen.getByLabelText('Lista que la contiene'), { target: { value: 'libro' } });
    fireEvent.click(screen.getByRole('button', { name: /Libro/ }));
    const options = within(screen.getByLabelText('Lista que la contiene')).getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Ninguna lista', 'Viaje']);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot.topics;
    expect(saved.find((t: { id: string }) => t.id === 'leccion').parentId).toBe('libro');
    expect(saved.find((t: { id: string }) => t.id === 'viaje').parentId).toBeUndefined();
  });

  it('upgrades a saved v13 draft once and lets the editor separate the lesson', () => {
    const snapshot = structuredClone(base);
    snapshot.topics.push(
      { id: 'chinopractico', title: 'Chino práctico 1', kind: 'collection', glyph: '课', characters: [], wordIds: ['word-1'] },
      { id: 'practicouno', title: 'Chino práctico 1. Hola', kind: 'collection', glyph: '你', characters: [], wordIds: ['word-1'] },
    );
    const draft = { schemaVersion: 1, baseRevision: 'rev-13', snapshot };
    validateEditableDraft(draft, base, 'rev-13', 13);
    const lesson = snapshot.topics[3];
    expect(lesson).toMatchObject({ title: 'Lección 1. Hola', parentId: 'chinopractico' });
    delete lesson.parentId;
    validateEditableDraft(draft, base, 'rev-13', 13);
    expect(lesson.parentId).toBeUndefined();
  });

  it('manages sublists from their parent without changing word selections', async () => {
    const data = structuredClone(base);
    const list = (id: string, title: string, parentId?: string) => ({
      id, title, parentId, glyph: '课', kind: 'collection' as const, characters: [], wordIds: ['word-1'],
    });
    data.topics.push(list('libro', 'Libro'), list('uno', 'Primera', 'libro'), list('dos', 'Segunda'));
    mockPublished(data);
    render(() => <Editor />);
    fireEvent.click(await screen.findByRole('button', { name: 'Listas' }));
    const sidebar = within(screen.getByRole('region', { name: 'Listas públicas' }));
    fireEvent.click(sidebar.getByRole('button', { name: /Libro/ }));
    fireEvent.change(screen.getByLabelText('Añadir lista existente'), { target: { value: 'dos' } });
    expect(screen.getByText('Sublistas · 2')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Subir Primera' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Subir Segunda' }));
    expect(screen.getByRole('button', { name: 'Bajar Primera' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    const saved = () => JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot.topics.slice(2);
    expect(saved()).toEqual([list('libro', 'Libro'), list('dos', 'Segunda', 'libro'), list('uno', 'Primera', 'libro')]);
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getByText('Libro → Segunda → Primera')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Listas' }));
    fireEvent.click(screen.getByRole('button', { name: /Libro/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Separar Primera' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nueva sublista' }));
    expect(screen.getByLabelText('Lista que la contiene')).toHaveValue('libro');
    const choices = within(screen.getByLabelText('Añadir lista existente')).getAllByRole('option');
    expect(choices.map(option => option.textContent)).toEqual(['Añadir lista existente', 'Primera']);
    fireEvent.input(screen.getByLabelText('Nombre de la lista'), { target: { value: 'Tercera' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    expect(saved()[2]).toEqual(list('uno', 'Primera'));
    expect(saved()[3]).toMatchObject({ title: 'Tercera', parentId: 'libro', wordIds: [] });
  });

  it('filters the review by proposed level, entry kind and old or new text', async () => {
    const published = structuredClone(base);
    published.vocabulary.push({ ...published.vocabulary[0], id: 'word-2', simplified: '佳', traditional: '佳', characters: ['佳'], pinyin: 'jiā', level: 4, senses: [{ text: 'excelente' }] });
    published.vocabulary.push({ ...published.vocabulary[0], id: 'extra-1', simplified: '妙', traditional: '妙', characters: ['妙'], pinyin: 'miào', level: undefined, senses: [{ text: 'maravilloso' }] });
    published.characters[0].hsk_level = 4;
    const snapshot = structuredClone(published);
    snapshot.vocabulary[0].level = 6;
    snapshot.vocabulary[1].senses = [{ text: 'bueno' }, { text: 'hermoso' }];
    snapshot.vocabulary[2].senses = [{ text: 'ingenioso' }];
    snapshot.characters[0].definition = 'bien';
    mockPublished(published);
    localStorage.setItem('jiayou-content-draft-v1', JSON.stringify({ schemaVersion: 1, baseRevision: 'rev-1', snapshot }));
    render(() => <Editor />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revisar' }));
    expect(screen.getByRole('article', { name: 'Cambios de 好' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'HSK 4' }));
    expect(screen.getByText('2 cambios')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Cambios de 佳' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('article', { name: 'Cambios de 好' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Tipo de entrada'), { target: { value: 'word' } });
    expect(screen.getByRole('article', { name: 'Cambios de 佳' })).toBeInTheDocument();
    fireEvent.input(screen.getByLabelText('Buscar cambios'), { target: { value: 'excelente' } });
    expect(screen.getByRole('cell', { name: 'excelente' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'bueno · hermoso' })).toBeInTheDocument();
    fireEvent.input(screen.getByLabelText('Buscar cambios'), { target: { value: 'jia' } });
    expect(screen.getByRole('article', { name: 'Cambios de 佳' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'HSK 1' }));
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    fireEvent.click(screen.getByRole('button', { name: 'Extra' }));
    expect(screen.getByRole('article', { name: 'Cambios de 妙' })).toBeInTheDocument();
    expect(screen.getByText(/borrador completo, con 4 cambios/)).toBeInTheDocument();
  });

  it('compares sentence and synonym edits and retains unchanged examples as context', async () => {
    const published = structuredClone(base);
    published.vocabulary[0].example = { chinese: '这个好。', spanish: 'Este es bueno.' };
    published.vocabulary.push({ ...published.vocabulary[0], id: 'word-2', simplified: '佳', traditional: '佳', characters: ['佳'], pinyin: 'jiā' });
    const snapshot = structuredClone(published);
    snapshot.vocabulary[0].senses = [{ text: 'bueno' }, { text: 'bien' }];
    snapshot.vocabulary[0].relations = [{ kind: 'synonym', id: 'word-2' }];
    snapshot.vocabulary[0].example = { chinese: '你的中文很好。', spanish: 'Tu chino es muy bueno.' };
    snapshot.vocabulary[1].senses = [{ text: 'excelente' }];
    mockPublished(published);
    localStorage.setItem('jiayou-content-draft-v1', JSON.stringify({ schemaVersion: 1, baseRevision: 'rev-1', snapshot }));
    render(() => <Editor />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revisar' }));
    expect(screen.getByRole('columnheader', { name: 'Publicado' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Propuesta' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '这个好。 · Este es bueno.' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '你的中文很好。 · Tu chino es muy bueno.' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Sinónimos: 佳' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('region', { name: 'Contenido que se conserva' })).toHaveTextContent('Este es bueno.');
  });

  it('keeps source phrases as draft references and publishes only an authored example', async () => {
    const references = { 'word-1': { url: 'https://example.com/dictionary/好-hao', retrieved: '2026-11-04', examples: [{ chinese: '你好。', pinyin: 'Nǐ hǎo.', spanish: 'Hola.' }] } };
    localStorage.setItem('jiayou-content-draft-v1', JSON.stringify({ schemaVersion: 1, baseRevision: 'rev-1', snapshot: base, references }));
    render(() => <Editor />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revisar' }));
    expect(screen.getByText(/Frases de referencia/)).toBeInTheDocument();
    expect(screen.getByText(/Esta entrada conserva/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha' }));
    // A word without sentences starts with none; "Añadir frase" opens the first one.
    expect(screen.queryByLabelText('Frase en chino')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Añadir frase' }));
    fireEvent.input(screen.getByLabelText('Frase en chino'), { target: { value: '这个办法很好。' } });
    fireEvent.input(screen.getByLabelText('Traducción de la frase'), { target: { value: 'Este método es muy bueno.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!);
    expect(saved.references).toEqual(references);
    expect(saved.snapshot.vocabulary[0].examples).toEqual([{ chinese: '这个办法很好。', spanish: 'Este método es muy bueno.' }]);
    expect(saved.snapshot.vocabulary[0].example).toBeUndefined();
    expect(JSON.stringify(saved.snapshot)).not.toContain('Hola.');
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getByRole('cell', { name: '这个办法很好。 · Este método es muy bueno.' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar frase' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    expect(JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot.vocabulary[0].examples).toEqual([]);
  });

  it('saves edits without changing the word ID and restores the draft', async () => {
    const view = render(() => <Editor />);
    await openWord();
    fireEvent.input(screen.getByLabelText('Sílaba de 好'), { target: { value: 'hao4' } });
    fireEvent.input(screen.getByLabelText('Significado (el de la tarjeta)'), { target: { value: 'bien' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!);
    expect(saved.snapshot.vocabulary[0]).toMatchObject({ id: 'word-1', pinyin: 'hào', senses: [{ text: 'bien' }] });
    view.unmount();
    render(() => <Editor />);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Borrador guardado'));
    await openWord('hào');
    expect(screen.getByLabelText('Significado (el de la tarjeta)')).toHaveValue('bien');
  });

  it('edits uses as rows: part of speech, text, note, order', async () => {
    render(() => <Editor />);
    await openWord();
    fireEvent.change(screen.getAllByLabelText('Categoría')[0], { target: { value: 'adjetivo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir uso' }));
    const texts = screen.getAllByLabelText(/^Significado/);
    fireEvent.input(texts[1], { target: { value: 'bien' } });
    fireEvent.input(screen.getAllByLabelText('Nota de uso')[1], { target: { value: 'como respuesta' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Subir este uso' })[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot.vocabulary[0].senses;
    // The new use inherits "adjetivo" from the one above it, then moves first: it becomes the card's use.
    expect(saved[0]).toEqual({ pos: 'adjetivo', text: 'bien', note: 'como respuesta' });
    expect(saved[1].pos).toBe('adjetivo');
  });

  it('shows the content version and keeps changes in memory when storage fails', async () => {
    render(() => <Editor />);
    await openWord();
    expect(screen.getByText(/contenido v3/)).toBeInTheDocument();
    fireEvent.input(screen.getByLabelText('Significado (el de la tarjeta)'), { target: { value: 'bien' } });
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('sin espacio'); });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    expect(screen.getByRole('alert')).toHaveTextContent('sin espacio');
    expect(screen.getByLabelText('Significado (el de la tarjeta)')).toHaveValue('bien');
  });

  it('keeps focus while typing several characters and assigns filtered words to a topic', async () => {
    render(() => <Editor />);
    await openWord();
    const input = screen.getByLabelText('Significado (el de la tarjeta)') as HTMLTextAreaElement;
    input.focus();
    for (const value of ['a', 'am', 'amo']) fireEvent.input(input, { target: { value } });
    expect(document.activeElement).toBe(input);
    expect(screen.getByLabelText('Significado (el de la tarjeta)')).toHaveValue('amo');
    fireEvent.click(screen.getByRole('button', { name: 'Temas' }));
    fireEvent.click(screen.getByRole('button', { name: /好.*Saludos/ }));
    fireEvent.input(screen.getByLabelText('Buscar palabras del tema'), { target: { value: 'amo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Asignar resultados' }));
    expect(screen.getByRole('checkbox', { name: /好.*amo/ })).toBeChecked();
  });

  it('confirms before discarding changes and warns before leaving', async () => {
    render(() => <Editor />);
    await openWord();
    fireEvent.input(screen.getByLabelText('Significado (el de la tarjeta)'), { target: { value: 'bien' } });
    const event = new Event('beforeunload', { cancelable: true });
    expect(window.dispatchEvent(event)).toBe(false);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Descartar borrador' }));
    await openWord();
    expect(screen.getByLabelText('Significado (el de la tarjeta)')).toHaveValue('bueno');
  });

  it('restores legacy Verbos as a theme alongside other word assignments', async () => {
    const snapshot = structuredClone(base);
    snapshot.topics.push({ id: 'verbos', title: 'Verbos', glyph: '做', kind: 'theme', characters: [] });
    mockPublished(snapshot);
    const draft = structuredClone(snapshot);
    Object.assign(draft.topics[2], { kind: 'tag' });
    draft.vocabulary[0].topicIds = ['verbos'];
    localStorage.setItem('jiayou-content-draft-v1', JSON.stringify({ schemaVersion: 1, baseRevision: 'rev-1', snapshot: draft }));
    render(() => <Editor />);
    await openWord();
    const topics = within(screen.getByRole('group', { name: 'Temas y subtemas' }));
    expect(topics.getByRole('checkbox', { name: 'Verbos' })).toBeChecked();
    fireEvent.click(topics.getByRole('checkbox', { name: 'Personas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot;
    expect(saved.vocabulary[0].topicIds).toEqual(['verbos', 'personas']);
    expect(saved.topics[2]).toEqual(snapshot.topics[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Temas' }));
    fireEvent.click(screen.getByRole('button', { name: /Verbos/ }));
    const kind = screen.getByLabelText('Tipo de tema');
    expect(kind).toHaveValue('theme');
    expect(within(kind).getAllByRole('option').map(option => option.textContent)).toEqual(['Tema', 'Subtema']);
  });

  it('derives a new topic id from its title and lists the change in the review', async () => {
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(() => <Editor />);
    await screen.findByRole('button', { name: /好.*hǎo/ });
    fireEvent.click(screen.getByRole('button', { name: 'Temas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo tema' }));
    fireEvent.input(screen.getByLabelText('Nombre'), { target: { value: 'Números' } });
    fireEvent.input(screen.getByLabelText('Carácter representativo'), { target: { value: '一' } });
    fireEvent.input(screen.getByLabelText('Añadir caracteres'), { target: { value: '一二三四五' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    expect(screen.getByText('Tema · numeros')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getByText('1 elemento modificado.')).toBeInTheDocument();
    expect(screen.getByText('Tema nuevo')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Descargar para publicar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Archivo de publicación descargado');
    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('offers export only outside Konae even if a legacy server responds', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
    render(() => <Editor />);
    await openWord();
    fireEvent.click(screen.getByRole('button', { name: /Revisar/ }));
    expect(await screen.findByText(/Abre el editor de Konae/)).toBeInTheDocument();
    expect(screen.queryByText(/Promover a la versión/)).toBeNull();
  });

  it('edits pinyin by syllable and tone, keeps capitals and selects topics with chips', async () => {
    render(() => <Editor />);
    await openWord();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Tono de 好' })).getByRole('radio', { name: '·' }));
    expect(screen.getByRole('button', { name: /好.*hao/ })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Tono de 好' })).getByRole('radio', { name: '3' }));
    const chip = screen.getByRole('checkbox', { name: /Saludos/ });
    expect(chip).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(chip);
    expect(chip).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Editar como texto' }));
    fireEvent.input(screen.getByLabelText('Pinyin'), { target: { value: 'Hǎo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Editar por sílabas' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Tono de 好' })).getByRole('radio', { name: '4' }));
    expect(screen.getByRole('button', { name: /好.*Hào/ })).toBeInTheDocument();
  });

  it('links a synonym on both words and shows it in the review diff', async () => {
    const rich = structuredClone(base);
    rich.vocabulary.push({
      id: 'word-2',
      simplified: '佳',
      traditional: '佳',
      pinyin: 'jiā',
      senses: [{ text: 'bueno' }, { text: 'excelente' }],
      level: 1,
      characters: ['佳'],
      topicIds: [],
      sourceId: 'hsk-2-0',
    });
    mockPublished(rich);
    render(() => <Editor />);
    await openWord();
    fireEvent.input(screen.getByLabelText('Buscar sinónimos'), { target: { value: 'excelente' } });
    const hits = await screen.findByRole('listbox', { name: 'Resultados' });
    fireEvent.click(within(hits).getByRole('button', { name: /佳/ }));
    expect(screen.getByRole('button', { name: /Quitar 佳 de sinónimos/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!);
    expect(saved.snapshot.vocabulary.find((w: { id: string }) => w.id === 'word-1').relations).toEqual([{ kind: 'synonym', id: 'word-2' }]);
    expect(saved.snapshot.vocabulary.find((w: { id: string }) => w.id === 'word-2').relations).toEqual([{ kind: 'synonym', id: 'word-1' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getByText(/Sinónimos: 佳/)).toBeInTheDocument();
  });

  it('points a new word that already exists to the existing entry', async () => {
    render(() => <Editor />);
    await screen.findByRole('button', { name: /好.*hǎo/ });
    fireEvent.click(screen.getByRole('button', { name: 'Nueva palabra' }));
    fireEvent.input(screen.getByLabelText('Simplificado'), { target: { value: 'a好b' } });
    expect(screen.getByLabelText('Simplificado')).toHaveValue('好');
    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent('好 ya existe.');
    expect(notice).toHaveTextContent('bueno');
    fireEvent.click(within(notice).getByRole('button', { name: 'Editar esta palabra' }));
    expect(screen.getByLabelText('Significado (el de la tarjeta)')).toHaveValue('bueno');
    expect(screen.queryByRole('button', { name: /Palabra nueva/ })).toBeNull();
  });

  it('files a new word under the filtered level, lists it first and finds it again under Extra', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(() => <Editor />);
    await screen.findByRole('button', { name: /好.*hǎo/ });
    fireEvent.click(screen.getByRole('button', { name: 'HSK 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nueva palabra' }));
    expect(within(screen.getByRole('radiogroup', { name: 'Lista' })).getByRole('radio', { name: '2' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.input(screen.getByLabelText('Simplificado'), { target: { value: '你好' } });
    fireEvent.input(screen.getByLabelText('Sílaba de 你'), { target: { value: 'ni3' } });
    fireEvent.input(screen.getByLabelText('Sílaba de 好'), { target: { value: 'hao3' } });
    fireEvent.input(screen.getByLabelText('Significado (el de la tarjeta)'), { target: { value: 'hola' } });
    vi.advanceTimersByTime(1000);
    const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!);
    const word = saved.snapshot.vocabulary.find((w: { simplified: string }) => w.simplified === '你好');
    expect(word).toMatchObject({ id: 'word-4f60-597d-ni3-hao3', level: 2, pinyin: 'nǐ hǎo', senses: [{ text: 'hola' }] });
    fireEvent.click(screen.getByRole('radio', { name: 'Extra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Extra' }));
    const rows = screen.getAllByRole('button', { name: /hola|bueno/ });
    expect(rows[0]).toHaveTextContent('你好');
    expect(rows[0]).toHaveTextContent('Nueva');
    expect(screen.queryByRole('button', { name: /好.*bueno/ })).toBeNull();
    vi.useRealTimers();
  });

  it('moves a published word to another list and says progress is kept', async () => {
    render(() => <Editor />);
    await openWord();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Lista' })).getByRole('radio', { name: '3' }));
    expect(screen.getByText(/Pasa de HSK 1 a HSK 3/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getByRole('cell', { name: 'HSK 3' })).toBeInTheDocument();
  });
});

it('filters, edits and restores a non-HSK character when the plain draft exceeds storage quota', async () => {
  const data = structuredClone(base);
  data.characters.push({ character: '氢', traditional: '氫', pinyin: 'qīng', definition: 'hidrógeno', radical: '气', stroke_count: 9, general_standard: 1542, frequency_rank: 0 });
  mockPublished(data);
  const write = localStorage.setItem.bind(localStorage);
  vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
    if (value.startsWith('{')) throw new DOMException('quota', 'QuotaExceededError');
    write(key, value);
  });
  const view = render(() => <Editor />);
  fireEvent.click(await screen.findByRole('button', { name: 'Caracteres' }));
  expect(screen.getByText('7 caracteres')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Fuera de HSK' }));
  expect(screen.getByText('1 carácter')).toBeVisible();
  fireEvent.input(screen.getByLabelText('Buscar caracteres'), { target: { value: 'qing' } });
  fireEvent.click(screen.getByRole('button', { name: /氢/ }));
  fireEvent.input(screen.getByLabelText('Definición'), { target: { value: 'gas hidrógeno' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
  expect(localStorage.getItem('jiayou-content-draft-v1')).toMatch(/^lz16:/);
  view.unmount();
  render(() => <Editor />);
  fireEvent.click(await screen.findByRole('button', { name: 'Revisar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Fuera de HSK' }));
  expect(screen.getByRole('article', { name: 'Cambios de 氢' })).toHaveTextContent('gas hidrógeno');
});

it('restores unfinished character fields, completes the form and shows every change for review', async () => {
  const view = render(() => <Editor />);
  const open = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Caracteres' }));
    fireEvent.click(screen.getByRole('button', { name: /好.*hǎo/ }));
  };
  const input = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  await open();
  input('Frase en chino', '你好！');
  click('Añadir desglose por piezas');
  input('Piezas en orden', '女子');
  input('Pista de 0 · 女', 'mujer');
  click('Añadir nota histórica');
  click('Añadir evolución');
  click('Añadir grafía');
  input('Grafía 1', '女-oracle');
  click('Guardar borrador');
  view.unmount();
  render(() => <Editor />);
  await open();
  expect(screen.getByLabelText('Pista de 0 · 女')).toHaveValue('mujer');
  expect(screen.getByLabelText('Frase en chino')).toHaveValue('你好！');
  expect(screen.getByLabelText('Grafía 1')).toHaveValue('女-oracle');
  input('Pista de 1 · 子', 'niño');
  input('Distribución de trazos', '000111');
  input('Pinyin de la frase', 'Nǐ hǎo!');
  input('Traducción de la frase', '¡Hola!');
  input('Nota histórica', 'En 好 se distinguen 女 y 子.');
  input('Descripción de la grafía 1', 'Una mujer y un niño');
  input('Pinyin del carácter', 'hǎo, hào');
  input('Rango de frecuencia', '30');
  click('Guardar borrador');
  const saved = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!);
  expect(saved.snapshot.characters[0]).toMatchObject({
    character: '好', pinyin: 'hǎo, hào', hsk_level: 1, frequency_rank: 30,
    shape: { chars: '女子', roles: 'vv', hints: ['mujer', 'niño'], strokes: '000111' },
    sentence: { chinese: '你好！', pinyin: 'Nǐ hǎo!', spanish: '¡Hola!' },
    origin: { evolution: { images: ['女-oracle'], descriptions: ['Una mujer y un niño'] } },
  });
  click('Revisar');
  const review = screen.getByRole('article', { name: 'Cambios de 好' });
  for (const text of ['Rango de frecuencia', 'Pinyin', 'Frase del carácter', 'Componentes', 'Historia del carácter']) {
    expect(review).toHaveTextContent(text);
  }
  click('Editar ficha');
  click('Quitar nota histórica');
  click('Quitar desglose');
  click('Añadir significado y sonido');
  input('Componente semántico', '女');
  input('Componente fonético', '子');
  input('Distribución de trazos', 'sssppp');
  click('Guardar borrador');
  const next = JSON.parse(localStorage.getItem('jiayou-content-draft-v1')!).snapshot.characters[0];
  expect(next.parts).toMatchObject({ semantic: '女', phonetic: '子', strokes: 'sssppp' });
  expect(next.origin).toBeUndefined();
  expect(next.shape).toBeUndefined();
});
