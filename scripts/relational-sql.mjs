// The local installer and the authenticated publication actions run these same statements.
const chars = "SELECT character, payload c FROM dictionary_cards WHERE revision=?3";
const wordRows = `SELECT p.list, p.position batch, j.key ordinal, j.value w, j.value->>'id' id
 FROM dictionary_parts p, json_each(p.payload) j
 WHERE p.revision=?3 AND (p.list GLOB 'hsk[1-6]' OR p.list='extra')`;
const topicRows = `SELECT p.position batch, j.key ordinal, j.value t, coalesce(j.value->>'id',j.value->>'continuationOf') id
 FROM dictionary_parts p, json_each(p.payload) j WHERE p.revision=?3 AND p.list='topics'`;
const examples = `SELECT wr.id, e.key n, e.value ex FROM (${wordRows}) wr,
 json_each(CASE WHEN json_type(w,'$.examples')='array' THEN w->'examples'
 WHEN json_type(w,'$.example')='object' THEN json_array(json(w->'example')) ELSE '[]' END) e`;
const sentenceRows = `SELECT ex FROM (${examples}) UNION ALL SELECT c->'sentence' FROM (${chars}) WHERE json_type(c,'$.sentence')='object'`;
const charRef = 'FOREIGN KEY(revision,character) REFERENCES characters(revision,character)';
const wordRef = 'FOREIGN KEY(revision,word_id) REFERENCES words(revision,id)';
const topicRef = 'FOREIGN KEY(revision,topic_id) REFERENCES topics(revision,id)';
const sentenceRef = 'FOREIGN KEY(revision,sentence_id) REFERENCES sentences(revision,id)';
const charKey = 'character TEXT NOT NULL';
const wordKey = 'word_id TEXT NOT NULL';
const position = 'position INTEGER NOT NULL CHECK(position>=0)';

export const tables = [];
function table(name, fields, key, select, constraints = []) {
  const columns = fields.map(field => field.split(' ')[0]).join(',');
  const primary = key ? ['PRIMARY KEY(revision,' + key + ')'] : [];
  const schema = 'CREATE TABLE IF NOT EXISTS ' + name + ' (\n  ' + [
    'revision TEXT NOT NULL', ...fields,...primary,...constraints,
    'FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE',
  ].join(',\n  ') + '\n);';
  tables.push({ name, columns, schema, select });
}

table('characters', [charKey,'traditional TEXT NOT NULL','radical TEXT NOT NULL','stroke_count INTEGER','hsk_level INTEGER',
  'general_standard INTEGER','frequency_rank INTEGER','definition TEXT NOT NULL','gloss TEXT',position], 'character',
  `SELECT c.character, c.payload->>'traditional', c.payload->>'radical', c.payload->>'stroke_count', c.payload->>'hsk_level',
    c.payload->>'general_standard',c.payload->>'frequency_rank',c.payload->>'definition',c.payload->>'gloss',
    row_number() OVER (ORDER BY c.common,c.batch,c.n)-1
   FROM (
     SELECT a.character, a.payload, 0 common, p.position batch, j.key n
     FROM dictionary_parts p CROSS JOIN json_each(p.payload) j CROSS JOIN dictionary_cards a
     WHERE p.revision=?3 AND p.list='charIndex' AND a.revision=?3 AND a.character=j.value->>0 AND a.list!='characters'
     UNION ALL SELECT character,payload,1,position,ordinal FROM dictionary_cards WHERE revision=?3 AND list='characters'
   ) c`, ['UNIQUE(revision,position)']);
table('words',['id TEXT NOT NULL','simplified TEXT NOT NULL','traditional TEXT NOT NULL','level INTEGER','source_id TEXT NOT NULL',
  'retired INTEGER NOT NULL',position,'example_mode TEXT'], 'id',
  `SELECT id,w->>'simplified',w->>'traditional',w->>'level',w->>'sourceId',coalesce(w->>'retired',0),
    row_number() OVER (PARTITION BY list ORDER BY batch,ordinal)-1,
    CASE WHEN json_type(w,'$.examples')='array' THEN 'array' WHEN json_type(w,'$.example')='object' THEN 'single'
      WHEN json_type(w,'$.example')='null' THEN 'none' END FROM (${wordRows})`);
table('topics',['id TEXT NOT NULL','title TEXT NOT NULL','glyph TEXT NOT NULL','kind TEXT NOT NULL','parent_id TEXT','listed INTEGER',position],'id',
  `SELECT id,t->>'title',t->>'glyph',t->>'kind',t->>'parentId',t->>'listed',row_number() OVER (ORDER BY batch,ordinal)-1
   FROM (${topicRows}) WHERE t->>'id' IS NOT NULL`, ['FOREIGN KEY(revision,parent_id) REFERENCES topics(revision,id)']);
