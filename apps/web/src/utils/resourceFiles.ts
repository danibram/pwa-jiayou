import { decodeStrokes } from './strokeBinary';
import { contentHash, fileBytes, konaeRuntime, readResource, unpackGroup, verifyFile, type FileGroup, type ResourceIndex } from '@jiayou/content';

const cacheName = 'jiayou-resources-v1';
const path = (hash: string) => '/__resources/' + hash;
const open = () => globalThis.caches?.open(cacheName).catch(() => undefined);
const keyOf = (url: string) => decodeURIComponent(url.replace(/^\/(?:packs\/hsk[2-6]\/)?/, '').replace('strokes/extra/', 'strokes/'));
type Resources = {
  files: Map<string, FileGroup>;
  data: Record<string, unknown>;
  drawings: Record<string, string>;
};
const bundled = new Map<string, FileGroup>();
for (const [hash, chars] of Object.entries(__STROKE_PACKS__)) {
  const keys = [...chars].map(char => 'strokes/' + char + '.json');
  const group = { hash, keys, id: 'bundled' };
  for (const key of keys) bundled.set(key, group);
}
export const hasBundledStrokes = bundled.size > 0;
let active: Resources | undefined;
export const hasResources = () => !!active;
export const hasFile = (key: string) => active?.files.has(keyOf(key))
  ?? (hasBundledStrokes && keyOf(key).startsWith('strokes/') ? bundled.has(keyOf(key)) : undefined);
export const hasStrokeData = (char: string) => hasFile('strokes/' + char + '.json') ?? !__MISSING_STROKES__.includes(char);
export const drawingFor = (id: string) => active?.drawings['forms/' + id + '.svg'];
export const referenceData = <T>(name: string, seed: T): T => active ? active.data[name] as T : seed;
export function activateResources(next: Resources) { active = next; }

export async function resource<T>(hash: string, localOnly: boolean, persist: boolean) {
  const cache = await open();
  const cached = await cache?.match(path(hash)).then(r => r?.json()).catch(() => undefined);
  if (cached && await contentHash(cached) === hash) return cached as T;
  if (localOnly) throw new Error('Falta una referencia sin conexión.');
  const value = await readResource<T>(hash);
  try {
    if (!cache) throw new Error('Sin caché.');
    await cache.put(path(hash), Response.json(value));
  } catch (error) { if (persist) throw error; }
  return value;
}

async function unpack(group: FileGroup, bytes: Uint8Array<ArrayBuffer>): Promise<Record<string, unknown>> {
  if (group.id !== 'bundled') return unpackGroup(bytes, group.keys);
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'));
  const glyphs = decodeStrokes(new Uint8Array(await new Response(stream).arrayBuffer()), group.keys.length);
  return Object.fromEntries(group.keys.map((key, i) => [key, glyphs[i]]));
}

async function download(group: FileGroup) {
  if (group.id === 'bundled') {
    const response = await fetch('/strokes/' + group.hash + '.gz', { redirect: 'error' });
    if (!response.ok) throw new Error('No se pudieron leer los trazos.');
    const bytes = new Uint8Array(await response.arrayBuffer());
    await verifyFile(bytes, group.hash);
    return bytes;
  }
  const api = konaeRuntime()?.files;
  if (!api) throw new Error('No se pudo leer el archivo de Konae.');
  return fileBytes(group, await api.url(group.id));
}

async function loadGroup(group: FileGroup, persist: boolean, localOnly = false) {
  const cache = await open();
  const key = path(group.hash);
  const hit = await cache?.match(key);
  if (hit) {
    try {
      const bytes = new Uint8Array(await hit.arrayBuffer());
      await verifyFile(bytes, group.hash);
      return await unpack(group, bytes);
    } catch (error) { if (localOnly) throw error; }
  }
  if (localOnly) throw new Error('Falta un archivo sin conexión.');
  const bytes = await download(group);
  const entries = await unpack(group, bytes);
  try {
    if (!cache) throw new Error('Sin caché.');
    const headers = new Headers();
    if (group.id === 'bundled') {
      const chars = group.keys.map(name => name.slice('strokes/'.length, -'.json'.length)).join('');
      headers.set('x-jiayou-strokes', encodeURIComponent(chars));
    }
    await cache.put(key, new Response(bytes, { headers }));
  } catch (error) { if (persist) throw error; }
  return entries;
}

