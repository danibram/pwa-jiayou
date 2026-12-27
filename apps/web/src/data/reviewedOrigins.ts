import type { CharacterEvolution, CharacterOrigin, HSKCharacter } from '@jiayou/content';
import history from './characterHistory.json' with { type: 'json' };
import notes from './characterOrigins.json' with { type: 'json' };

const forms = new Map<string, CharacterEvolution>(Object.entries(history));
const reviewed = new Map<string, CharacterOrigin>(Object.entries(notes).map(([char, note]) => {
  const evolution = forms.get(char);
  return [char, { type: note.type as CharacterOrigin['type'], text: note.text, ...(evolution && { evolution }) }];
}));

export const reviewedOrigin = (char: string) => reviewed.get(char);

export function withReviewedOrigins(characters: HSKCharacter[]) {
  return characters.map(row => {
    const origin = reviewedOrigin(row.character);
    return origin && !row.origin ? { ...row, origin } : row;
  });
}
