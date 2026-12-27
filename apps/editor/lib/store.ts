import { createContext, createDeferred, createMemo, createSignal, useContext, type Accessor } from 'solid-js';
import { WORD_POS_LABELS, sensesText, type WordPos, type WordSense } from '@jiayou/content';
import { createStore, produce, unwrap } from 'solid-js/store';
import type { VocabularyEntry } from '../../web/src/data/vocabulary';
import type { Topic } from '../../web/src/data/topics';
import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import type { ContentDraft, ContentSnapshot, DictionaryCharacter } from '@jiayou/content';
import {
  currentDictionary, dictionaryParts, konaeRuntime, publishDictionary, readDictionarySnapshot, topicMembers,
  upgradeDictionaryTopics, validateDraft, validateSnapshot, type DictionaryRelease,
} from '@jiayou/content';
import { wordId } from '@jiayou/chinese';
import type { HskLevel } from '../../web/src/types';
import { formatWordRelations, SYMMETRIC_RELATION_KINDS, wordExamples, type WordRelationKind } from '@jiayou/content';
import legacyExamples from '../../web/src/data/vocabulary/examples.json';
import type { VocabularyExample } from '../../web/src/data/vocabulary';

/** The sentences a word shows in the app: its list, else its single legacy sentence or the sidecar one. */
export const examplesFor = (word: VocabularyEntry): VocabularyExample[] =>
  wordExamples(word, (legacyExamples as Record<string, VocabularyExample>)[word.simplified]);

const examplesText = (list: VocabularyExample[]) => list.map((example) => [example.chinese, example.pinyin, example.spanish].filter(Boolean).join(' · ')).join('\n');

export const STORAGE_KEY = 'jiayou-content-draft-v1';
const compressedPrefix = 'lz16:';

function readLocalDraft() {
  const value = localStorage.getItem(STORAGE_KEY);
  if (!value?.startsWith(compressedPrefix)) return value;
  return decompressFromUTF16(value.slice(compressedPrefix.length)) || value;
}

function writeLocalDraft(value: string) {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== 'QuotaExceededError') throw error;
    localStorage.setItem(STORAGE_KEY, compressedPrefix + compressToUTF16(value));
  }
}

export type Section = 'words' | 'characters' | 'topics' | 'collections' | 'review';
export interface ContentVersion { version: number; date: string; notes: string }
export interface FieldChange { name: string; before: string; after: string }
export interface Change { kind: 'word' | 'character' | 'topic' | 'collection' | 'order'; id: string; title: string; subtitle: string; level?: HskLevel; isNew: boolean; fields: FieldChange[] }
export interface PromotionPlan { files: string[]; version: ContentVersion }
export interface PromotionResult { version: ContentVersion; files: string[]; revision: string }

export const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export const message = (error: unknown) => (error instanceof Error ? error.message : 'Ha ocurrido un error.');

