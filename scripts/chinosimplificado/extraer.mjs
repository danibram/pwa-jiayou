import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export function initials(level, doc = document) {
  const links = [...doc.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
  const prefix = 'hskvocabulario.php?hsk=' + level + '&pinyin=';
  const letters = links
    .filter((link) => link.startsWith(prefix))
    .map((link) => link.slice(prefix.length));
  if (!letters.length || letters.some((letter) => !/^[a-z]$/.test(letter))) {
    throw Error('No reconozco el índice HSK ' + level + '. Comprueba la sesión de Ardia.');
  }
  return [...new Set(letters)];
}

export async function readPage(source, level, doc = document) {
  const res = await fetch(source, {
    redirect: 'error',
    mode: 'same-origin',
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw Error('HTTP ' + res.status);
  const template = doc.createElement('template');
  template.innerHTML = await res.text();
  const content = template.content;
  const text = (node) => node?.textContent.normalize('NFC').replace(/\s+/g, ' ').trim() ?? '';
  const rows = [...content.querySelectorAll('.pinyinresultados')];
  const heading = text(content.querySelector('h3')).match(/^Vocabulario HSK\s*:\s*(\d+)$/i);
  if (
    Number(heading?.[1]) !== level ||
    !rows.length ||
    rows.length !== content.querySelectorAll('span.hanzi_').length ||
    rows.length !== content.querySelectorAll('.espanolresultados').length
  ) {
    throw Error('No reconozco la lista de palabras de HSK ' + level);
  }
  return rows.map((node) => {
    const row = node.closest('p');
    const simplified = text(row?.querySelector('span.hanzi_'));
    if (!simplified || !row.querySelector('.espanolresultados'))
      throw Error('Fila sin identificar');
    const characters = [...row.querySelectorAll('a.hanzi_')].map((link) => {
      const match = link.title.match(/^\s*(\S+)\s*\(\s*([^)]+)\)\s*:\s*(.+)$/u);
      const character = text(link);
      if (!match || match[1] !== character) return { character };
      return { character, pinyin: match[2].trim(), gloss: match[3].trim() };
    });
    return {
      simplified,
      pinyin: text(node),
      spanish: text(row.querySelector('.espanolresultados')),
      characters,
    };
  });
}

async function collect(level, cached, index, extract) {
  const url = 'https://www.chinosimplificado.com/hskvocabulario.php?hsk=' + level;
  return await withTab(url, async (p) => {
    const letters = await p.evaluate(index, level);
    const pages = [];
    for (const letter of letters) {
      if (cached.includes(letter)) continue;
      const source = url + '&pinyin=' + letter;
      try {
        await sleep(1000);
        const rows = await p.evaluate(extract, source, level);
        pages.push({ letter, source, rows });
      } catch (error) {
        return { letters, pages, error: source + ' ' + error.message };
      }
    }
    return { letters, pages };
  });
}

export async function levelPages(dir, level, mode) {
  const path = join(dir, 'hsk' + level + '.json');
  const saved =
    mode !== 'actualizar' && existsSync(path) ? JSON.parse(await readFile(path, 'utf8')) : null;
  if (
    saved &&
    !saved.error &&
    saved.pages.length > 0 &&
    saved.letters?.length === saved.pages.length &&
    saved.letters.every((letter) =>
      saved.pages.some((page) => page.letter === letter && page.rows.length)
    )
  )
    return saved.pages;
  if (mode === 'local') throw Error('Falta descargar HSK ' + level);
  const cached = saved?.error ? saved.pages : [];
  const temp = await mkdtemp(join(dir, 'ardia-'));
  const out = join(temp, 'datos.json');
  try {
    console.log('Consultando HSK ' + level + ' con Ardia…');
    const letters = cached.map((page) => page.letter);
    const script = `return await (${collect})(${level}, ${JSON.stringify(letters)}, ${initials}, ${readPage})`;
    execFileSync('ardia', ['browse', 'script', '--close', '--timeout', '180s', '--out', out], {
      input: script,
      stdio: ['pipe', 'ignore', 'inherit'],
    });
    const data = JSON.parse(await readFile(out, 'utf8'));
    data.pages = [...cached.filter((page) => data.letters.includes(page.letter)), ...data.pages];
    if (!data.error || !existsSync(path) || saved) {
      await writeFile(out, JSON.stringify(data) + '\n');
      await rename(out, path);
    }
    if (data.error) throw Error(data.error);
    return data.pages;
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
