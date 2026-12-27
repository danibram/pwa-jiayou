import { konaeRuntime } from '@jiayou/content';

export const batchSize = 24;
export const downloadBatchSize = 144;

interface PendingFile {
  path: string;
  resolve: (response: Response) => void;
  reject: (error: unknown) => void;
}

const waiting: PendingFile[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let nextDownload = 0;

function schedule() {
  if (!waiting.length || timer !== undefined) return;
  const delay = Math.max(waiting.length >= batchSize ? 0 : 12, nextDownload - Date.now());
  if (delay === 0) void flush();
  else timer = setTimeout(flush, delay);
}

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
let nextPage = 0;
let blockedUntil = 0;

// Two readers share six initial requests, then leave capacity for playback and dictionary reads.
async function waitForPage() {
  const now = Date.now();
  nextPage = Math.max(nextPage + 380, now - 5 * 380);
  const slot = nextPage;
  while (Math.max(slot, blockedUntil) > Date.now()) {
    await pause(Math.max(slot, blockedUntil) - Date.now());
  }
}

async function requestMedia(paths: string, action = 'media.read') {
  for (let attempt = 0; ; attempt++) {
    if (action === 'media.download') await waitForPage();
    try {
      return await konaeRuntime()?.actions.call(action, { paths });
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'rate-limited' || attempt >= 4) throw error;
      const delay = 500 * 2 ** attempt;
      nextDownload = Math.max(nextDownload, Date.now() + delay);
      blockedUntil = Math.max(blockedUntil, Date.now() + delay);
      await pause(delay);
    }
  }
}

function audioBytes(payload: string) {
  const bytes = Uint8Array as typeof Uint8Array & { fromBase64?: (value: string) => Uint8Array<ArrayBuffer> };
  if (bytes.fromBase64) return bytes.fromBase64(payload);
  const binary = atob(payload);
  const result = new Uint8Array(binary.length);
  for (let i = 0; i < result.length; i++) result[i] = binary.charCodeAt(i);
  return result;
}

const relativePath = (url: string) => url.replace(/^\/(?:packs\/hsk[2-6]\/)?/, '');

export async function readAudioBatch(urls: readonly string[]) {
  const pending = new Set(urls.map(relativePath));
  const data = new Map<string, string>();
  while (pending.size) {
    const paths = JSON.stringify([...pending]);
    if (pending.size > downloadBatchSize || paths.length > 4096) throw new Error('Demasiados audios.');
    const rows = await requestMedia(paths, 'media.download');
    if (!Array.isArray(rows)) throw new Error('No se pudo leer el paquete multimedia.');
    const before = pending.size;
    for (const row of rows) {
      if (typeof row?.payload === 'string' && pending.delete(row.path)) data.set(row.path, row.payload);
    }
    // A long recording can push the remaining clips past Konae's response limit.
    if (pending.size === before) break;
  }
  return (url: string) => {
    const payload = data.get(relativePath(url));
    if (!payload) throw new Error('Falta un audio en el paquete.');
    return new Response(audioBytes(payload), { headers: { 'Content-Type': 'audio/mpeg' } });
  };
}

async function flush() {
  clearTimeout(timer);
  timer = undefined;
  const batch = waiting.splice(0, batchSize);
  // Konae allows 30 anonymous actions per 10 seconds. Leave room for study actions.
  nextDownload = Math.max(nextDownload, Date.now() + 400);
  schedule();
  try {
    const paths = JSON.stringify([...new Set(batch.map(file => file.path))]);
    const rows = await requestMedia(paths);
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
        const body = audio ? audioBytes(payload) : payload;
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
  const relative = relativePath(url);
  const path = relative.startsWith('audio/') ? relative : 'strokes/' + decodeURIComponent(url.slice(url.lastIndexOf('/') + 1));
  return new Promise<Response>((resolve, reject) => {
    const file = { path, resolve, reject };
    if (priority === 'low') {
      waiting.push(file);
      schedule();
    } else {
      if (waiting.length >= batchSize) waiting.unshift(file);
      else waiting.push(file);
      void flush();
    }
  });
}
