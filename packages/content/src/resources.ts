import { contentHash, sha256 } from './dictionary.ts';
import { dictionaryAction } from './konae.ts';

export interface FileGroup {
  id: string;
  hash: string;
  keys: string[];
}

export interface ResourceIndex {
  groups: FileGroup[];
  data: Record<string, string>;
}

export async function readResource<T>(digest: string): Promise<T> {
  const rows = await dictionaryAction('resource', { digest });
  if (!Array.isArray(rows) || !rows.length || rows.some((row, i) => row.position !== i || typeof row.payload !== 'string')) {
    throw new Error('Faltan datos de la publicación.');
  }
  const value = JSON.parse(rows.map(row => row.payload).join(''));
  if (await contentHash(value) !== digest) throw new Error('El contenido no coincide con la publicación.');
  return value;
}

export async function stageResource(value: unknown) {
  const digest = await contentHash(value);
  const text = JSON.stringify(value);
  if (new TextEncoder().encode(text).length > 1_500_000) throw new Error('El recurso supera el límite de Konae.');
  let position = 0;
  for (let start = 0; start < text.length;) {
    let end = Math.min(start + 14000, text.length);
    if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--;
    await dictionaryAction('resourcestage', { digest, position: position++, payload: text.slice(start, end) });
    start = end;
  }
  await readResource(digest);
  return digest;
}

export async function verifyFile(bytes: Uint8Array<ArrayBuffer>, hash: string) {
  if (await sha256(bytes) !== hash) throw new Error('El archivo no coincide con el publicado.');
}

export async function fileBytes(group: FileGroup, url: string) {
  if (!/^\/(?:p\/[\w-]+\/)?_konae\/files\/[\w-]+$/.test(url)) throw new Error('Dirección de archivo inválida.');
  const result = await fetch(url, { credentials: 'omit', redirect: 'error' });
  if (!result.ok) throw new Error('Archivo no disponible en Konae.');
  const bytes = new Uint8Array(await result.arrayBuffer());
  await verifyFile(bytes, group.hash);
  return bytes;
}

export async function unpackGroup(bytes: Uint8Array<ArrayBuffer>, keys: string[]) {
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'));
  const entries = await new Response(stream).json();
  if (!entries || Object.keys(entries).length !== keys.length || keys.some(k => !Object.prototype.hasOwnProperty.call(entries, k))) {
    throw new Error('Faltan archivos en el paquete.');
  }
  return entries as Record<string, unknown>;
}
