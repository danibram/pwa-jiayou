import { isCardList, orderedCharacters, characterLists, dictionaryCounts, dictionaryLists, contentHash, publicationParts, legacyLists, parseCharacterIndex, parseCharacterLevel, parseCommonCharacters, wordLists, type DictionaryList, type DictionaryManifest, type DictionaryRelease } from './dictionary.ts';
import type { HskLevel } from './contracts.ts';
import { relationActions } from './relationActions.ts';
import { assignSentenceIds, validateSnapshot, type ContentSnapshot } from './snapshot.ts';

type ActionInput = Record<string, string | number>;
interface Session { userId: string; name: string; role: string }
interface SignInOptions {
  passkey: boolean;
  passkeySignup: boolean;
  google: boolean;
  password: boolean;
  emailSignup: boolean;
  verifiesEmail: boolean;
}

interface KonaeRuntime {
  files?: {
    url(id: string): Promise<string>;
    upload(blob: File, options: { visibility: 'public' }): Promise<{ id: string; visibility: string }>;
  };
  actions: { call(name: string, input?: ActionInput): Promise<unknown> };
  auth: {
    session(): Promise<Session>;
    options?(): Promise<SignInOptions>;
    signIn(options?: { returnTo: string }): Promise<void>;
    signInWithGoogle(options?: { returnTo: string }): void;
    signInWithPasskey(): Promise<Session>;
    signUpWithPasskey(input: { name: string }): Promise<Session>;
    signInWithPassword(input: { email: string; password: string }): Promise<Session>;
    signUp(input: { email: string; password?: string }): Promise<{ status: 'signed-in'; session: Session } | { status: 'link-sent' }>;
    managePasskeys?(): void;
    signOut(): Promise<{ ok: boolean }>;
  };
}

export const konaeRuntime = () =>
  (globalThis as typeof globalThis & { miniapp?: KonaeRuntime }).miniapp;

export async function editorAccess(expectedUser?: string): Promise<'editor' | 'sign-in' | 'forbidden' | 'unavailable'> {
  const runtime = konaeRuntime();
  if (!runtime) return 'unavailable';
  try {
    const { userId, role } = await runtime.auth.session();
    if (!userId || userId === 'anonymous' || role === 'anonymous') return 'sign-in';
    if (expectedUser && expectedUser !== userId) return 'forbidden';
    const rows = await runtime.actions.call('dictionary.editor');
    return Array.isArray(rows) && rows.length === 1 && rows[0]?.user_id === userId ? 'editor' : 'forbidden';
  } catch {
    return 'unavailable';
  }
}

const record = (value: unknown): value is Record<string, unknown> => (
  !!value && typeof value === 'object' && !Array.isArray(value)
);
const invalid = () => new Error('La publicación del diccionario está incompleta o tiene un formato inválido.');

export function parseDictionaryRelease(value: unknown): DictionaryRelease {
  if (!record(value) || typeof value.revision !== 'string' || typeof value.version !== 'number'
    || !Number.isSafeInteger(value.version) || value.version < 1
    || typeof value.date !== 'string' || typeof value.notes !== 'string' || typeof value.manifest !== 'string') throw invalid();
  const raw: unknown = JSON.parse(value.manifest);
  if (!record(raw)) throw invalid();
  const entry = (row: unknown) => {
    if (!record(row) || typeof row.parts !== 'number' || !Number.isInteger(row.parts) || row.parts < 1 || row.parts > 64
      || typeof row.count !== 'number' || !Number.isSafeInteger(row.count) || row.count < 0
      || typeof row.active !== 'number' || !Number.isSafeInteger(row.active) || row.active < 0 || row.active > row.count) throw invalid();
    const hash = (value: unknown) => {
      if (value === undefined) return;
      if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) throw invalid();
      return value;
    };
    return { parts: row.parts, count: row.count, active: row.active, hash: hash(row.hash), resources: hash(row.resources) };
  };
  const lists = 'charIndex' in raw ? dictionaryLists : legacyLists;
  if (Object.keys(raw).length !== lists.length) throw invalid();
  const manifest = Object.fromEntries(lists.map(list => [list, entry(raw[list])])) as DictionaryManifest;
  if (manifest.charIndex) {
    if (manifest.charIndex.count !== characterLists.reduce((n, key) => n + entry(raw[key]).count, 0)) throw invalid();
    if (record(raw.charIndex) && raw.charIndex.cards !== undefined) {
      if (raw.charIndex.cards !== 1) throw invalid();
      manifest.charIndex.cards = 1;
    }
    if (record(raw.charIndex) && raw.charIndex.relational !== undefined) {
      if (!manifest.charIndex.cards || raw.charIndex.relational !== 1) throw invalid();
      manifest.charIndex.relational = 1;
    }
    if (record(raw.charIndex) && raw.charIndex.common !== undefined) {
      const common = entry(raw.charIndex.common);
      if (!common.count || common.count !== common.active) throw invalid();
      manifest.charIndex.common = common;
    }
  }
  return { revision: value.revision, version: value.version, date: value.date, notes: value.notes, manifest };
}

export async function dictionaryAction(name: string, input?: ActionInput) {
  const runtime = konaeRuntime();
  if (!runtime) throw new Error('El editor no está conectado a Konae.');
  for (let attempt = 0; ; attempt++) {
    try { return await runtime.actions.call(`dictionary.${name}`, input); }
    catch (error) {
      if (!(error instanceof Error) || error.message !== 'rate-limited' || attempt >= 5) throw error;
      await new Promise(resolve => setTimeout(resolve, 750 * 2 ** attempt));
    }
  }
}

