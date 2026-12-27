import assert from 'node:assert/strict';

const seals = new Map(Object.entries({
  錄: '3F98D', 貫: '3E3A8', 聞: '3F2F3', 胃: '3DBDA', 朵: '3E063',
  兜: '3E8AB', 窗: '3ED96', 絲: '3F739', 監: '3E7AD',
}));

export function reviewScreening(screening, rows, catalog) {
  const pending = new Set(catalog.keys());
  const selected = new Map(rows.map(([batch, char]) => [char, batch]));
  const original = new Set();
  for (const row of screening) {
    const [char, category, batch] = row;
    assert(row.length === 3 && pending.delete(char), char);
    assert(['previo', 'directo', 'derivado', 'compuesto', 'dudoso', 'excluir'].includes(category), char);
    assert.equal(batch, selected.get(char) ?? '-', char);
    if (category === 'previo') original.add(char);
    assert.equal(category === 'previo', batch !== '-' && Number(batch) < 12, char);
    if (category === 'directo') assert(selected.has(char), char);
    if (category === 'excluir') assert(!selected.has(char), char);
  }
  assert.equal(pending.size, 0);
  return original;
}

export function reviewHistory(rows, catalog, notes, files) {
  const history = {};
  const unused = new Set(files);
  for (const [i, row] of rows.entries()) {
    const [batch, char, reference, type, text, source, extra, stages, evidence, glyphs, traditional, descriptions, provenance] = row;
    assert.equal(row.length, 13, char);
    assert.equal(batch, String(Math.floor(i / 10)).padStart(2, '0'), char);
    assert(catalog.has(char) && !history[char], char);
    assert(/^(origen|forma)$/.test(type) && text.includes(char) && [...text].length <= 175, char);
    assert.equal(source, 'https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=' + reference, char);
    assert(extra === '-' || new URL(extra).protocol === 'https:', char);
    assert(evidence.length > 10, char);
    const images = glyphs === '-' ? [] : glyphs.split(',');
    const labels = descriptions === '-' ? [] : descriptions.split('|');
    const providers = provenance === '-' ? [] : provenance.split(',');
    assert.equal(labels.length, images.length, char);
    assert.equal(providers.length, images.length, char);
    const credits = {};
    const steps = stages.split(',');
    let previous = -1;
    for (const [j, file] of images.entries()) {
      const shared = reference === '主' && file === '示-oracle';
      if (shared) {
        assert(text.includes('示') && extra === 'https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=示', file);
      } else {
        assert(unused.delete(file + '.svg'), file);
      }
      const [glyph, script] = file.split('-');
      assert(labels[j]?.trim(), file);
      if (script === 'variant') {
        assert(images.length === 1 && labels[j].includes(glyph), file);
        assert.equal(providers[j], 'glyphwiki', file);
        credits[file] = 'https://glyphwiki.org/wiki/u' + glyph.codePointAt(0).toString(16);
      } else {
        const order = ['oracle', 'bronze', 'seal', 'bigseal'].indexOf(script);
        const catalogName = reference === '兩' && char === '两' && file === '两-bronze';
        assert((glyph === reference || shared || catalogName) && steps.includes(script) && order > previous, file);
        if (script === 'bigseal') assert(file === '串-bigseal' && text.includes('患') && images.length === 1, file);
        previous = order;
        if (providers[j].split('/')[0] === 'kaiyuan') {
          const code = seals.get(glyph);
          assert(code && script === 'seal', file);
          assert.equal(providers[j], glyph === '錄' ? 'kaiyuan' : 'kaiyuan/' + code, file);
          credits[file] = 'https://github.com/frankslin/kaiyuan-small-seal-font/blob/97433695858330ec9fdb7de9c4604da2f635eba6/glyphs/u' + code + '.svg';
        } else if (providers[j].startsWith('commons/')) {
          const name = providers[j].slice('commons/'.length);
          const prefix = { oracle: 'j', bronze: 'b', seal: 's' }[script];
          assert(new RegExp('^ACC-' + prefix + '[0-9]+$').test(name), file);
          credits[file] = 'https://commons.wikimedia.org/wiki/File:' + name + '.svg';
        } else {
          assert(['commons', 'hanzi-life'].includes(providers[j]), file);
        }
      }
    }
    const simplified = traditional !== '-';
    assert(!simplified || (traditional !== char && text.includes(traditional)), char);
    const count = images.length + (simplified ? 2 : 1);
    assert(count >= 2 && count <= 3, char);
    notes[char] = { type, text };
    history[char] = {
      reference, images, descriptions: labels,
      ...(Object.keys(credits).length > 0 && { credits }),
      ...(simplified && { traditional }),
      ...(extra !== '-' && { extra }),
    };
  }
  assert.equal(rows.length % 10, 0);
  assert(history['示'].images.includes('示-oracle'));
  assert.deepEqual([...unused], []);
  return history;
}
