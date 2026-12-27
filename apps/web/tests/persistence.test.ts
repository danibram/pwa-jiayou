import { describe, expect, it, vi } from 'vitest';
import { KEYS } from '../src/persistence/keys';
import { storage } from '../src/persistence/keyValue';

describe('storage keys', () => {
  it('keep the names already saved on devices', () => {
    expect(KEYS).toEqual({
      profiles: 'jiayou-profiles-v1',
      signingIn: 'jiayou-sign-in-v1',
      editorSignIn: 'jiayou-editor-sign-in-v1',
      betaStart: 'jiayou-beta-start-v1',
      betaFinished: 'jiayou-beta-finished-v1',
      studySync: 'jiayou-study-sync-v1',
      personalLists: 'jiayou-personal-lists-v1',
      myWords: 'jiayou-my-words',
      studyLists: 'jiayou-study-lists',
      recentGroups: 'jiayou-recent-groups',
      characterDeck: 'hsk-flashcards-progress',
      installedLevels: 'hsk-installed-levels',
      offlineLists: 'jiayou-offline-lists',
      offlineVoices: 'jiayou-offline-voices',
      deviceId: 'jiayou-device-id',
      hanziScript: 'jiayou-hanzi-script',
      theme: 'jiayou-theme',
      voiceMode: 'hsk-voice-mode',
      rotateVoices: 'jiayou-rotate-voices',
      legacyVoice: 'hsk-voice',
    });
  });
});

describe('key-value adapter', () => {
  it('reads and writes the same localStorage entries', () => {
    storage.write(KEYS.theme, 'dark');
    expect(localStorage.getItem('jiayou-theme')).toBe('dark');
    localStorage.setItem('hsk-voice-mode', 'taiwan');
    expect(storage.read(KEYS.voiceMode)).toBe('taiwan');
    storage.remove(KEYS.theme);
    expect(localStorage.getItem('jiayou-theme')).toBeNull();
    expect(storage.read('missing')).toBeNull();
  });

  it('lists keys by prefix', () => {
    localStorage.setItem('jiayou-home-last-vocabulary', '{}');
    localStorage.setItem('jiayou-home-last-characters', '{}');
    localStorage.setItem('jiayou-theme', 'dark');
    expect(storage.keys('jiayou-home-last-').sort()).toEqual([
      'jiayou-home-last-characters',
      'jiayou-home-last-vocabulary',
    ]);
  });

  it('passes storage failures to the caller', () => {
    const write = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('full'); });
    const read = vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => storage.write(KEYS.theme, 'dark')).toThrow('full');
    expect(() => storage.read(KEYS.theme)).toThrow('blocked');
    write.mockRestore();
    read.mockRestore();
  });
});