export async function currentDictionary() {
  const rows = await dictionaryAction('current');
  if (!Array.isArray(rows)) throw invalid();
  return rows.length ? parseDictionaryRelease(rows[0]) : undefined;
}

export async function readDictionaryList(release: DictionaryRelease, list: DictionaryList): Promise<unknown[]> {
  const rows = await dictionaryAction('read', { revision: release.revision, list });
  const result = decodeDictionaryList(release, list, rows);
  const hash = dictionaryCounts(release.manifest, list)?.hash;
  if (hash && hash !== await contentHash(result)) throw invalid();
  return result;
}

export function decodeDictionaryList(release: DictionaryRelease, list: DictionaryList, rows: unknown): unknown[] {
  const expected = dictionaryCounts(release.manifest, list);
  if (!expected || !Array.isArray(rows) || rows.length !== expected.parts) throw invalid();
  const result: unknown[] = [];
  for (const [position, row] of rows.entries()) {
    if (!record(row) || row.position !== position || typeof row.payload !== 'string') throw invalid();
    const chunk: unknown = JSON.parse(row.payload);
    if (!Array.isArray(chunk)) throw invalid();
    result.push(...chunk);
  }
  if (result.length !== expected.count) throw invalid();
  if (list !== 'topics') return result;
  const topics: unknown[] = [];
  for (const row of result) {
    if (!record(row) || !('continuationOf' in row)) {
      topics.push(row);
      continue;
    }
    const previous = topics.at(-1);
    if (!record(previous) || previous.kind !== 'collection' || previous.id !== row.continuationOf ||
        !Array.isArray(previous.wordIds) || !Array.isArray(row.wordIds)) throw invalid();
    previous.wordIds.push(...row.wordIds);
  }
  if (topics.length !== expected.active) throw invalid();
  return topics;
}

export function upgradeDictionaryTopics(topics: readonly unknown[], version: number) {
  // Konae v13 published the eight lessons as separate lists. Later releases use the editor's hierarchy.
  if (version !== 13) return;
  const lists = topics.filter(record).filter(row => row.kind === 'collection');
  const book = lists.find(row => row.id === 'chinopractico');
  if (!book || book.parentId) return;
  const lessons = new Set(['practicouno', 'practicodos', 'practicotres', 'practicocuatro',
    'practicocinco', 'practicoseis', 'practicosiete', 'practicoocho']);
  for (const list of lists) {
    if (typeof list.id !== 'string' || !lessons.has(list.id) || list.parentId || typeof list.title !== 'string') continue;
    // A lesson separated in a saved draft already has its new title.
    const title = list.title.replace(/^Chino práctico (\d+\. )/, 'Lección $1');
    if (title === list.title) continue;
    list.parentId = book.id;
    list.title = title;
  }
}

export async function readDictionarySnapshot(release: DictionaryRelease, read = readDictionaryList) {
  const characters: unknown[] = [];
  if (release.manifest.charIndex) {
    const index = parseCharacterIndex(await read(release, 'charIndex'));
    const levels = await Promise.all(characterLists.map(async (list, i) =>
      parseCharacterLevel(await read(release, list), (i + 1) as HskLevel)));
    characters.push(...orderedCharacters(index, levels));
    if (release.manifest.charIndex.common) {
      characters.push(...parseCommonCharacters(await read(release, 'characters')));
    }
  } else characters.push(...await read(release, 'characters'));
  const topics = await read(release, 'topics');
  const vocabulary: unknown[] = [];
  for (const list of wordLists) vocabulary.push(...await read(release, list));
  upgradeDictionaryTopics(topics, release.version);
  const snapshot = { schemaVersion: 1, characters, topics, vocabulary };
  validateSnapshot(snapshot);
  return snapshot;
}

export async function publishDictionary(snapshot: ContentSnapshot, base: DictionaryRelease, notes: string, resources = base.manifest.charIndex?.resources) {
  validateSnapshot(snapshot);
  if (base.manifest.charIndex?.relational) assignSentenceIds(snapshot);
  const { manifest, parts } = await publicationParts(snapshot, resources);
  if ((manifest.charIndex.common?.count ?? 0) < (base.manifest.charIndex?.common?.count ?? 0)) {
    throw new Error('Faltan caracteres fuera de HSK en el borrador.');
  }
  const revision = crypto.randomUUID();
  await dictionaryAction('prune').catch(() => {});
  if (base.manifest.charIndex?.cards) {
    manifest.charIndex.cards = 1;
    await dictionaryAction('cardprune').catch(() => {});
  }
  for (const part of parts) {
    const card = manifest.charIndex.cards && isCardList(part.list);
    if (card && part.payload === '[]') continue;
    await dictionaryAction(card ? 'cardstage' : 'stage', { base: base.revision, revision, ...part });
  }

  if (base.manifest.charIndex?.relational) {
    manifest.charIndex.relational = 1;
    await dictionaryAction('unlink').catch(() => {});
    await dictionaryAction('freeze', { base: base.revision, revision });
    for (const action of relationActions) await dictionaryAction(action, { base: base.revision, revision });
  }

  let refusal: unknown;
  try {
    await dictionaryAction('publish', { base: base.revision, revision, notes, manifest: JSON.stringify(manifest) });
  } catch (error) {
    refusal = error;
  }
  const rows = await dictionaryAction('release', { revision });
  if (!Array.isArray(rows) || rows.length !== 1) throw refusal ?? invalid();
  const confirmed = parseDictionaryRelease(rows[0]);
  if (confirmed.revision !== revision || confirmed.version !== base.version + 1) throw invalid();
  return confirmed;
}
