import { createSignal, type Accessor } from 'solid-js';
import { DEFAULT_SESSION_SETTINGS, type SessionSettings } from '@jiayou/learning/sessions';
import { storage, type KeyValueStore } from './keyValue';

/** Where the study settings live. Not in `KEYS` because the learning system owns it. */
export const LEARNING_SETTINGS_KEY = 'jiayou-learning-settings-v1';

/**
 * The study budgets the learner can change, for words. Character budgets, Already-known checks and
 * requeue limits keep their defaults.
 */
export interface StudySettings {
  /** New words taught per local day across every mode. */
  newPerDay: number;
  /** Hoy's share of `newPerDay`. */
  todayNewPerDay: number;
  /** New words one session may introduce. */
  newPerSession: number;
  /** Cards a session starts with. */
  workLimit: number;
  /** Practice cards a session starts with, inside `workLimit`. */
  practiceLimit: number;
  checkKnown: boolean;
  /** Hoy starts with fewer new words and grows to `todayNewPerDay`. Choosing a number turns it off. */
  growPace: boolean;
}

/** The settings that hold a number. */
export type StudyNumber = Exclude<keyof StudySettings, 'checkKnown' | 'growPace'>;

export const DEFAULT_STUDY_SETTINGS: StudySettings = {
  newPerDay: DEFAULT_SESSION_SETTINGS.newPerDay['word-meaning'],
  todayNewPerDay: DEFAULT_SESSION_SETTINGS.todayNewPerDay['word-meaning'],
  newPerSession: DEFAULT_SESSION_SETTINGS.newPerSession,
  workLimit: DEFAULT_SESSION_SETTINGS.workLimit,
  practiceLimit: DEFAULT_SESSION_SETTINGS.practiceLimit,
  checkKnown: true,
  growPace: DEFAULT_SESSION_SETTINGS.growPace,
};

/** Accepted range per field. A stored value outside it falls back to the default for that field. */
export const STUDY_SETTING_RANGES: Record<StudyNumber, { min: number; max: number }> = {
  newPerDay: { min: 0, max: 100 },
  todayNewPerDay: { min: 0, max: 100 },
  newPerSession: { min: 1, max: 50 },
  workLimit: { min: 5, max: 200 },
  practiceLimit: { min: 0, max: 200 },
};

/** How long a session is. One choice sets its cards, its new words and its free practice. */
export type SessionSize = 'corta' | 'normal' | 'larga';
export const SESSION_SIZES: Record<SessionSize, Pick<StudySettings, 'workLimit' | 'newPerSession' | 'practiceLimit'>> = {
  corta: { workLimit: 20, newPerSession: 5, practiceLimit: 10 },
  normal: { workLimit: DEFAULT_STUDY_SETTINGS.workLimit, newPerSession: DEFAULT_STUDY_SETTINGS.newPerSession, practiceLimit: DEFAULT_STUDY_SETTINGS.practiceLimit },
  larga: { workLimit: 45, newPerSession: 15, practiceLimit: 30 },
};
/** The size these settings match. Undefined for numbers saved before the sizes existed. */
export const sessionSizeOf = (settings: StudySettings): SessionSize | undefined =>
  (Object.keys(SESSION_SIZES) as SessionSize[]).find((size) => {
    const { workLimit, newPerSession, practiceLimit } = SESSION_SIZES[size];
    return settings.workLimit === workLimit && settings.newPerSession === newPerSession && settings.practiceLimit === practiceLimit;
  });

const FIELDS = Object.keys(STUDY_SETTING_RANGES) as (keyof typeof STUDY_SETTING_RANGES)[];

const inRange = (field: keyof typeof STUDY_SETTING_RANGES, value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= STUDY_SETTING_RANGES[field].min &&
  value <= STUDY_SETTING_RANGES[field].max;

/** Hoy cannot exceed the daily budget, and practice fits inside the session. */
const clampRelations = (settings: StudySettings): StudySettings => ({
  ...settings,
  todayNewPerDay: Math.min(settings.todayNewPerDay, settings.newPerDay),
  practiceLimit: Math.min(settings.practiceLimit, settings.workLimit),
});

/** Reads any value into valid settings, field by field. Anything unreadable gives the defaults. */
export const parseStudySettings = (value: unknown): StudySettings => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return DEFAULT_STUDY_SETTINGS;
  const record = value as Record<string, unknown>;
  if (record.version !== 1) return DEFAULT_STUDY_SETTINGS;
  const settings = { ...DEFAULT_STUDY_SETTINGS, growPace: record.growPace === true };
  if (typeof record.checkKnown === 'boolean') settings.checkKnown = record.checkKnown;
  for (const field of FIELDS) {
    if (inRange(field, record[field])) settings[field] = record[field];
  }
  return clampRelations(settings);
};

/** The full settings the session planner takes. */
export const toSessionSettings = (study: StudySettings): SessionSettings => ({
  ...DEFAULT_SESSION_SETTINGS,
  newPerDay: { ...DEFAULT_SESSION_SETTINGS.newPerDay, 'word-meaning': study.newPerDay },
  todayNewPerDay: { ...DEFAULT_SESSION_SETTINGS.todayNewPerDay, 'word-meaning': study.todayNewPerDay },
  growPace: study.growPace,
  newPerSession: study.newPerSession,
  workLimit: study.workLimit,
  practiceLimit: study.practiceLimit,
});

export interface LearningSettingsStore {
  settings: Accessor<StudySettings>;
  sessionSettings: Accessor<SessionSettings>;
  /**
   * Merges a patch, ignoring fields outside `STUDY_SETTING_RANGES`, then applies the caps. False when
   * storage refused the write; the new values still apply until the app closes.
   */
  update(patch: Partial<StudySettings>): boolean;
  reload(): void;
  reset(): boolean;
}

export const createLearningSettings = (kv: KeyValueStore = storage): LearningSettingsStore => {
  const read = (): StudySettings => {
    try {
      const raw = kv.read(LEARNING_SETTINGS_KEY);
      return raw === null ? DEFAULT_STUDY_SETTINGS : parseStudySettings(JSON.parse(raw));
    } catch {
      // Blocked storage or broken JSON: the defaults are a safe study plan.
      return DEFAULT_STUDY_SETTINGS;
    }
  };
  const [settings, setSettings] = createSignal<StudySettings>(read());
  const save = (next: StudySettings): boolean => {
    setSettings(next);
    try {
      kv.write(LEARNING_SETTINGS_KEY, JSON.stringify({ version: 1, ...next }));
      return true;
    } catch {
      return false;
    }
  };
  return {
    settings,
    sessionSettings: () => toSessionSettings(settings()),
    reload: () => setSettings(read()),
    update: (patch) => {
      const next = { ...settings() };
      if (typeof patch.checkKnown === 'boolean') next.checkKnown = patch.checkKnown;
      for (const field of FIELDS) {
        if (inRange(field, patch[field])) next[field] = patch[field];
      }
      if (inRange('todayNewPerDay', patch.todayNewPerDay)) next.growPace = false;
      if (typeof patch.growPace === 'boolean') next.growPace = patch.growPace;
      return save(clampRelations(next));
    },
    reset: () => {
      setSettings(DEFAULT_STUDY_SETTINGS);
      try {
        kv.remove(LEARNING_SETTINGS_KEY);
        return true;
      } catch {
        return false;
      }
    },
  };
};

/** The app's settings, read from localStorage once at startup. */
export const learningSettings = createLearningSettings();
