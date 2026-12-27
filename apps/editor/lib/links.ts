import { wordExamples, type ContentSnapshot, type SnapshotWord, type VocabularyExample } from '@jiayou/content';

export interface SentenceUse {
  section: 'characters' | 'words';
  id: string;
  title: string;
  sentence: VocabularyExample;
  ownerIndex: number;
  position: number;
}

export function* sentenceUses(snapshot: ContentSnapshot): Generator<SentenceUse> {
  for (const [ownerIndex, word] of snapshot.vocabulary.entries()) {
    for (const [position, sentence] of wordExamples(word).entries()) {
      yield { section: 'words', id: word.id, title: word.simplified, sentence, ownerIndex, position };
    }
  }
  for (const [ownerIndex, row] of snapshot.characters.entries()) {
    if (row.sentence) yield { section: 'characters', id: row.character, title: row.character, sentence: row.sentence, ownerIndex, position: 0 };
  }
}

export function sentenceAt(snapshot: ContentSnapshot, use: SentenceUse) {
  if (use.section === 'characters') {
    const row = snapshot.characters[use.ownerIndex];
    return row?.character === use.id ? row.sentence : undefined;
  }
  const word = snapshot.vocabulary[use.ownerIndex];
  return word?.id === use.id ? wordExamples(word)[use.position] : undefined;
}

export function linkedSentences(snapshot: ContentSnapshot) {
  const links = new Map<string, SentenceUse[]>();
  for (const use of sentenceUses(snapshot)) {
    const id = use.sentence.sentenceId;
    if (!id) continue;
    const owners = links.get(id) ?? [];
    owners.push(use);
    links.set(id, owners);
  }
  return links;
}

export function describeSentences(snapshot: ContentSnapshot) {
  let index: ReturnType<typeof linkedSentences> | undefined;
  return (sentence: VocabularyExample) => {
    const text = [sentence.chinese, sentence.pinyin, sentence.spanish].filter(Boolean).join(' · ');
    if (!sentence.sentenceId) return text;
    index ??= linkedSentences(snapshot);
    const uses = index.get(sentence.sentenceId) ?? [];
    if (uses.length < 2) return text;
    const names = uses.map(use => `${use.section === 'words' ? 'palabra' : 'carácter'} ${use.title}`);
    return `${text} · Compartida entre ${names.join(', ')}`;
  };
}

export type SentenceField = 'chinese' | 'spanish' | 'pinyin';

export function starters(words: SnapshotWord[]) {
  return words.filter(word => word.starterRank !== undefined).sort((a, b) => a.starterRank! - b.starterRank!);
}

export function placeStarter(words: SnapshotWord[], item: SnapshotWord, rank?: number) {
  if (rank === item.starterRank) return;
  const order = starters(words).filter(word => word.id !== item.id);
  if (rank === undefined) delete item.starterRank;
  else order.splice(rank - 1, 0, item);
  order.forEach((word, i) => { word.starterRank = i + 1; });
}
