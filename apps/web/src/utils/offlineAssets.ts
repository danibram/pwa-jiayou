export const assetCache = 'jiayou-app-assets-v1';

export async function saveOfflineAssets(root: string) {
  const response = await fetch(root + 'offline-assets.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('No se pudo leer la lista de archivos.');
  const files: unknown = await response.json();
  if (!Array.isArray(files) || !files.length || !files.every(file =>
    typeof file === 'string' && /^(assets|fonts|base)\/[\w.-]+\.(js|woff2|webp|json|gz)$/.test(file)
  )) throw new Error('Lista de archivos inválida.');
  const cache = await caches.open(assetCache);
  const saved = new Set((await cache.keys()).map(key => key.url));
  const filesToSave = files.map(file => new URL(root + file, location.href).href).filter(url => !saved.has(url));
  let next = 0;
  async function worker() {
    while (next < filesToSave.length) {
      const url = filesToSave[next++];
      const file = await fetch(url, { priority: 'low' });
      if (!file.ok || file.headers.get('content-type')?.includes('text/html')) throw new Error('Falta un archivo de la app.');
      await cache.put(url, file);
    }
  }
  const results = await Promise.allSettled(Array.from({ length: Math.min(4, filesToSave.length) }, worker));
  for (const result of results) if (result.status === 'rejected') throw result.reason;
}
