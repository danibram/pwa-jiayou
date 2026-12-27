// Prints every CJK character the app can display: HSK data (simplified and
// traditional), example words, and hanzi used in the UI. Feed it to pyftsubset to rebuild
// public/fonts/wenkai-hsk.woff2 when the data changes:
//   node scripts/hanzi-chars.mjs > chars.txt
//   pyftsubset LXGWWenKai-Medium.ttf --text-file=chars.txt --flavor=woff2 \
//     --output-file=public/fonts/wenkai-hsk.woff2 --layout-features='*'
import { readSeed } from './seed-catalog.mjs';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chars = new Set();
const add = text => {
    for (const ch of text ?? '') if (/\p{Script=Han}/u.test(ch)) chars.add(ch);
};

const { vocabulary, characters, topics } = readSeed();
for (const row of characters) {
    if (row.hsk_level) add(JSON.stringify(row));
}
for (const word of vocabulary) if (!word.retired) add(JSON.stringify(word));
add(JSON.stringify(topics));

const walk = dir => {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name)) add(readFileSync(path, 'utf8'));
    }
};
walk(join(root, 'apps/web/src'));

process.stdout.write([...chars].join(''));
