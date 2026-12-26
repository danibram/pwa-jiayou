import { readKonaeMedia } from './konaeMedia';
import type { CharacterJson } from 'hanzi-writer';
import { isFiniteNumber, isNonEmpty, isRecord, isString } from './parse';

const mediaRoot = import.meta.env.VITE_KONAE_MEDIA_ROOT;

export const isKonaeAudio = (path: string) =>
  !!mediaRoot && /^\/(?:packs\/hsk[2-6]\/)?audio\/[fmch]\/[^/]+\.mp3$/.test(path);

export function fetchStudyMedia(path: string, priority: RequestPriority = 'auto') {
  if (mediaRoot && (import.meta.env.VITE_PRIVATE_BETA === '1' || isKonaeAudio(path))) {
    return readKonaeMedia(path, priority);
  }
  const url = mediaRoot && /^\/packs\/hsk[2-6]\/strokes\//.test(path)
    ? new URL(path.slice(1), mediaRoot).href : path;
  return fetch(url, { priority });
}

const isPoint = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length >= 2 && value.every(isFiniteNumber);

const isMedian = (value: unknown): value is number[][] =>
  Array.isArray(value) && isNonEmpty(value) && value.every(isPoint);

export const parseCharacterJson = (value: unknown): CharacterJson => {
  if (!isRecord(value) || !Array.isArray(value.strokes) || !isNonEmpty(value.strokes) || !value.strokes.every(isString)) {
    throw new Error('Los trazos no tienen un formato válido.');
  }
  if (!Array.isArray(value.medians) || value.medians.length !== value.strokes.length || !value.medians.every(isMedian)) {
    throw new Error('Los trazos no tienen un formato válido.');
  }
  const data: CharacterJson = { strokes: value.strokes, medians: value.medians };
  if (value.radStrokes !== undefined) {
    if (!Array.isArray(value.radStrokes) || !value.radStrokes.every(isFiniteNumber)) {
      throw new Error('Los trazos no tienen un formato válido.');
    }
    data.radStrokes = value.radStrokes;
  }
  return data;
};

const pending = new Map<string, Promise<CharacterJson>>();

export function fetchStroke(url: string, priority: RequestPriority) {
  const request = pending.get(url);
  if (request) return request;
  const download = fetchStudyMedia(url, priority).then(async (response) => {
    if (!response.ok) throw new Error('No se pudieron cargar los trazos.');
    return parseCharacterJson(await response.json());
  }).finally(() => pending.delete(url));
  pending.set(url, download);
  return download;
}
