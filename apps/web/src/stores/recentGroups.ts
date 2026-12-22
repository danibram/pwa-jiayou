import { KEYS } from '../persistence/keys';
import { storage } from '../persistence/keyValue';

const LIMIT = 5;

/** Practice keys (`comida~23`) of the last groups practised, newest first. A shortcut, so a storage failure only hides it. */
export function readRecentGroups(): string[] {
  try {
    const saved: unknown = JSON.parse(storage.read(KEYS.recentGroups) ?? '[]');
    return Array.isArray(saved) ? saved.filter((key): key is string => typeof key === 'string').slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

export function rememberGroup(key: string) {
  const id = key.split('~')[0];
  const others = readRecentGroups().filter((saved) => saved.split('~')[0] !== id);
  try { storage.write(KEYS.recentGroups, JSON.stringify([key, ...others].slice(0, LIMIT))); } catch { /* The shortcut stays as it was. */ }
}
