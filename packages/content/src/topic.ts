/** A theme groups words by meaning or use. A collection keeps an ordered selection. */
export type TopicKind = 'theme' | 'subtopic' | 'collection';

/** A character may sit in more than one topic. 吃 is both a verb and food. */
export interface Topic {
  id: string;
  title: string;
  glyph: string;
  kind: TopicKind;
  /** Parent theme when kind is subtopic. A collection may name another collection, such as a lesson its book. */
  parentId?: string;
  /** listed:false keeps a theme or a public list out of Temas. Lists inside a hidden list stay visible. */
  listed?: boolean;
  characters: string[];
  /** A published collection keeps its selection even when a topic changes. */
  wordIds?: string[];
}

/** The topic itself and everything under it, however deep, parents before their children. */
export function topicMembers(topics: readonly Topic[], id: string): Set<string> {
  const members = new Set([id]);
  for (const member of members) {
    for (const topic of topics) if (topic.parentId === member) members.add(topic.id);
  }
  return members;
}
