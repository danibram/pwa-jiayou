import { validateSnapshot } from '@jiayou/content';

const present = row => Object.fromEntries(Object.entries(row).filter(([, value]) => value != null));

function readWords(rows) {
  const words = new Map();
  for (const w of rows(`SELECT w.*, r.pinyin, l.position AS starter_rank
    FROM words w
    LEFT JOIN readings r ON r.revision = w.revision AND r.word_id = w.id
    LEFT JOIN learning_order l ON l.revision = w.revision AND l.word_id = w.id
    WHERE w.revision = ? ORDER BY w.level NULLS LAST, w.position`)) {
    const word = present({
      id: w.id, simplified: w.simplified, traditional: w.traditional, pinyin: w.pinyin,
      senses: [], level: w.level, characters: [], topicIds: [], sourceId: w.source_id,
      starterRank: w.starter_rank,
    });
    if (w.retired) word.retired = true;
    if (w.example_mode === 'none') word.example = null;
    if (w.example_mode === 'array') word.examples = [];
    words.set(w.id, word);
  }
  for (const row of rows('SELECT * FROM meanings WHERE revision = ? ORDER BY word_id, position')) {
    words.get(row.word_id).senses.push(present({ pos: row.pos, text: row.text, note: row.note }));
  }
  for (const row of rows('SELECT * FROM word_characters WHERE revision = ? ORDER BY word_id, position')) {
    words.get(row.word_id).characters.push(row.character);
  }
  for (const row of rows('SELECT * FROM word_topics WHERE revision = ? ORDER BY word_id, position')) {
    words.get(row.word_id).topicIds.push(row.topic_id);
  }
  for (const row of rows('SELECT * FROM word_relations WHERE revision = ? ORDER BY word_id, position')) {
    (words.get(row.word_id).relations ??= []).push({ kind: row.kind, id: row.target_id });
  }
  return words;
}

function readCharacters(rows) {
  const cards = new Map();
  for (const c of rows(`SELECT c.*, r.pinyin FROM characters c
    LEFT JOIN readings r ON r.revision = c.revision AND r.character = c.character
    WHERE c.revision = ? ORDER BY c.position`)) {
    cards.set(c.character, present({
      character: c.character, traditional: c.traditional, pinyin: c.pinyin,
      definition: c.definition, radical: c.radical, stroke_count: c.stroke_count,
      hsk_level: c.hsk_level, general_standard: c.general_standard, frequency_rank: c.frequency_rank, gloss: c.gloss,
    }));
  }
  for (const row of rows('SELECT * FROM character_examples WHERE revision = ?')) {
    cards.get(row.character).example = { word: row.word, pinyin: row.pinyin, es: row.es };
  }
  for (const row of rows('SELECT * FROM origins WHERE revision = ?')) {
    const origin = { type: row.type, text: row.text };
    if (row.reference != null) {
      origin.evolution = present({
        reference: row.reference, images: [], descriptions: [], traditional: row.traditional, extra: row.extra,
      });
    }
    cards.get(row.character).origin = origin;
  }
  for (const row of rows('SELECT * FROM origin_images WHERE revision = ? ORDER BY character, position')) {
    const evolution = cards.get(row.character).origin.evolution;
    evolution.images.push(row.image);
    evolution.descriptions.push(row.description);
  }
  for (const row of rows('SELECT * FROM origin_credits WHERE revision = ? ORDER BY character, image')) {
    const evolution = cards.get(row.character).origin.evolution;
    (evolution.credits ??= {})[row.image] = row.url;
  }
  for (const row of rows('SELECT * FROM components WHERE revision = ? ORDER BY character, position')) {
    const card = cards.get(row.character);
    if (row.role === 'semantic') {
      card.parts = { semantic: row.glyph, hint: row.hint };
    } else if (row.role === 'phonetic') {
      card.parts.phonetic = row.glyph;
      card.parts.reading = row.reading;
      card.parts.strokes = '';
    } else {
      const shape = card.shape ??= { chars: '', hints: [], roles: '', strokes: '' };
      shape.chars += row.glyph;
      shape.hints.push(row.hint);
      shape.roles += row.role;
    }
  }
  for (const row of rows('SELECT * FROM component_strokes WHERE revision = ? ORDER BY character, position')) {
    const card = cards.get(row.character);
    if (card.parts) card.parts.strokes += 'sp'[row.component];
    else card.shape.strokes += row.component;
  }
  return cards;
}

function attachSentences(rows, words, cards) {
  const sentences = new Map();
  for (const row of rows('SELECT * FROM sentences WHERE revision = ?')) {
    sentences.set(row.id, present({ sentenceId: row.id, chinese: row.chinese, pinyin: row.pinyin, spanish: row.spanish }));
  }
  for (const row of rows('SELECT * FROM sentence_words WHERE revision = ? ORDER BY word_id, position')) {
    const word = words.get(row.word_id);
    const example = { ...sentences.get(row.sentence_id) };
    if (word.examples) word.examples.push(example);
    else word.example = example;
  }
  for (const row of rows('SELECT * FROM sentence_context WHERE revision = ? ORDER BY word_id, example_position, position')) {
    const word = words.get(row.word_id);
    const example = word.examples ? word.examples[row.example_position] : word.example;
    (example.context ??= []).push(row.piece);
  }
  for (const row of rows('SELECT * FROM sentence_characters WHERE revision = ?')) {
    cards.get(row.character).sentence = { ...sentences.get(row.sentence_id) };
  }
}

function readTopics(rows) {
  const topics = new Map();
  for (const row of rows('SELECT * FROM topics WHERE revision = ? ORDER BY position')) {
    const topic = present({
      id: row.id, title: row.title, glyph: row.glyph, kind: row.kind, parentId: row.parent_id,
      listed: row.listed == null ? undefined : Boolean(row.listed), characters: [],
    });
    if (topic.kind === 'collection') topic.wordIds = [];
    topics.set(row.id, topic);
  }
  for (const row of rows('SELECT * FROM topic_characters WHERE revision = ? ORDER BY topic_id, position')) {
    topics.get(row.topic_id).characters.push(row.character);
  }
  for (const row of rows('SELECT * FROM list_words WHERE revision = ? ORDER BY list_id, position')) {
    topics.get(row.list_id).wordIds.push(row.word_id);
  }
  return [...topics.values()];
}

export function readRelations(db, revision) {
  const rows = sql => db.prepare(sql).iterate(revision);
  const words = readWords(rows);
  const cards = readCharacters(rows);
  attachSentences(rows, words, cards);
  const ordered = db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='word_order'").get();
  const vocabulary = ordered
    ? db.prepare('SELECT id FROM word_order ORDER BY position').all().map(row => words.get(row.id))
    : [...words.values()];
  if (vocabulary.length !== words.size) throw Error('El orden de palabras está incompleto.');
  const snapshot = { schemaVersion: 1, vocabulary, characters: [...cards.values()], topics: readTopics(rows) };
  validateSnapshot(snapshot);
  return snapshot;
}
