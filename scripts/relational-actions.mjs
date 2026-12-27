import { readFileSync, writeFileSync } from 'node:fs';
import { tables, relationSchema } from './relational-sql.mjs';
import { mediaQuery, mediaSchema } from './relational-media.mjs';

const root = new URL('../konae/app/', import.meta.url);
const file = name => new URL(name, root);
const frozen = 'EXISTS (SELECT 1 FROM catalog_builds WHERE revision = ?3)';
const staging = `EXISTS (SELECT 1 FROM dictionary_editors WHERE user_id = ?1)
  AND ?2 = (SELECT revision FROM dictionary_releases ORDER BY version DESC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM dictionary_releases WHERE revision = ?3)`;
const publishMarker = "\n  AND (json_type(?5, '$.charIndex.relational')";
const freezeMarker = '\n  AND NOT ' + frozen;

export function catalogFiles() {
  const prior = readFileSync(file('schema.sql'), 'utf8').split('CREATE TABLE IF NOT EXISTS catalog_builds')[0].trimEnd();
  const schema = [prior, relationSchema, mediaSchema.trim(), ''].join('\n\n').trimEnd() + '\n';
  const config = JSON.parse(readFileSync(file('actions.json'), 'utf8'));
  const actions = config.actions;
  const publish = actions['dictionary.publish'];
  const write = statement => ({ kind: 'mutation', access: 'authenticated', statement, bindings: publish.bindings.slice(0,3) });
  const enable = "json_extract(?5, '$.charIndex.relational')=1 AND json_extract(?5, '$.charIndex.cards')=1";
  for (const name of ['dictionary.stage','dictionary.cardstage']) {
    const action = actions[name];
    const sql = action.statement.replace(freezeMarker,'');
    action.statement = sql.replace('\nON CONFLICT', freezeMarker+'\nON CONFLICT');
  }
  actions['dictionary.freeze'] = write(`INSERT OR IGNORE INTO catalog_builds (revision) SELECT ?3 WHERE ${staging}`);
  const checks = [];
  for (const { name, columns, select } of tables) {
    actions['dictionary.link'+name.replaceAll('_','')] = write(
      `INSERT INTO ${name} (revision,${columns}) SELECT ?3,* FROM (${select})
WHERE ${staging} AND ${frozen} ON CONFLICT DO NOTHING`);
    checks.push(`(SELECT count(*) FROM ${name} WHERE revision=?3)=(SELECT count(*) FROM (${select}))`);
  }
  publish.statement = publish.statement.split(publishMarker)[0]+publishMarker+
    ` IS NULL AND json_type(manifest, '$.charIndex.relational') IS NULL AND NOT ${frozen}
    OR ${enable} AND ${frozen}
    AND ${checks.join('\n    AND ')})`;
  actions['dictionary.unlink'] = {
    ...actions['dictionary.prune'],
    statement: actions['dictionary.prune'].statement.replaceAll('dictionary_parts','catalog_builds'),
  };
  actions['dictionary.media'] = {kind:'query',access:'anonymous',statement:mediaQuery,
    bindings:[actions['dictionary.read'].bindings[0],{source:'input',key:'id',type:'string',maxLength:200}]};
  const calls = tables.map(({name}) => 'link'+name.replaceAll('_',''));
  const links = 'export const relationActions = '+JSON.stringify(calls,null,2)+' as const;\n';
  return [[file('schema.sql'),schema],[file('actions.json'),JSON.stringify(config,null,2)+'\n'],
    [new URL('../packages/content/src/relationActions.ts',import.meta.url),links]];
}

if (import.meta.main) for (const [path, content] of catalogFiles()) writeFileSync(path,content);