/** A saved draft may hold half-typed entries; publication validation runs on filled-in placeholders instead. */
export function validateEditableDraft(value: unknown, base: ContentSnapshot, revision: string, hostedVersion?: number): asserts value is ContentDraft {
  if (!value || typeof value !== 'object') throw new Error('Formato de borrador inválido.');
  const draft = value as ContentDraft;
  if (!draft.snapshot || !Array.isArray(draft.snapshot.vocabulary) || !Array.isArray(draft.snapshot.characters) || !Array.isArray(draft.snapshot.topics)) throw new Error('Formato de borrador inválido.');
  if (hostedVersion !== undefined) upgradeDictionaryTopics(draft.snapshot.topics, hostedVersion);
  const candidate = copy(draft);
  for (const w of candidate.snapshot.vocabulary) {
    if (!w || ['simplified', 'traditional', 'pinyin'].some((key) => typeof (w as unknown as Record<string, unknown>)[key] !== 'string') || !Array.isArray(w.senses)) throw new Error('Palabra inválida.');
    w.simplified ||= '字'; w.traditional ||= '字'; w.pinyin ||= 'zi'; w.characters = Array.from(w.simplified);
    // A use still being typed is filled in for validation; an empty note is simply left out.
    if (!w.senses.length) w.senses = [{ text: 'pendiente' }];
    for (const sense of w.senses) { sense.text ||= 'pendiente'; if (!sense.note) delete sense.note; }
    if (w.example) {
      if (typeof w.example.chinese !== 'string' || typeof w.example.spanish !== 'string') throw new Error('Frase inválida.');
      w.example.chinese ||= '字'; w.example.spanish ||= 'pendiente';
    }
    // A sentence still being typed is filled in for validation; an empty reading is left out.
    for (const example of w.examples ?? []) {
      if (typeof example.chinese !== 'string' || typeof example.spanish !== 'string') throw new Error('Frase inválida.');
      example.chinese ||= '字'; example.spanish ||= 'pendiente';
      if (!example.pinyin) delete example.pinyin;
    }
  }
  const originals = new Map(base.characters.map(row => [row.character, row]));
  for (const c of candidate.snapshot.characters) {
    if (!c || typeof c.definition !== 'string') throw new Error('Carácter inválido.');
    c.definition ||= 'pendiente';
    if (c.gloss === '') delete c.gloss;
    if (c.example && JSON.stringify(c.example) !== JSON.stringify(originals.get(c.character)?.example)) {
      c.example.word ||= '字'; c.example.pinyin ||= 'zi'; c.example.es ||= 'pendiente';
    }
  }
  for (const t of candidate.snapshot.topics) {
    if (!t || typeof t.title !== 'string' || typeof t.glyph !== 'string') throw new Error('Tema inválido.');
    t.title ||= 'pendiente'; t.glyph ||= '字';
  }
  validateDraft(candidate, base, revision);
  // Keep the normalized kinds and revision, leaving half-typed fields untouched.
  draft.baseRevision = candidate.baseRevision;
  draft.snapshot.topics.forEach((topic, index) => { topic.kind = candidate.snapshot.topics[index].kind; });
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const show = (value: unknown): string => {
  if (value === undefined || value === null || value === '') return '';
  if (Array.isArray(value)) return value.join(' ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

/** "Verbo: comparar · Preposición: más que" for review diffs. */
const formatSenses = (senses: WordSense[] | undefined) =>
  (senses ?? []).map((sense) => `${sense.pos ? `${WORD_POS_LABELS[sense.pos]}: ` : ''}${sense.text}${sense.note ? ` (${sense.note})` : ''}`).join(' · ');

const WORD_FIELDS: [keyof VocabularyEntry, string][] = [['simplified', 'Simplificado'], ['traditional', 'Tradicional'], ['pinyin', 'Pinyin'], ['senses', 'Significados'], ['level', 'Nivel'], ['topicIds', 'Temas'], ['relations', 'Relaciones']];
const CHARACTER_FIELDS: [keyof DictionaryCharacter, string][] = [['gloss', 'Significado breve'], ['definition', 'Definición'], ['pinyin', 'Pinyin'], ['traditional', 'Tradicional'], ['radical', 'Radical'], ['stroke_count', 'Trazos']];
const TOPIC_FIELDS: [keyof Topic, string][] = [['title', 'Nombre'], ['glyph', 'Carácter representativo'], ['kind', 'Tipo'], ['parentId', 'Dentro de'], ['listed', 'Visible en Temas'], ['characters', 'Caracteres'], ['wordIds', 'Palabras']];

/** Field by field differences between the draft and the published snapshot. */
export const diffSnapshots = (current: ContentSnapshot, original: ContentSnapshot): Change[] => {
  const result: Change[] = [];
  const topicTitle = new Map(current.topics.map((topic) => [topic.id, topic.title]));
  const wordTitle = new Map(current.vocabulary.map((word) => [word.id, word.simplified || word.id]));
  const titles = (ids: string[]) => ids.map((id) => topicTitle.get(id) ?? id).join(', ');
  const relationText = (value: unknown) => formatWordRelations(value as VocabularyEntry['relations'], (id) => wordTitle.get(id) ?? id);
  const oldWords = new Map(original.vocabulary.map((row) => [row.id, row]));
  for (const word of current.vocabulary) {
    const before = oldWords.get(word.id);
    if (before && same(before, word)) continue;
    const fields: FieldChange[] = [];
    for (const [key, name] of WORD_FIELDS) {
      const a = before?.[key];
      const b = word[key];
      if (before && same(a, b)) continue;
      const format = key === 'topicIds' ? (value: unknown) => titles(value as string[]) : key === 'level' ? (value: unknown) => (value ? `HSK ${String(value)}` : 'Extra') : key === 'relations' ? relationText : key === 'senses' ? (value: unknown) => formatSenses(value as WordSense[] | undefined) : show;
      fields.push({ name, before: before ? format(a) : '', after: format(b) });
    }
    if (before && !!before.retired !== !!word.retired) fields.push({ name: 'Retirada', before: before.retired ? 'sí' : 'no', after: word.retired ? 'sí' : 'no' });
    const priorExamples = before ? examplesText(examplesFor(before)) : '';
    const nextExamples = examplesText(examplesFor(word));
    if (priorExamples !== nextExamples) fields.push({ name: 'Frases', before: priorExamples, after: nextExamples });
    if (fields.length) result.push({ kind: 'word', id: word.id, title: word.simplified || 'Palabra nueva', subtitle: `${word.pinyin} · ${sensesText(word.senses ?? [])}`, level: word.level, isNew: !before, fields });
  }
  const oldChars = new Map(original.characters.map((row) => [row.character, row]));
  for (const char of current.characters) {
    const before = oldChars.get(char.character);
    if (before && same(before, char)) continue;
    const fields: FieldChange[] = [];
    for (const [key, name] of CHARACTER_FIELDS) {
      if (before && same(before[key], char[key])) continue;
      fields.push({ name, before: before ? show(before[key]) : '', after: show(char[key]) });
    }
    if (!before || !same(before.example, char.example)) {
      const example = (value: DictionaryCharacter['example']) => (value ? `${value.word} · ${value.pinyin} · ${value.es}` : '');
      fields.push({ name: 'Ejemplo', before: before ? example(before.example) : '', after: example(char.example) });
    }
    if (fields.length) result.push({ kind: 'character', id: char.character, title: char.character, subtitle: `${char.pinyin} · ${char.gloss || char.definition}`, level: char.hsk_level, isNew: !before, fields });
  }
  const oldTopics = new Map(original.topics.map((row) => [row.id, row]));
  for (const topic of current.topics) {
    const before = oldTopics.get(topic.id);
    if (before && same(before, topic)) continue;
    const fields: FieldChange[] = [];
    for (const [key, name] of TOPIC_FIELDS) {
      if (before && same(before[key], topic[key])) continue;
      const format = (row: Topic) => {
        if (key === 'wordIds') return row.wordIds?.map((id) => wordTitle.get(id) ?? id).join(', ') ?? '';
        if (key === 'parentId' && row.parentId) return topicTitle.get(row.parentId) ?? row.parentId;
        return show(row[key]);
      };
      fields.push({ name, before: before ? format(before) : '', after: format(topic) });
    }
    if (fields.length) result.push({ kind: topic.kind === 'collection' ? 'collection' : 'topic', id: topic.id, title: topic.title || (topic.kind === 'collection' ? 'Lista nueva' : 'Tema nuevo'), subtitle: topic.glyph, isNew: !before, fields });
  }
  // Adding a topic is its own change; the order entry only reports published topics that moved.
  for (const lists of [false, true]) {
    const matches = (topic: Topic) => (topic.kind === 'collection') === lists;
    const before = original.topics.filter(matches);
    const originalIds = new Set(before.map(topic => topic.id));
    const after = current.topics.filter(topic => matches(topic) && originalIds.has(topic.id));
    if (same(after.map(topic => topic.id), [...originalIds])) continue;
    const titles = (rows: Topic[]) => rows.map(topic => topic.title).join(' → ');
    result.unshift({ kind: 'order', id: lists ? 'lists' : 'order', title: lists ? 'Orden de las listas' : 'Orden de los temas',
      subtitle: '', isNew: false, fields: [{ name: 'Orden', before: titles(before), after: titles(after) }] });
  }
  return result;
};

const asciiSlug = (title: string) => title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

export type ServerState = 'unknown' | 'available' | 'missing';

export function createEditorStore() {
  const [base, setBase] = createSignal<ContentSnapshot>();
  const empty = (): ContentSnapshot => ({ schemaVersion: 1, vocabulary: [], characters: [], topics: [] });
  const [state, setState] = createStore<{ snapshot: ContentSnapshot }>({ snapshot: empty() });
  const [loaded, setLoaded] = createSignal(false);
  const [tick, setTick] = createSignal(0);
  const [revision, setRevision] = createSignal('');
  const [version, setVersion] = createSignal<ContentVersion>({ version: 0, date: '', notes: '' });
  const [section, setSection] = createSignal<Section>('words');
  const [selected, setSelected] = createSignal('');
  const [status, setStatus] = createSignal('Cargando contenido...');
  const [error, setError] = createSignal('');
  const [storageBlocked, setStorageBlocked] = createSignal(false);
  const [dirty, setDirty] = createSignal(false);
  const [rawStored, setRawStored] = createSignal<string | null>(null);
  const [server, setServer] = createSignal<ServerState>('unknown');
  const [promotion, setPromotion] = createSignal<PromotionResult>();
  const [references, setReferences] = createSignal<ContentDraft['references']>({});

  const snapshot = () => state.snapshot;
  const ready = loaded;

  const hosted = Boolean(konaeRuntime());
  let release: DictionaryRelease | undefined;

  const loadBase = async () => {
    if (hosted) {
      release = await currentDictionary();
      if (!release) throw new Error('El diccionario aún no está publicado en Konae.');
      const data = await readDictionarySnapshot(release);
      setVersion({ version: release.version, date: release.date, notes: release.notes });
      return { data, manifest: release };
    }

    const root = `${import.meta.env.BASE_URL}base/`;
    const [snapshotResponse, manifestResponse, versionResponse] = await Promise.all([
      fetch(`${root}snapshot.json`), fetch(`${root}revision.json`), fetch(`${root}version.json`),
    ]);
    if (!snapshotResponse.ok || !manifestResponse.ok) throw new Error('No se pudo cargar el contenido publicado.');
    const data: unknown = await snapshotResponse.json();
    validateSnapshot(data);
    const manifest: unknown = await manifestResponse.json();
    if (!manifest || typeof manifest !== 'object' || !('revision' in manifest) || typeof manifest.revision !== 'string') {
      throw new Error('La revisión del contenido no es válida.');
    }
    if (versionResponse.ok) {
      const row = (await versionResponse.json().catch(() => null)) as Partial<ContentVersion> | null;
      if (row && typeof row.version === 'number') setVersion({ version: row.version, date: typeof row.date === 'string' ? row.date : '', notes: typeof row.notes === 'string' ? row.notes : '' });
    }
    return { data, manifest: { revision: manifest.revision } };
  };

  const load = async () => {
    try {
      const { data, manifest } = await loadBase();
      setBase(copy(data));
      setRevision(manifest.revision);
      setState('snapshot', copy(data));
      setLoaded(true);
      try {
        const stored = readLocalDraft();
        setRawStored(stored);
        if (stored) {
          const draft: unknown = JSON.parse(stored);
          validateEditableDraft(draft, data, manifest.revision, release?.version);
          setState('snapshot', copy(draft.snapshot));
          setReferences(copy(draft.references ?? {}));
          setTick((value) => value + 1);
          setStatus('Borrador guardado en este dispositivo');
        } else setStatus('Contenido publicado cargado');
      } catch (err) {
        setStorageBlocked(true);
        setError(`No se pudo leer el borrador guardado. ${message(err)} Exporta o revisa la copia antes de reemplazarla.`);
        setStatus('Contenido publicado cargado');
      }
    } catch (err) {
      setError(message(err));
      setStatus('No se pudo cargar el editor');
    }
    if (hosted) {
      setServer(release ? 'available' : 'missing');
      return;
    }
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}__content/status`.replace(/^\.\//, '/'));
      setServer(response.ok ? 'available' : 'missing');
    } catch {
      setServer('missing');
    }
  };

  let autosave: ReturnType<typeof setTimeout> | undefined;
  const edit = (fn: (next: ContentSnapshot) => void) => {
    if (!loaded()) return;
    setState('snapshot', produce(fn));
    setTick((value) => value + 1);
    setDirty(true);
    setStatus('Cambios sin guardar');
    setError('');
    // A closed tab or a stray reload must not lose a new word, so drafts save themselves shortly after typing stops.
    clearTimeout(autosave);
    if (!storageBlocked()) autosave = setTimeout(() => { if (dirty()) save(); }, 800);
  };

  const draft = (): ContentDraft => ({ schemaVersion: 1, baseRevision: revision(), snapshot: copy(unwrap(state.snapshot)), references: copy(references()) });

  const save = () => {
    try {
      if (storageBlocked()) throw new Error('El borrador guardado no se puede leer. Importa una copia válida para reemplazarlo.');
      const serialized = JSON.stringify(draft());
      writeLocalDraft(serialized);
      setRawStored(serialized);
      setDirty(false);
      setStatus('Borrador guardado en este dispositivo');
      setError('');
    } catch (err) {
      setError(`No se pudo guardar. ${message(err)}`);
      setStatus('Cambios sin guardar');
    }
  };

  const download = (name: string, body: string) => {
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url; link.download = name; link.click();
    URL.revokeObjectURL(url);
  };
  const exportDraft = () => download('jiayou-borrador.json', JSON.stringify(draft(), null, 2));
  const downloadStored = () => { const raw = rawStored(); if (raw !== null) download('jiayou-borrador-guardado.json', raw); };
  const publication = () => {
    try {
      validateSnapshot(unwrap(state.snapshot), base());
      download('jiayou-publicacion.json', JSON.stringify(draft(), null, 2));
      setError('');
      setStatus('Archivo de publicación descargado');
      return true;
    } catch (err) {
      setError(`Revisa el contenido antes de publicarlo. ${message(err)}`);
      return false;
    }
  };

  const importDraft = async (file: File) => {
    const original = base();
    if (!original) return;
    try {
      const value: unknown = JSON.parse(await file.text());
      validateEditableDraft(value, original, revision(), release?.version);
      setState('snapshot', copy(value.snapshot));
      setReferences(copy(value.references ?? {}));
      setTick((v) => v + 1);
      setStorageBlocked(false); setDirty(true); setError('');
      setStatus('Borrador importado. Guarda los cambios.');
    } catch (err) {
      setError(`No se pudo importar. ${message(err)}`);
    }
  };

  const resetDraft = () => {
    if (!window.confirm('¿Descartar los cambios y el borrador guardado en este dispositivo?')) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
      setRawStored(null); setStorageBlocked(false);
      setState('snapshot', copy(base()!));
      setReferences({});
      setTick((v) => v + 1);
      setSelected(''); setDirty(false); setError('');
      setStatus('Contenido publicado cargado');
    } catch (err) {
      setError(`No se pudo borrar el borrador. ${message(err)}`);
    }
  };

  const changes = createMemo(() => {
    const original = base();
    if (!original || !loaded()) return [];
    tick();
    return diffSnapshots(unwrap(state.snapshot), original);
  });
  // The badge and the review list can lag a keystroke; the forms cannot.
  const changesDeferred = createDeferred(changes, { timeoutMs: 250 });

  const api = async <T,>(path: string, body: unknown): Promise<T> => {
    const response = await fetch(`/__content/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) throw new Error(payload.error ?? 'El servidor rechazó la petición.');
    return payload;
  };
  const plan = async (): Promise<PromotionPlan> => {
    if (!hosted) return api<PromotionPlan>('plan', { draft: draft() });
    const candidate = draft();
    validateDraft(candidate, base()!, revision());
    dictionaryParts(candidate.snapshot);
    return { files: [], version: version() };
  };

  const promote = async (notes: string) => {
    const candidate = draft();
    const previousTick = tick();
    validateSnapshot(candidate.snapshot, base());
    const result = await (async (): Promise<PromotionResult> => {
      if (!hosted) return api<PromotionResult>('promote', { draft: candidate, notes });
      if (!release) throw new Error('Vuelve a cargar el contenido publicado.');
      release = await publishDictionary(candidate.snapshot, release, notes.trim() || 'Correcciones del diccionario.');
      const { revision, version, date, notes: publishedNotes } = release;
      return { revision, version: { version, date, notes: publishedNotes }, files: [] };
    })();
    const next = candidate.snapshot;
    setBase(next);
    setRevision(result.revision);
    setVersion(result.version);
    if (tick() !== previousTick) {
      save();
      setPromotion(result);
      return result;
    }
    setState('snapshot', copy(next));
    setTick((v) => v + 1);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* the draft is already promoted */ }
    setRawStored(null); setStorageBlocked(false); setDirty(false); setError('');
    setPromotion(result);
    setReferences({});
    setStatus(`Contenido promovido a la versión ${result.version.version}`);
    return result;
  };

  const switchSection = (next: Section) => { setSection(next); setSelected(''); };

  const word = createMemo(() => state.snapshot.vocabulary.find((w) => w.id === selected()));
  const character = createMemo(() => state.snapshot.characters.find((c) => c.character === selected()));
  const topic = createMemo(() => state.snapshot.topics.find((t) => t.id === selected()));
  const isNewTopic = (id: string) => !base()?.topics.some((t) => t.id === id);
  const isNewWord = (id: string) => !base()?.vocabulary.some((w) => w.id === id);

  /**
   * A new word takes the catalog id rule (hanzi then reading) until it is promoted; a published id never moves.
   * Retired words stay in the snapshot, so their ids count as taken and a new word gets the next suffix.
   */
  const catalogId = (s: ContentSnapshot, item: VocabularyEntry) => {
    if (!item.simplified || !item.pinyin.trim()) return item.id;
    const stem = wordId(item.simplified, item.pinyin);
    const taken = new Set(s.vocabulary.filter((w) => w !== item).map((w) => w.id));
    let id = stem;
    for (let n = 2; taken.has(id); n++) id = `${stem}-${n}`;
    return id;
  };
  const updateWord = (field: keyof VocabularyEntry, value: string) => edit((s) => {
    const item = s.vocabulary.find((w) => w.id === selected());
    if (!item) return;
    if (field === 'simplified') { item.simplified = value; item.characters = Array.from(value); }
    else Object.assign(item, { [field]: value });
    if ((field === 'simplified' || field === 'pinyin') && isNewWord(item.id)) {
      const next = catalogId(s, item);
      if (next !== item.id) {
        for (const list of s.topics) if (list.wordIds?.includes(item.id)) list.wordIds = list.wordIds.map(id => id === item.id ? next : id);
        item.id = next;
        setSelected(next);
      }
    }
  });
  /** One use of the selected word: its part of speech, text or note. An empty note is removed. */
  const updateSense = (index: number, field: keyof WordSense, value: string) => edit((s) => {
    const sense = s.vocabulary.find((w) => w.id === selected())?.senses[index];
    if (!sense) return;
    if (field === 'pos') { if (value) sense.pos = value as WordPos; else delete sense.pos; }
    else if (field === 'note') { if (value.trim()) sense.note = value; else delete sense.note; }
    else sense.text = value;
  });
  /** A new use takes the part of speech of the last one, as dictionaries group them. */
  const addSense = () => edit((s) => {
    const item = s.vocabulary.find((w) => w.id === selected());
    if (!item) return;
    const pos = item.senses[item.senses.length - 1]?.pos;
    item.senses.push({ ...(pos ? { pos } : {}), text: '' });
  });
  const removeSense = (index: number) => edit((s) => {
    const item = s.vocabulary.find((w) => w.id === selected());
    if (item && item.senses.length > 1) item.senses.splice(index, 1);
  });
  /** The first use is the one cards teach, so order matters. */
  const moveSense = (index: number, step: -1 | 1) => edit((s) => {
    const item = s.vocabulary.find((w) => w.id === selected());
    const to = index + step;
    if (!item || to < 0 || to >= item.senses.length) return;
    [item.senses[index], item.senses[to]] = [item.senses[to], item.senses[index]];
  });
  /** Writes the word's sentences as a list; the single legacy field goes, so the list is all the app reads. */
  const setWordExamples = (change: (list: VocabularyExample[]) => VocabularyExample[]) => edit((s) => {
    const item = s.vocabulary.find((word) => word.id === selected());
    if (!item) return;
    item.examples = change(examplesFor(item).map((example) => ({ ...example })));
    delete item.example;
  });
  const updateWordExample = (index: number, field: keyof VocabularyExample, value: string) =>
    setWordExamples((list) => list.map((example, i) => (i === index ? { ...example, [field]: value } : example)));
  const addWordExample = () => setWordExamples((list) => [...list, { chinese: '', spanish: '' }]);
  const removeWordExample = (index: number) => setWordExamples((list) => list.filter((_, i) => i !== index));
  const setWordLevel = (id: string, level: HskLevel | undefined) => edit((s) => {
    const item = s.vocabulary.find((w) => w.id === id);
    if (!item) return;
    if (level === undefined) delete item.level;
    else item.level = level;
  });
  const toggleWordTopic = (wordId: string, topicId: string, on: boolean) => edit((s) => {
    const item = s.vocabulary.find((w) => w.id === wordId);
    if (item) item.topicIds = on ? [...new Set([...item.topicIds, topicId])] : item.topicIds.filter((id) => id !== topicId);
  });
  /** Add or remove a curated link. Symmetric kinds mirror on the other word; classifier stays one-way. */
  const setWordRelation = (wordId: string, kind: WordRelationKind, targetId: string, on: boolean) => edit((s) => {
    if (wordId === targetId) return;
    if (!s.vocabulary.some((w) => w.id === targetId)) return;
    const apply = (fromId: string, toId: string) => {
      const item = s.vocabulary.find((w) => w.id === fromId);
      if (!item) return;
      const list = item.relations ?? [];
      const exists = list.some((row) => row.kind === kind && row.id === toId);
      if (on && !exists) item.relations = [...list, { kind, id: toId }];
      if (!on && exists) {
        const next = list.filter((row) => !(row.kind === kind && row.id === toId));
        if (next.length) item.relations = next;
        else delete item.relations;
      }
    };
    apply(wordId, targetId);
    if (SYMMETRIC_RELATION_KINDS.has(kind)) apply(targetId, wordId);
  });
  const addWord = (level?: HskLevel) => {
    const id = `nueva-${crypto.randomUUID()}`;
    edit((s) => s.vocabulary.push({ id, simplified: '', traditional: '', pinyin: '', senses: [{ text: '' }], ...(level ? { level } : {}), characters: [], topicIds: [], sourceId: 'curated-extra' }));
    setSelected(id);
    return id;
  };
  const removeWord = (id: string) => {
    if (!isNewWord(id)) return;
    edit((s) => {
      s.vocabulary = s.vocabulary.filter((w) => w.id !== id);
      for (const list of s.topics) if (list.wordIds) list.wordIds = list.wordIds.filter(word => word !== id);
      for (const word of s.vocabulary) {
        if (!word.relations?.length) continue;
        const next = word.relations.filter((row) => row.id !== id);
        if (next.length) word.relations = next;
        else delete word.relations;
      }
    });
    if (selected() === id) setSelected('');
  };
  /**
   * Retiring a published word takes it out of the app's lists but keeps its row and id, so no other
   * entry can take the id. Live words drop their links to it. Clearing the flag publishes it again.
   */
  const setWordRetired = (id: string, retired: boolean) => {
    if (isNewWord(id)) return;
    edit((s) => {
      const item = s.vocabulary.find((w) => w.id === id);
      if (!item) return;
      if (!retired) { delete item.retired; return; }
      item.retired = true;
      for (const word of s.vocabulary) {
        if (!word.relations?.length) continue;
        const next = word.relations.filter((row) => row.id !== id);
        if (next.length === word.relations.length) continue;
        if (next.length) word.relations = next;
        else delete word.relations;
      }
    });
  };

  const updateCharacter = (field: keyof DictionaryCharacter, value: string) => edit((s) => {
    const item = s.characters.find((c) => c.character === selected());
    if (!item) return;
    if (field === 'gloss' && !value) delete item.gloss;
    else Object.assign(item, { [field]: value });
  });
  const updateExample = (field: 'word' | 'pinyin' | 'es', value: string) => edit((s) => {
    const item = s.characters.find((c) => c.character === selected());
    if (item) item.example = { word: '', pinyin: '', es: '', ...item.example, [field]: value };
  });

  const uniqueTopicId = (title: string, except: string) => {
    const taken = new Set(state.snapshot.topics.filter((t) => t.id !== except).map((t) => t.id));
    const stem = asciiSlug(title) || 'tema';
    let id = stem;
    for (let n = 1; taken.has(id); n++) {
      let suffix = '';
      for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) {
        suffix = String.fromCharCode(97 + (i - 1) % 26) + suffix;
      }
      id = stem + suffix;
    }
    return id;
  };
  const addCollection = (parentId?: string) => {
    const id = uniqueTopicId('lista', '');
    edit((s) => s.topics.push({ id, title: '', glyph: '集', kind: 'collection', characters: [], wordIds: [], parentId }));
    setSelected(id);
  };
  const setListParent = (id: string, parentId?: string) => edit((s) => {
    const list = s.topics.find(t => t.kind === 'collection' && t.id === id);
    if (!list) return;
    if (!parentId) delete list.parentId;
    else if (s.topics.some(t => t.kind === 'collection' && t.id === parentId) && !topicMembers(s.topics, id).has(parentId)) {
      list.parentId = parentId;
    }
  });
  const moveSublist = (id: string, direction: -1 | 1) => edit((s) => {
    const siblings = s.topics.flatMap((t, i) => t.kind === 'collection' && t.parentId === selected() ? [i] : []);
    const position = siblings.findIndex(i => s.topics[i].id === id);
    const from = siblings[position];
    const to = siblings[position + direction];
    if (from !== undefined && to !== undefined) [s.topics[from], s.topics[to]] = [s.topics[to], s.topics[from]];
  });
  const setMembership = (ids: string[], add: boolean) => edit((s) => {
    const list = s.topics.find((t) => t.id === selected() && t.kind === 'collection');
    if (!list?.wordIds) return;
    const words = new Set(list.wordIds);
    for (const id of ids) {
      if (add) words.add(id);
      else words.delete(id);
    }
    list.wordIds = [...words];
  });
  const addTopic = () => {
    const id = uniqueTopicId('tema', '');
    edit((s) => s.topics.push({ id, title: '', glyph: '', kind: 'theme', characters: [] }));
    setSelected(id);
    return id;
  };
  /** A new topic's id follows its title until it is promoted; a published id never moves. */
  const updateTopic = (field: 'title' | 'glyph' | 'kind' | 'parentId' | 'listed', value: string | boolean) => edit((s) => {
    const item = s.topics.find((t) => t.id === selected());
    if (!item) return;
    if (field === 'kind') {
      if (value !== 'theme' && value !== 'subtopic') return;
      item.kind = value;
      if (item.kind !== 'subtopic') delete item.parentId;
      if (item.kind !== 'theme') delete item.listed;
      return;
    }
    if (field === 'parentId') {
      if (!value) delete item.parentId;
      else item.parentId = String(value);
      return;
    }
    if (field === 'listed') {
      if (value === false) item.listed = false;
      else delete item.listed;
      return;
    }
    item[field] = value as string;
    if (field === 'title' && isNewTopic(item.id)) {
      const next = uniqueTopicId(String(value), item.id);
      if (next !== item.id) {
        const previous = item.id;
        item.id = next;
        for (const child of s.topics) if (child.parentId === previous) child.parentId = next;
        if (item.kind !== 'collection') {
          for (const w of s.vocabulary) if (w.topicIds.includes(previous)) {
            w.topicIds = w.topicIds.map(id => id === previous ? next : id);
          }
        }
        setSelected(next);
      }
    }
  });
  const setTopicCharacters = (chars: string[]) => edit((s) => {
    const item = s.topics.find((t) => t.id === selected());
    if (item) item.characters = [...new Set(chars)];
  });
  const removeTopic = (id: string) => {
    if (!isNewTopic(id)) return;
    edit((s) => {
      s.topics = s.topics.filter((t) => t.id !== id);
      for (const t of s.topics) if (t.kind === 'collection' && t.parentId === id) delete t.parentId;
      for (const w of s.vocabulary) w.topicIds = w.topicIds.filter((topicId) => topicId !== id);
    });
    if (selected() === id) setSelected('');
  };
  const moveTopic = (direction: number) => edit((s) => {
    const index = s.topics.findIndex((t) => t.id === selected());
    let target = index + direction;
    while (s.topics[target]?.kind === 'collection') target += direction;
    if (index >= 0 && target >= 0 && target < s.topics.length) [s.topics[index], s.topics[target]] = [s.topics[target], s.topics[index]];
  });
  const assignWords = (ids: string[], topicId: string, on: boolean) => edit((s) => {
    const set = new Set(ids);
    for (const w of s.vocabulary) if (set.has(w.id)) w.topicIds = on ? [...new Set([...w.topicIds, topicId])] : w.topicIds.filter((id) => id !== topicId);
  });

  return {
    hosted,
    base, snapshot, ready, revision, version, section, selected, setSelected, status, error, setError, storageBlocked, dirty, rawStored, server, promotion, references, updateWordExample, addWordExample, removeWordExample,
    load, edit, draft, save, exportDraft, downloadStored, publication, importDraft, resetDraft, changes, changesDeferred, plan, promote, switchSection,
    word, character, topic, isNewTopic, isNewWord, updateWord, updateSense, addSense, removeSense, moveSense, setWordLevel, toggleWordTopic, setWordRelation, addWord, removeWord, setWordRetired, updateCharacter, updateExample,
    addCollection, setListParent, moveSublist, setMembership, addTopic, updateTopic, setTopicCharacters, removeTopic, moveTopic, assignWords,
  };
}

export type EditorStore = ReturnType<typeof createEditorStore>;
export const EditorContext = createContext<EditorStore>();
export const useEditor = (): EditorStore => {
  const store = useContext(EditorContext);
  if (!store) throw new Error('El editor no está montado.');
  return store;
};
export type { Accessor };