table('sentences',['id TEXT NOT NULL','chinese TEXT NOT NULL','pinyin TEXT','spanish TEXT NOT NULL'],'id',
  `SELECT DISTINCT ex->>'sentenceId', ex->>'chinese', ex->>'pinyin', ex->>'spanish' FROM (${sentenceRows})`);
table('readings',['character TEXT','word_id TEXT','pinyin TEXT NOT NULL'],null,
  `SELECT character,NULL,c->>'pinyin' FROM (${chars}) UNION ALL SELECT NULL,id,w->>'pinyin' FROM (${wordRows})`,
  [charRef,wordRef,'CHECK((character IS NULL) != (word_id IS NULL))','UNIQUE(revision,character)','UNIQUE(revision,word_id)']);
table('word_characters',[wordKey,position,charKey],'word_id,position',
  `SELECT r.id,j.key,j.value FROM (${wordRows}) r,json_each(w,'$.characters') j`, [wordRef,charRef]);
table('meanings',[wordKey,position,'pos TEXT','text TEXT NOT NULL','note TEXT'],'word_id,position',
  `SELECT r.id,j.key,j.value->>'pos',j.value->>'text',j.value->>'note' FROM (${wordRows}) r,json_each(w,'$.senses') j`,[wordRef]);
table('word_relations',[wordKey,position,'kind TEXT NOT NULL','target_id TEXT NOT NULL'],'word_id,position',
  `SELECT r.id,j.key,j.value->>'kind',j.value->>'id' FROM (${wordRows}) r,json_each(w,'$.relations') j`,
  [wordRef,'FOREIGN KEY(revision,target_id) REFERENCES words(revision,id)']);
table('word_topics',[wordKey,position,'topic_id TEXT NOT NULL'],'word_id,position',
  `SELECT r.id,j.key,j.value FROM (${wordRows}) r,json_each(w,'$.topicIds') j`,[wordRef,topicRef]);
table('topic_characters',['topic_id TEXT NOT NULL',position,charKey],'topic_id,position',
  `SELECT r.id,j.key,j.value FROM (${topicRows}) r,json_each(t,'$.characters') j`,[topicRef,charRef]);
table('list_words',['list_id TEXT NOT NULL',position,wordKey],'list_id,position',
  `SELECT r.id,row_number() OVER (PARTITION BY r.id ORDER BY batch,ordinal,j.key)-1,j.value
    FROM (${topicRows}) r,json_each(t,'$.wordIds') j`,[wordRef,'FOREIGN KEY(revision,list_id) REFERENCES topics(revision,id)']);
table('learning_order',[wordKey,'position INTEGER NOT NULL CHECK(position>0)'],'word_id',
  `SELECT id,w->>'starterRank' FROM (${wordRows}) WHERE w->>'starterRank' IS NOT NULL`,[wordRef,'UNIQUE(revision,position)']);
table('sentence_words',['sentence_id TEXT NOT NULL',wordKey,position],'word_id,position',
  `SELECT ex->>'sentenceId',id,n FROM (${examples})`,[wordRef,sentenceRef]);
table('sentence_context',[wordKey,'example_position INTEGER NOT NULL',position,'piece TEXT NOT NULL'],'word_id,example_position,position',
  `SELECT r.id,n,j.key,j.value FROM (${examples}) r,json_each(ex,'$.context') j`,
  ['FOREIGN KEY(revision,word_id,example_position) REFERENCES sentence_words(revision,word_id,position)']);
table('sentence_characters',['sentence_id TEXT NOT NULL',charKey],'character',
  `SELECT c->>'$.sentence.sentenceId',character FROM (${chars}) WHERE json_type(c,'$.sentence')='object'`, [charRef,sentenceRef]);
table('character_examples',[charKey,'word TEXT NOT NULL','pinyin TEXT NOT NULL','es TEXT NOT NULL','word_id TEXT'],'character',
  `SELECT character,c->>'$.example.word',c->>'$.example.pinyin',c->>'$.example.es',match.id FROM (${chars})
    LEFT JOIN (SELECT simplified,pinyin,min(w.id) id FROM words w JOIN readings r ON w.revision=r.revision AND w.id=r.word_id
      WHERE w.revision=?3 AND w.retired=0 GROUP BY simplified,pinyin HAVING count(*)=1) match
    ON match.simplified=c->>'$.example.word' AND match.pinyin=c->>'$.example.pinyin'
    WHERE json_type(c,'$.example')='object'`,[charRef,wordRef]);
