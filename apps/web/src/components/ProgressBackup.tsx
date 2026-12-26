import { signedIn } from '../account/account';
import { parseUserBackup, serializeBackup } from '@jiayou/learning/backup';
import { DEFAULT_STUDY_SETTINGS, learningSettings, parseStudySettings } from '../persistence/learningSettings';
import { knownLists } from '../data/lists';
import { vocabularyStore } from '../stores/vocabularyStore';
import { applyListChoice } from '../utils/levelPacks';
import type { LearningStore } from '../stores/learningStore';
import { parsePersonalLists, personalLists, type PersonalList } from '../stores/personalLists';
import LearningBackup, { type BackupWriteResult } from './learning/backup/LearningBackup';
import { useLearningStore } from './LearningStoreContext';

/** The backup file: the learning log of words and characters, the levels being studied, the personal lists and the study settings. */
export const exportUserBackup = async (store: LearningStore): Promise<string> => JSON.stringify({
  learning: JSON.parse(serializeBackup(await store.exportBackup())),
  preferences: { levels: vocabularyStore.state.selectedLists, lists: personalLists.lists(), study: { version: 1, ...learningSettings.settings() } },
});

const LISTS_LOST = 'Las listas de la copia no se pueden leer. Las de este dispositivo siguen como estaban.';
const NOT_SAVED = 'No se pudieron guardar las listas o los ajustes de la copia en este dispositivo.';

/** Levels and lists are added or swapped. The settings come over when replacing, or when nobody has touched them here. */
const applyPreferences = (preferences: Record<string, unknown>, replace: boolean): string[] => {
  let lists: PersonalList[] | undefined;
  const warnings: string[] = [];
  if (preferences.lists !== undefined) {
    try { lists = parsePersonalLists(preferences.lists); } catch { warnings.push(LISTS_LOST); }
  }
  try {
    if (lists) personalLists.restore(lists, replace);
    const untouched = JSON.stringify(learningSettings.settings()) === JSON.stringify(DEFAULT_STUDY_SETTINGS);
    if (preferences.study !== undefined && (replace || untouched) && !learningSettings.update(parseStudySettings(preferences.study))) warnings.push(NOT_SAVED);
  } catch {
    warnings.push(NOT_SAVED);
  }
  if (Array.isArray(preferences.levels)) {
    const own = vocabularyStore.state.selectedLists;
    const wanted = knownLists([...new Set([...(replace ? [] : own), ...preferences.levels.filter((id): id is string => typeof id === 'string')])]);
    // The choice counts at once. Its words and media arrive in the background, and a failure shows in Opciones.
    if (wanted.length && wanted.join() !== own.join()) void applyListChoice(wanted).catch(() => {});
  }
  return warnings;
};

/**
 * Applies a backup file through the learning store, which rejects an invalid log whole and changes
 * nothing. Merge adds events, replace swaps the log. An older file's v4 progress is never imported;
 * its warning says so, and a v4 file alone changes nothing.
 */
export const applyUserBackup = async (store: LearningStore, raw: string, replace: boolean): Promise<BackupWriteResult> => {
  const parsed = parseUserBackup(raw);
  if (!parsed.ok) return { ok: false, errors: parsed.error };
  const backup = parsed.value;
  const warnings = backup.warnings.map((warning) => warning.message);
  if (!backup.learning) return { ok: true, added: 0, warnings };
  const added = replace ? (await store.replaceBackup(backup.learning)).events : (await store.mergeBackup(backup.learning)).added;
  return { ok: true, added, warnings: [...warnings, ...(backup.preferences ? applyPreferences(backup.preferences, replace) : [])] };
};

/** The backup section of Opciones. */
export default function ProgressBackup(props: { onImported?: () => void }) {
  const store = useLearningStore();
  const apply = async (raw: string, replace: boolean) => {
    const result = await applyUserBackup(store, raw, replace);
    if (result.ok && result.added > 0) props.onImported?.();
    return result;
  };
  return (
    <LearningBackup
      mergeOnly={signedIn}
      exportBackup={() => exportUserBackup(store)}
      mergeBackup={(raw) => apply(raw, false)}
      replaceBackup={(raw) => apply(raw, true)}
    />
  );
}
