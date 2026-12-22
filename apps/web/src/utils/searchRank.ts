import { loosePinyin } from '@jiayou/chinese';

/** Something a search can find: a character or a word. */
export interface Searchable {
  hanzi: string[];
  pinyin: string;
  gloss: string | undefined;
}

export const foldSpanish = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const hasHan = (text: string) => /\p{Script=Han}/u.test(text);

/** Senses without notes in brackets: "agua; (líquido)" → ["agua"]. */
const senses = (gloss: string) =>
  gloss
    .replace(/\([^)]*\)/g, ' ')
    .split(/[;,/]/)
    .map((sense) => sense.trim())
    .filter(Boolean);

/**
 * A rough Spanish stem: drops infinitive and participle endings so "perdonar" meets "perdón"
 * and "comer" meets "comida" no. Only stems of 4+ letters count, so "ir" or "ser" stay whole.
 */
const STEM_ENDINGS = ['arse', 'erse', 'irse', 'ando', 'iendo', 'ado', 'ido', 'ar', 'er', 'ir'];
export const stemSpanish = (word: string): string => {
  for (const ending of STEM_ENDINGS) {
    if (word.endsWith(ending) && word.length - ending.length >= 4) return word.slice(0, -ending.length);
  }
  return word;
};

/** Only syllable starts can match. "bei j" and "beij" find Běijīng, "agua" skips bǎ guān. */
export const searchKey = (item: Searchable) => {
  const folded = foldSpanish(item.gloss ?? '').trim();
  const words = folded.split(/[^a-zñ0-9]+/);
  const readings = item.pinyin.split(/[,;/]/).map((reading) => {
    const syllables = reading.trim().split(/\s+/).map(loosePinyin).filter(Boolean);
    return syllables.map((_, start) => syllables.slice(start).join(''));
  });
  return { hanzi: item.hanzi, folded, words, stems: words.map(stemSpanish), list: senses(folded), readings };
};

type Key = ReturnType<typeof searchKey>;

const scorer = (q: string, prefix: boolean) => {
  if (hasHan(q)) return ({ hanzi }: Searchable | Key) => {
    if (hanzi[0] === q) return 100;
    if (hanzi.includes(q)) return 99;
    return hanzi.some((form) => form.includes(q)) ? 80 - Math.min(20, hanzi[0].length) : 0;
  };
  const needle = foldSpanish(q);
  const stem = stemSpanish(needle);
  const phrase = /[^a-zñ0-9]/.test(needle);
  const pinyin = loosePinyin(q);
  const glossScore = ({ folded, list, words, stems }: Key) => {
    if (!folded || needle.length < 2) return 0;
    if (folded === needle || list[0] === needle) return 100;
    if (list.includes(needle)) return 90;
    if (words.includes(needle)) return 70;
    if (phrase && folded.includes(needle)) return 65;
    if (stem.length >= 4 && stems.includes(stem)) return 55;
    if (prefix && words.some((word) => word.startsWith(needle))) return 45;
    return 0;
  };
  return (item: Searchable | Key) => {
    const key = 'readings' in item ? item : searchKey(item);
    let best = glossScore(key);
    if (!pinyin || best >= 80) return best;
    for (const reading of key.readings) {
      if (reading[0] === pinyin) return 80;
      if (reading[0]?.startsWith(pinyin)) best = Math.max(best, 60);
      else if (reading.some((part) => part.startsWith(pinyin))) best = Math.max(best, 40);
    }
    return best;
  };
};

export const searchScore = (item: Searchable, query: string, prefix = false) =>
  query.trim() ? scorer(query.trim(), prefix)(item) : 1;

/** Match quality first, then selected levels, then the original frequency order. */
export const rankBy = <T>(
  items: readonly T[],
  query: string,
  toSearchable: (item: T) => Searchable | Key,
  inScope?: (item: T) => boolean,
): T[] => {
  const q = query.trim();
  if (!q) return [...items];
  const rank = (prefix: boolean) => {
    const score = scorer(q, prefix);
    const matches: { item: T; score: number; inPlan: number }[] = [];
    for (const item of items) {
      const match = score(toSearchable(item));
      if (match) matches.push({ item, score: match, inPlan: inScope?.(item) ? 1 : 0 });
    }
    return matches.sort((a, b) => b.score - a.score || b.inPlan - a.inPlan).map((row) => row.item);
  };
  const whole = rank(false);
  // A long half-typed word ("mantequ") still finds something; a short one never sprawls.
  if (whole.length > 0 || foldSpanish(q).length < 5 || hasHan(q)) return whole;
  return rank(true);
};
