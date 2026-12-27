import type { CharacterEvolution, CharacterOrigin } from '@jiayou/content';
import { originNote } from '../../data/characterDetails';

export type Origin = CharacterEvolution & { char: string };

export function originFor(char: string, note: CharacterOrigin | undefined = originNote(char)): Origin | undefined {
  return note?.evolution && { ...note.evolution, char };
}