async function saveGroups(files: Resources['files'], keys: string[], progress?: (done: number,total: number) => void) {
  const groups = new Set<FileGroup>();
  for (const key of keys) {
    const group = files.get(keyOf(key));
    if (!group) throw new Error('Falta un archivo de la publicación: ' + key);
    groups.add(group);
  }
  const pending = [...groups];
  let done = 0;
  progress?.(0, groups.size);
  async function worker() {
    for (let group; (group = pending.pop());) {
      await loadGroup(group, true);
      progress?.(++done, groups.size);
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, groups.size) }, worker));
}

export async function saveMedia(keys: string[], progress?: (done: number,total: number) => void) {
  await saveGroups(active?.files ?? bundled, keys, progress);
}

export async function refreshBundledStrokes(chars: Iterable<string>) {
  if (!hasBundledStrokes || active) return;
  const cache = await open();
  if (!cache) return;
  const paths = new Set((await cache.keys()).map(request => new URL(request.url).pathname));
  const current = new Set([...bundled.values()].map(group => path(group.hash)));
  const wanted = new Set(chars);
  const old = [];
  for (const key of paths) {
    if (current.has(key)) continue;
    const saved = (await cache.match(key))?.headers.get('x-jiayou-strokes');
    if (!saved) continue;
    for (const char of decodeURIComponent(saved)) wanted.add(char);
    old.push(key);
  }
  const missing = [...wanted].map(char => 'strokes/' + char + '.json').filter(key => {
    const group = bundled.get(key);
    return group && !paths.has(path(group.hash));
  });
  await saveGroups(bundled, missing);
  for (const key of old) await cache.delete(key);
}

export async function prepareResources(index: ResourceIndex, required: string[], localOnly = false, persist = true) {
  const files = new Map<string, FileGroup>();
  const drawings: Resources['drawings'] = {};
  const data: Resources['data'] = {};
  for (const group of index.groups) {
    if (!/^[a-f0-9]{64}$/.test(group.hash) || !group.keys.length) throw new Error('Paquete inválido.');
    for (const key of group.keys) {
      if (files.has(key)) throw new Error('Archivo duplicado.');
      files.set(key, group);
    }
  }
  await Promise.all(Object.entries(index.data).map(async ([name, hash]) => {
    if (name === 'vocabulary/examples' || name === 'vocabulary/starter') data[name] = await resource(hash, localOnly, persist);
  }));
  for (const group of index.groups.filter(g => g.keys[0].startsWith('forms/'))) {
    Object.assign(drawings, await loadGroup(group, persist, localOnly));
  }
  if (active && !localOnly) {
    const cache = await open();
    const saved = new Set((await cache?.keys() ?? []).map(r => new URL(r.url).pathname));
    for (const [key, group] of active.files) {
      if (saved.has(path(group.hash)) && group.hash !== files.get(key)?.hash) required.push(key);
    }
  }
  if (!localOnly) await saveGroups(files, required);
  return { files, data, drawings };
}

const pending = new Map<string, ReturnType<typeof loadGroup>>();
export async function readMedia(url: string) {
  const key = keyOf(url);
  const group = (active?.files ?? bundled).get(key);
  if (!group) throw new Error('Archivo no disponible.');
  let request = pending.get(group.hash);
  if (!request) {
    request = loadGroup(group, false).finally(() => pending.delete(group.hash));
    pending.set(group.hash, request);
  }
  const payload = (await request)[key];
  if (key.startsWith('strokes/')) return Response.json(payload);
  if (typeof payload !== 'string') throw new Error('Audio no disponible.');
  return new Response(Uint8Array.from(atob(payload), c => c.charCodeAt(0)), { headers: { 'Content-Type': 'audio/mpeg' } });
}

export async function forgetMedia(keys: string[], keep: string[]) {
  const cache = await open();
  if (!cache) return;
  const retained = new Set(keep.map(cachedFilePath));
  const paths = new Set(keys.map(cachedFilePath));
  for (const key of paths) {
    if (key.startsWith('/__resources/') && !retained.has(key)) await cache.delete(key);
  }
}

export function cachedFilePath(url: string) {
  const group = (active?.files ?? bundled).get(keyOf(url));
  return group ? path(group.hash) : url;
}
