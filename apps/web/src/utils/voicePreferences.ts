import { hasFile } from './resourceFiles';
import { createSignal } from 'solid-js';
import { KEYS } from '../persistence/keys';
import { storage } from '../persistence/keyValue';

export type Speaker = 'f' | 'm' | 'c';
const handian = new Set(typeof __HANDIAN__ === 'undefined' ? [] : __HANDIAN__);
export const hasHandian = handian.size > 0;
export const handianClip = (key: string | null) => {
  if (!key || !(hasFile('audio/h/' + key + '.mp3') ?? handian.has(key))) return null;
  return import.meta.env.VITE_KONAE_MEDIA_ROOT ? `${import.meta.env.BASE_URL}audio/h/${key}.mp3` : `/handian/${key}.mp3`;
};

export type VoiceMode = 'mainland' | 'handian' | 'taiwan' | 'tts';

/** Before Chen Wang led, the index pointed into woman, man, Chen Wang. */
export const LEGACY_INDEX_KEY = 'hsk-voice-index';
const LEGACY_ORDER: Speaker[] = ['f', 'm', 'c'];

const isSpeaker = (value: unknown): value is Speaker => value === 'f' || value === 'm' || value === 'c';
export const isMode = (value: unknown): value is VoiceMode => voices.some((voice) => voice.id === value);

const speakerToMode = (speaker: Speaker): VoiceMode => (speaker === 'c' ? 'mainland' : 'taiwan');

export interface VoiceOption {
  id: VoiceMode;
  /** Button behaviour on each tap, shown under the region. */
  name: string;
  /** Where the sound comes from, the picker's main label. */
  region: string;
}

export const voices: VoiceOption[] = [
  { id: 'mainland', name: 'Una persona, con acento del continente', region: 'China' },
  ...(hasHandian ? [{
    id: 'handian' as const, name: 'Grabaciones del diccionario 汉典', region: 'Hàndiǎn',
  }] : []),
  { id: 'taiwan', name: 'Una mujer y un hombre, se turnan', region: 'Taiwán' },
  { id: 'tts', name: 'Sintética, la pone tu móvil u ordenador', region: 'Voz del dispositivo' },
];

/** The choice lives in localStorage. Older builds kept a speaker per tab. */
const readMode = (): VoiceMode => {
  try {
    const stored = storage.read(KEYS.voiceMode);
    if (isMode(stored)) return stored;
  } catch {
    // Fall through.
  }
  try {
    const stored = storage.read(KEYS.legacyVoice) ?? sessionStorage.getItem(KEYS.legacyVoice);
    if (isSpeaker(stored)) return speakerToMode(stored);
    const legacy = sessionStorage.getItem(LEGACY_INDEX_KEY);
    const n = Number(legacy);
    if (legacy !== null && Number.isInteger(n) && n >= 0) {
      return speakerToMode(LEGACY_ORDER[n % LEGACY_ORDER.length]);
    }
  } catch {
    // Private mode can block storage.
  }
  return 'mainland';
};

export const [mode, setModeSignal] = createSignal<VoiceMode>(readMode());

export const recordedVoices = voices.filter(voice => voice.id !== 'tts');

export function savedExtraVoices(): VoiceMode[] {
  try {
    const saved: unknown = JSON.parse(storage.read(KEYS.offlineVoices) ?? 'null');
    if (Array.isArray(saved)) return recordedVoices.filter(voice => saved.includes(voice.id)).map(voice => voice.id);
  } catch {
    return [];
  }
  return [];
}

export function offlineVoices(extras: readonly VoiceMode[] = savedExtraVoices()): VoiceMode[] {
  return recordedVoices.map(voice => voice.id).filter(id => id === mode() || extras.includes(id));
}
