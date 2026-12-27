// Content shapes that the app reads and the editor writes. One definition, so a field added for the
// editor cannot silently go missing in the app, or the other way round.

export type HskLevel = 1 | 2 | 3 | 4 | 5 | 6;

export const isHskLevel = (value: unknown): value is HskLevel =>
  value === 1 || value === 2 || value === 3 || value === 4 || value === 5 || value === 6;

export interface ExampleWord {
  word: string;
  pinyin: string;
  es: string;
}

export interface CharacterEvolution {
  reference: string;
  images: string[];
  descriptions: string[];
  credits?: Record<string, string>;
  traditional?: string;
  extra?: string;
}

export interface CharacterOrigin {
  type: 'origen' | 'forma';
  text: string;
  evolution?: CharacterEvolution;
}

export interface CharacterParts {
  semantic: string;
  hint: string;
  phonetic: string;
  reading: string;
  strokes: string;
}

export interface CharacterShape {
  chars: string;
  hints: string[];
  roles: string;
  strokes: string;
}

export interface CharacterSentence {
  sentenceId?: string;
  chinese: string;
  pinyin: string;
  spanish: string;
}

export interface HSKCharacter {
  character: string;
  traditional: string;
  pinyin: string;
  definition: string;
  radical: string;
  stroke_count: number;
  hsk_level: HskLevel;
  general_standard: number;
  frequency_rank: number;
  /** Short learner gloss in the sense HSK uses; falls back to the first definition clause. */
  gloss?: string;
  example?: ExampleWord;
  origin?: CharacterOrigin;
  parts?: CharacterParts;
  shape?: CharacterShape;
  sentence?: CharacterSentence;
}

export type DictionaryCharacter = Omit<HSKCharacter, 'hsk_level'> & { hsk_level?: HskLevel };
