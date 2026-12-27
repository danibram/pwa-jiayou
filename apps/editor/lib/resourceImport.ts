import { contentHash, fileBytes, konaeRuntime, readResource, stageResource, unpackGroup, verifyFile, type ContentSnapshot, type FileGroup, type ResourceIndex } from '@jiayou/content';

export interface Archive {
  packs: Array<Omit<FileGroup, 'id'> & { bytes: string }>;
  data: Record<string, unknown>;
}

export async function uploadResources(archive: Archive, base: ContentSnapshot, previous: string | undefined, progress: (n: number, total: number) => void) {
  const api = konaeRuntime()?.files;
  if (!api) throw new Error('Activa Files en Konae para subir los archivos.');
  const prior = previous ? await readResource<ResourceIndex>(previous) : undefined;
  const existing = new Map(prior?.groups.map(group => [group.hash, group]));
  const keys = new Set(archive.packs.flatMap(pack => pack.keys));
  const requireFile = (name: string) => {
    if (!keys.has(name)) throw new Error('Falta el archivo ' + name);
  };
  for (const group of prior?.groups ?? []) group.keys.forEach(requireFile);
  for (const row of base.characters) {
    if (row.hsk_level) requireFile('strokes/' + row.character + '.json');
    for (const id of row.origin?.evolution?.images ?? []) requireFile('forms/' + id + '.svg');
  }
  const references = ['vocabulary/examples', 'vocabulary/starter'];
  for (const name of references) {
    if (!archive.data[name] || typeof archive.data[name] !== 'object') throw new Error('Falta ' + name);
  }
  const obsolete = ['commonCharacters', 'characterParts', 'characterShapes', 'characterSentences'];
  if (Object.keys(archive.data).some(name => !references.includes(name) && !obsolete.includes(name))) throw new Error('Datos de referencia desconocidos.');
  const starter = archive.data['vocabulary/starter'] as { words?: unknown };
  if (!Array.isArray(starter.words)) {
    throw new Error('Datos de referencia inválidos.');
  }
  for (const voice of ['c', 'f', 'm', 'h']) {
    if (![...keys].some(key => key.startsWith('audio/' + voice + '/'))) throw new Error('Falta la voz ' + voice);
  }
  if (keys.size !== archive.packs.reduce((n, pack) => n + pack.keys.length, 0)) throw new Error('Archivos repetidos.');
  const index: ResourceIndex = { groups: [], data: {} };
  for (const pack of archive.packs) {
    const { hash, keys } = pack;
    const bytes = Uint8Array.from(atob(pack.bytes), c => c.charCodeAt(0));
    await verifyFile(bytes, hash);
    const entries = await unpackGroup(bytes, keys);
    for (const name of keys) {
      const row = entries[name];
      if (name.startsWith('strokes/') && row && typeof row === 'object' && 'strokes' in row && 'medians' in row
        && Array.isArray(row.strokes) && row.strokes.length && Array.isArray(row.medians) && row.medians.length === row.strokes.length) continue;
      if (name.startsWith('audio/') && typeof row === 'string' && atob(row).length) continue;
      if (name.startsWith('forms/') && typeof row === 'string' && row.includes('<svg')) continue;
      throw new Error('Archivo inválido ' + name);
    }
    const resume = 'jiayou-upload-' + hash;
    let id = existing.get(hash)?.id ?? localStorage.getItem(resume);
    if (!id) {
      const file = new File([bytes], hash + '.gz', { type: 'application/gzip' });
      const upload = async () => {
        for (let attempt = 0; ; attempt++) {
          try { return await api.upload(file, { visibility: 'public' }); }
          catch (error) {
            if (!(error instanceof Error) || error.message !== 'rate-limited' || attempt >= 5) throw error;
            await new Promise(resolve => setTimeout(resolve, 750 * 2 ** attempt));
          }
        }
      };
      const stored = await upload();
      if (stored.visibility !== 'public') throw new Error('Konae no permite acceso público al archivo.');
      id = stored.id;
      localStorage.setItem(resume, id);
    }
    const group = { hash, keys, id };
    await fileBytes(group, await api.url(id)).catch(error => { localStorage.removeItem(resume); throw error; });
    index.groups.push(group);
    progress(index.groups.length, archive.packs.length);
  }
  for (const name of references) {
    const value = archive.data[name];
    const hash = await contentHash(value);
    index.data[name] = prior?.data[name] === hash ? hash : await stageResource(value);
  }
  return stageResource(index);
}
