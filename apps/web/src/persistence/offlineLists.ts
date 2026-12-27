import { knownLists, type ListId } from '../data/lists';
import { storage } from './keyValue';
import { KEYS } from './keys';

export function savedOfflineLists(): ListId[] {
  try {
    const saved: unknown = JSON.parse(storage.read(KEYS.offlineLists) ?? 'null');
    const lists = Array.isArray(saved) ? knownLists(saved) : [];
    if (lists.length) return lists;
  } catch {
    // The study plan is also the default when preferences are unavailable.
  }
  return [];
}
