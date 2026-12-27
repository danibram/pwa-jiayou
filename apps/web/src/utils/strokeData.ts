import { hasBundledStrokes, hasResources } from './resourceFiles';
import type { CharacterJson } from 'hanzi-writer';
import { fetchStroke, parseCharacterJson } from './studyMedia';
import { bundledStrokeCopy, openCacheFor, remoteStrokeUrl, strokeUrl } from './levelPacks';

const cache = new Map<string, Promise<CharacterJson>>();

async function readStroke(char: string) {
  const url = strokeUrl(char);
  if (hasBundledStrokes || hasResources()) return fetchStroke(url, 'high');
  const remote = remoteStrokeUrl(char);
  const store = await openCacheFor(url);
  for (const path of new Set([url, remote])) {
    try {
      const current = path === url ? store : await openCacheFor(path);
      const hit = await current?.match(path) ?? await globalThis.caches?.match?.(path, { ignoreSearch: true })
        ?? await bundledStrokeCopy(path);
      if (hit) return parseCharacterJson(await hit.json());
    } catch {
      // The network can still supply a missing or damaged file.
    }
  }
  const data = await fetchStroke(url, 'high').catch((error) => {
    if (url === remote) throw error;
    return fetchStroke(remote, 'high');
  });
  if (url === remote || !url.startsWith(`${import.meta.env.BASE_URL}strokes/`)) {
    await store?.put(url, Response.json(data)).catch(() => {});
  }
  return data;
}


export const loadStrokeData = (char: string): Promise<CharacterJson> => {
  let pending = cache.get(char);
  if (!pending) {
    pending = readStroke(char);
    pending.catch(() => cache.delete(char));
    cache.set(char, pending);
  }
  return pending;
};

/** Reads a theme token from :root as an rgb() string for libraries that need literal colours. */
export const themeColor = (token: string, alpha = 1): string => {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim();
  // Without the stylesheet (tests, a page still loading) fall back to a neutral grey.
  const [r, g, b] = raw ? raw.split(/\s+/) : ['128', '128', '128'];
  return alpha === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/** Blends one theme token over another, for libraries where alpha would double up on overlaps. */
export const themeMix = (fg: string, bg: string, amount: number): string => {
  const read = (token: string) => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim();
    return raw ? raw.split(/\s+/).map(Number) : [128, 128, 128];
  };
  const [a, b] = [read(fg), read(bg)];
  const mixed = a.map((v, i) => Math.round(v * amount + b[i] * (1 - amount)));
  return `rgb(${mixed.join(', ')})`;
};
