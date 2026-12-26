import { KEYS } from './keys';
import type { KeyValueStore } from './keyValue';
import { LEARNING_DB_NAME } from './learning/schema';

interface Profiles {
  active: string;
  accounts: { userId: string; profile: string }[];
}

export const databaseFor = (profile: string) => profile ? `${LEARNING_DB_NAME}:${profile}` : LEARNING_DB_NAME;

function readProfiles(raw: string | null): Profiles {
  if (raw === null) return { active: '', accounts: [] };
  try {
    const data = JSON.parse(raw);
    if (typeof data?.active === 'string' && Array.isArray(data.accounts) &&
      data.accounts.every((row: Profiles['accounts'][number]) =>
        typeof row?.userId === 'string' && typeof row.profile === 'string')) return data;
  } catch { /* Leave the unreadable registry intact. */ }
  return { active: 'recovery', accounts: [] };
}

const profileKey = (active: string, name: string) => active ? `jiayou:${active}:${name}` : name;

export function profileStorage(device: KeyValueStore, active: string): KeyValueStore {
  const key = (name: string) => profileKey(active, name);
  return {
    read: name => device.read(key(name)),
    write: (name, value) => device.write(key(name), value),
    remove: name => device.remove(key(name)),
    keys: start => device.keys(key(start)).map(name => name.slice(key('').length)),
  };
}

export function openProfile(device: KeyValueStore) {
  let saved: string | null = '';
  try { saved = device.read(KEYS.profiles); } catch { /* Local study can still use IndexedDB. */ }
  const { active, accounts } = readProfiles(saved);
  const owner = accounts.find(row => row.profile === active)?.userId;
  const key = (name: string) => profileKey(active, name);
  const storage = profileStorage(device, active);
  const current = () => device.read(KEYS.profiles) === saved;
  const ensureCurrent = () => {
    if (active === 'recovery' || !current()) throw new Error('No se puede cambiar de perfil.');
  };
  const change = (next: Profiles) => {
    ensureCurrent();
    device.write(KEYS.profiles, JSON.stringify(next));
  };

  return {
    active, owner, storage, key, current,
    async claim(userId: string, mergeInto: (target: string) => Promise<void>) {
      ensureCurrent();
      if (owner || !userId || userId === 'anonymous') throw new Error('No se puede asociar este perfil.');
      const previous = accounts.find(row => row.userId === userId);
      if (previous) {
        await mergeInto(previous.profile);
        change({ active: previous.profile, accounts });
      } else {
        change({ active, accounts: [...accounts, { userId, profile: active }] });
      }
    },
    leave() {
      if (owner) change({ active: crypto.randomUUID(), accounts });
    },
  };
}
