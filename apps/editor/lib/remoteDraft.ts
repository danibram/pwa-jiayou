import { contentHash, dictionaryAction, type ContentDraft, type ContentSnapshot } from '@jiayou/content';

const lists = ['characters', 'vocabulary', 'topics'] as const;

export function compactDraft(draft: ContentDraft, base: ContentSnapshot) {
  const snapshot = Object.fromEntries(lists.map(name => {
    const indices = new Map(base[name].map((row, i) => [JSON.stringify(row), i]));
    const rows = draft.snapshot[name].map(row => indices.get(JSON.stringify(row)) ?? row);
    return [name, rows.every((row, i) => row === i) && rows.length === base[name].length ? null : rows];
  }));
  return JSON.stringify({ ...draft, snapshot });
}

export function expandDraft(text: string, base: ContentSnapshot) {
  const draft = JSON.parse(text);
  for (const name of lists) {
    draft.snapshot[name] = draft.snapshot[name]?.map((row: unknown) => typeof row === 'number' ? base[name][row] : row) ?? base[name];
  }
  draft.snapshot.schemaVersion = 1;
  return JSON.stringify(draft);
}

export function remoteDraft(base: string, original: ContentSnapshot) {
  let previous = '';
  let pending = Promise.resolve();
  const head = async () => {
    const rows = await dictionaryAction('draftread', { base });
    return Array.isArray(rows) ? rows[0] : undefined;
  };
  async function load() {
    const row = await head();
    if (!row) return;
    previous = row.revision;
    if (row.payload === 'null') return;
    const parts = await dictionaryAction('draftparts', { revision: previous });
    if (!Array.isArray(parts)) throw new Error('No se pudo leer el borrador.');
    const text = parts.map(p => p.payload).join('');
    if (await contentHash(text) !== row.payload) throw new Error('Borrador incompleto en Konae.');
    return expandDraft(text, original);
  }
  async function write(draft?: ContentDraft) {
    const revision = crypto.randomUUID();
    let payload = 'null';
    if (draft) {
      const text = compactDraft(draft, original);
      payload = await contentHash(text);
      let position = 0;
      for (let start = 0; start < text.length;) {
        if (position === 64) throw new Error('El borrador supera el tamaño permitido.');
        let end = Math.min(start + 14000, text.length);
        if (/[\uD800-\uDBFF]/.test(text[end-1])) end--;
        await dictionaryAction('draftstage', { revision, position: position++, payload: text.slice(start, end) });
        start = end;
      }
    }
    await dictionaryAction('draftsave', { base, revision, previous: previous || 'none', payload });
    if ((await head())?.revision !== revision) throw new Error('Otro dispositivo cambió el borrador. Exporta tu copia antes de recargar.');
    const old = previous;
    previous = revision;
    if (old) await dictionaryAction('draftclean', { revision: old }).catch(() => {});
  }
  function save(draft?: ContentDraft) {
    const task = pending.then(() => write(draft));
    pending = task.catch(() => {});
    return task;
  }
  return { load, save };
}
