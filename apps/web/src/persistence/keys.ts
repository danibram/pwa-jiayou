/**
 * Every localStorage key the app uses, in one place. The strings are the ones already on
 * learners' devices; renaming one loses what is saved under it.
 */
export const KEYS = {
  profiles: 'jiayou-profiles-v1',
  signingIn: 'jiayou-sign-in-v1',
  editorSignIn: 'jiayou-editor-sign-in-v1',
  betaStart: 'jiayou-beta-start-v1',
  betaFinished: 'jiayou-beta-finished-v1',
  studySync: 'jiayou-study-sync-v1',
  personalLists: 'jiayou-personal-lists-v1',
  myWords: 'jiayou-my-words',
  studyLists: 'jiayou-study-lists',
  /** The last topics, lists and levels practised, for the shortcuts in Temas. */
  recentGroups: 'jiayou-recent-groups',
  /** Selected character levels and the place in Explorar. Not progress, despite the name. */
  characterDeck: 'hsk-flashcards-progress',
  installedLevels: 'hsk-installed-levels',
  offlineLists: 'jiayou-offline-lists',
  offlineVoices: 'jiayou-offline-voices',
  /** This device's random id, made once. Stamps every progress write so two devices can be told apart. */
  deviceId: 'jiayou-device-id',
  hanziScript: 'jiayou-hanzi-script',
  theme: 'jiayou-theme',
  voiceMode: 'hsk-voice-mode',
  rotateVoices: 'jiayou-rotate-voices',
  /** Older builds stored a single speaker id here. Read once, then removed. */
  legacyVoice: 'hsk-voice',
} as const;
