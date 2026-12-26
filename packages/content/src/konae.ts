import { dictionaryLists, dictionaryParts, type DictionaryList, type DictionaryManifest, type DictionaryRelease } from './dictionary.ts';
import { validateSnapshot, type ContentSnapshot } from './snapshot.ts';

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
  const entry = (list: DictionaryList) => {
    const row = raw[list];
    if (!record(row) || typeof row.parts !== 'number' || !Number.isInteger(row.parts) || row.parts < 1 || row.parts > 64
      || typeof row.count !== 'number' || !Number.isSafeInteger(row.count) || row.count < 0
      || typeof row.active !== 'number' || !Number.isSafeInteger(row.active) || row.active < 0 || row.active > row.count) throw invalid();
    return { parts: row.parts, count: row.count, active: row.active };
  };
  const manifest: DictionaryManifest = {
    characters: entry('characters'), topics: entry('topics'), extra: entry('extra'),
    hsk1: entry('hsk1'), hsk2: entry('hsk2'), hsk3: entry('hsk3'),
    hsk4: entry('hsk4'), hsk5: entry('hsk5'), hsk6: entry('hsk6'),
  };
  return { revision: value.revision, version: value.version, date: value.date, notes: value.notes, manifest };
}

export async function dictionaryAction(name: string, input?: ActionInput) {
  const runtime = konaeRuntime();
  if (!runtime) throw new Error('El editor no está conectado a Konae.');
  return runtime.actions.call(`dictionary.${name}`, input);
}

export async function currentDictionary() {
  const rows = await dictionaryAction('current');
  if (!Array.isArray(rows)) throw invalid();
  return rows.length ? parseDictionaryRelease(rows[0]) : undefined;
}

export async function readDictionaryList(release: DictionaryRelease, list: DictionaryList): Promise<unknown[]> {
  const rows = await dictionaryAction('read', { revision: release.revision, list });
  const expected = release.manifest[list];
  if (!Array.isArray(rows) || rows.length !== expected.parts) throw invalid();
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

export async function readDictionarySnapshot(release: DictionaryRelease) {
  const characters = await readDictionaryList(release, 'characters');
  const topics = await readDictionaryList(release, 'topics');
  const vocabulary: unknown[] = [];
  for (const list of dictionaryLists.slice(2)) vocabulary.push(...await readDictionaryList(release, list));
  upgradeDictionaryTopics(topics, release.version);
  const snapshot = { schemaVersion: 1, characters, topics, vocabulary };
  validateSnapshot(snapshot);
  return snapshot;
}

export async function publishDictionary(snapshot: ContentSnapshot, base: DictionaryRelease, notes: string) {
  const { manifest, parts } = dictionaryParts(snapshot);
  const revision = crypto.randomUUID();
  await dictionaryAction('prune').catch(() => {});
  for (const part of parts) await dictionaryAction('stage', { base: base.revision, revision, ...part });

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
