import type { CharacterEvolution, CharacterOrigin } from '@jiayou/content';
import { reviewedOrigin } from '../../data/reviewedOrigins';

export type Origin = CharacterEvolution & { char: string };

export function originFor(char: string, note: CharacterOrigin | undefined = reviewedOrigin(char)): Origin | undefined {
  return note?.evolution && { ...note.evolution, char };
}
