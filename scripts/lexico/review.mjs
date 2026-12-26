import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import { isWordPos, validateDraft } from '@jiayou/content';
import { snapshotRevision } from '../content-publish.mjs';

const text = (value) => typeof value === 'string' && value.trim().length > 0;
const only = (row, keys) => row && Object.keys(row).every((key) => keys.includes(key));

export function evidenceKey(word, { flags, character, entries }) {
  const meanings = entries.map(({ traditional, pinyin, meaning }) => [
    traditional,
    pinyin,
    meaning,
  ]);
  return createHash('sha256')
    .update(JSON.stringify([word, flags, character, meanings]))
    .digest('hex');
}

export function pendingFlags(snapshot, flags, log) {
  const catalog = new Map(snapshot.vocabulary.map((w) => [w.id, w]));
  const decisions = new Map();
  for (const line of log.trimEnd().split(/\r?\n/).slice(1)) {
    const [name, status, reason, first, second, id, key] = line.split('\t');
    if (
      !name ||
      !reason ||
      !first ||
      !second ||
      !id ||
      !key ||
      decisions.has(id) ||
      !['corregida', 'conservada', 'pendiente'].includes(status)
    ) {
      throw Error('Revisa la decisión de ' + name);
    }
    decisions.set(id, { status, reason, key });
  }
  return flags.filter((row) => {
    const decision = decisions.get(row.id);
    row.evidenceKey = evidenceKey(catalog.get(row.id), row);
    if (!decision || decision.key !== row.evidenceKey || decision.status === 'corregida')
      return true;
    row.decision = decision.status;
    row.reason = decision.reason;
    return decision.status === 'pendiente';
  });
}

export function review(base, report, batch, preview = false) {
  const baseRevision = snapshotRevision(base);
  if (batch.baseRevision !== baseRevision)
    throw Error('Ha cambiado el catálogo. Vuelve a contrastar el lote.');
  if (!Array.isArray(batch.changes) || !batch.changes.length) throw Error('Lote vacío.');
  const snapshot = structuredClone(base);
  const words = new Map(snapshot.vocabulary.filter((w) => !w.retired).map((w) => [w.id, w]));
  const chars = new Map(snapshot.characters.map((h) => [h.character, h]));
  const seen = new Set();
  const changes = [];
  const components = [];
  for (const change of batch.changes) {
    const { status, reviewer, source, reason, id, field, before, after } = change;
    if (!['pendiente', 'aprobado', 'rechazado'].includes(status))
      throw Error('Estado desconocido.');
    if (status === 'rechazado' || (!preview && status !== 'aprobado')) continue;
    if (status === 'aprobado' && !text(reviewer)) throw Error('Falta el revisor de ' + id);
    if (!text(reason) || !text(source) || new URL(source).protocol !== 'https:')
      throw Error('Faltan motivo o fuente en ' + id);
    const key = id + '/' + field;
    if (seen.has(key)) throw Error('Cambio repetido en ' + key);
    seen.add(key);
    if (field === 'components') {
      const row = report.breakdowns.find((r) => r.character === id);
      if (
        row?.status !== 'propuesta' ||
        before !== null ||
        !only(after, ['semantic', 'phonetic', 'meaning']) ||
        after.semantic !== row.semantic ||
        after.phonetic !== row.phonetic ||
        !text(after.meaning)
      ) {
        throw Error('Desglose sin respaldo para ' + id);
      }
      components.push({ character: id, ids: row.ids, ...after, source, reviewer, status });
    } else {
      const word = words.get(id);
      const row = word ?? chars.get(id);
      if (!row || !(word ? ['relations', 'senses'] : ['definition', 'gloss']).includes(field))
        throw Error('Campo no editable en ' + key);
      if (!isDeepStrictEqual(row[field] ?? null, before) || isDeepStrictEqual(before, after))
        throw Error('Revisa el valor previo en ' + key);
      if (field === 'senses') {
        if (
          !Array.isArray(after) ||
          !after.length ||
          !after.every((s) => only(s, ['pos', 'text', 'note']) && isWordPos(s.pos) && text(s.text))
        ) {
          throw Error('Acepciones inválidas en ' + key);
        }
      } else if (field === 'relations') {
        if (!Array.isArray(after) || !after.every((r) => only(r, ['kind', 'id'])))
          throw Error('Relaciones inválidas en ' + key);
      } else if (!text(after)) throw Error('Texto vacío en ' + key);
      row[field] = structuredClone(after);
    }
    changes.push(change);
  }
  if (!changes.length)
    throw Error('No hay cambios para este modo. No se ha escrito ningún borrador.');
  const draft = { schemaVersion: 1, baseRevision, snapshot };
  validateDraft(draft, base, baseRevision);
  for (const { id, field, after } of changes) {
    if (field !== 'relations') continue;
    for (const link of after) {
      if (link.kind !== 'classifier') continue;
      const target = words.get(link.id);
      if (
        !target?.senses.some((s) => s.pos === 'clasificador') ||
        !words.get(id).senses.some((s) => s.pos === 'sustantivo')
      ) {
        throw Error('Revisa las acepciones del clasificador en ' + id);
      }
      const updated = report.words.find((w) => w.id === id);
      if (
        !updated?.links.some((l) => l.targetId === target.id) &&
        !base.vocabulary
          .find((w) => w.id === id)
          ?.relations?.some((r) => isDeepStrictEqual(r, link))
      ) {
        throw Error('Clasificador sin respaldo para ' + id);
      }
    }
  }
  return { draft, components, changes };
}