table('origins',[charKey,'type TEXT NOT NULL','text TEXT NOT NULL','reference TEXT','traditional TEXT','extra TEXT'],'character',
  `SELECT character,c->>'$.origin.type',c->>'$.origin.text',c->>'$.origin.evolution.reference',
    c->>'$.origin.evolution.traditional',c->>'$.origin.evolution.extra' FROM (${chars}) WHERE c->>'origin' IS NOT NULL`,[charRef]);
table('origin_images',[charKey,position,'image TEXT NOT NULL','description TEXT'],'character,position',
  `SELECT character,j.key,j.value,json_extract(c,'$.origin.evolution.descriptions['||j.key||']')
   FROM (${chars}),json_each(c,'$.origin.evolution.images') j`, ['FOREIGN KEY(revision,character) REFERENCES origins(revision,character)']);
table('origin_credits',[charKey,'image TEXT NOT NULL','url TEXT NOT NULL'],'character,image',
  `SELECT character,j.key,j.value FROM (${chars}),json_each(c,'$.origin.evolution.credits') j`,
  ['FOREIGN KEY(revision,character) REFERENCES origins(revision,character)']);
table('components',[charKey,position,'glyph TEXT NOT NULL','role TEXT NOT NULL','hint TEXT','reading TEXT','card TEXT'],'character,position',
  `SELECT pieces.*,a.character FROM (
    SELECT character,0,c->>'$.parts.semantic' glyph,'semantic',c->>'$.parts.hint',NULL FROM (${chars}) WHERE c->>'parts' IS NOT NULL
    UNION ALL SELECT character,1,c->>'$.parts.phonetic','phonetic',NULL,c->>'$.parts.reading' FROM (${chars}) WHERE c->>'parts' IS NOT NULL
    UNION ALL SELECT character,j.key,substr(c->>'$.shape.chars',j.key+1,1),substr(c->>'$.shape.roles',j.key+1,1),j.value,NULL
    FROM (${chars}),json_each(c,'$.shape.hints') j
   ) pieces LEFT JOIN characters a ON a.revision=?3 AND a.character=pieces.glyph`,
  [charRef,'FOREIGN KEY(revision,card) REFERENCES characters(revision,character)']);
table('component_strokes',[charKey,position,'component INTEGER NOT NULL'],'character,position',
  `WITH RECURSIVE strokes(character,seq,n) AS (
    SELECT character,coalesce(c->>'$.parts.strokes',c->>'$.shape.strokes'),0 FROM (${chars}) WHERE c->>'parts' IS NOT NULL OR c->>'shape' IS NOT NULL
    UNION ALL SELECT character,seq,n+1 FROM strokes WHERE n+1<length(seq)
   ) SELECT character,n,CASE substr(seq,n+1,1) WHEN 's' THEN 0 WHEN 'p' THEN 1 ELSE cast(substr(seq,n+1,1) AS integer) END FROM strokes`,
  ['FOREIGN KEY(revision,character,component) REFERENCES components(revision,character,position)']);

export const relationSchema = [
  'CREATE TABLE IF NOT EXISTS catalog_builds (revision TEXT PRIMARY KEY NOT NULL, staged_at INTEGER NOT NULL DEFAULT (unixepoch()));',
  ...tables.map(t => t.schema),
  'CREATE INDEX IF NOT EXISTS words_by_character ON word_characters(revision,character,word_id);',
  'CREATE INDEX IF NOT EXISTS words_by_sentence ON sentence_words(revision,sentence_id);',
  'CREATE INDEX IF NOT EXISTS characters_by_sentence ON sentence_characters(revision,sentence_id);',
  'CREATE INDEX IF NOT EXISTS characters_by_component ON components(revision,card);',
  'CREATE INDEX IF NOT EXISTS words_by_topic ON word_topics(revision,topic_id);',
  'CREATE INDEX IF NOT EXISTS lists_by_word ON list_words(revision,word_id);',
].join('\n\n');

export function fillRelations(db, revision) {
  db.prepare('INSERT INTO catalog_builds (revision) VALUES (?)').run(revision);
  for (const { name, columns, select } of tables) {
    const rows = select.replaceAll('?3', ':revision');
    db.prepare(`INSERT INTO ${name} (revision,${columns}) SELECT :revision,* FROM (${rows})`).run({revision});
  }
}
