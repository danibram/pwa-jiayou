import { konaeRuntime } from '@jiayou/content';

export const batchSize = 24;

interface PendingFile {
  path: string;
  resolve: (response: Response) => void;
  reject: (error: unknown) => void;
}

let waiting: PendingFile[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

async function flush() {
  clearTimeout(timer);
  timer = undefined;
  const batch = waiting;
  waiting = [];
  try {
    const paths = JSON.stringify([...new Set(batch.map(file => file.path))]);
    const rows = await konaeRuntime()?.actions.call('media.read', { paths });
    if (!Array.isArray(rows)) throw new Error('No se pudo leer el paquete multimedia.');
    const data = new Map<string, string>();
    for (const row of rows) {
      if (typeof row?.path === 'string' && typeof row.payload === 'string') data.set(row.path, row.payload);
    }
    for (const file of batch) {
      const payload = data.get(file.path);
      if (!payload) {
        file.reject(new Error('Falta un recurso en el paquete.'));
        continue;
      }
      try {
        const audio = file.path.startsWith('audio/');
        const body = audio ? Uint8Array.from(atob(payload), c => c.charCodeAt(0)) : payload;
        file.resolve(new Response(body, { headers: { 'Content-Type': audio ? 'audio/mpeg' : 'application/json' } }));
      } catch (error) {
        file.reject(error);
      }
    }
  } catch (error) {
    for (const file of batch) file.reject(error);
  }
}

export function readKonaeMedia(url: string, priority: RequestPriority) {
  const relative = url.replace(/^\/(?:packs\/hsk[2-6]\/)?/, '');
  const path = relative.startsWith('audio/') ? relative : 'strokes/' + decodeURIComponent(url.slice(url.lastIndexOf('/') + 1));
  return new Promise<Response>((resolve, reject) => {
    waiting.push({ path, resolve, reject });
    if (waiting.length >= batchSize || priority !== 'low') void flush();
    else timer ??= setTimeout(flush, 12);
  });
}
