import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { betaPackage, validateBeta } from './beta-access.mjs';
import { execFileSync } from 'node:child_process';
import { strokeAssets } from './stroke-assets.mjs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const beta = process.argv.includes('--beta');
const filesOnly = !beta && process.argv.includes('--files-only');
const bundled = !beta && !filesOnly;
const binaries = bundled ? await mkdtemp(join(tmpdir(), 'jiayou-strokes-')) : '';
if (bundled) await writeFile(join(binaries, 'index.json'), JSON.stringify(strokeAssets(binaries)));
const scratch = beta ? await mkdtemp(join(tmpdir(), 'jiayou-beta-')) : null;
const project = scratch ? join(scratch, 'konae') : join(root, 'konae');
const capsule = join(project, 'app');
const publicFolder = join(capsule, 'public');
const web = scratch ? join(scratch, 'web') : join(root, 'apps/web/dist');
const editor = join(root, 'apps/editor/dist');
const mediaRevision = 'a406be64c76fd3ed1b70b5dacaf74eb2fb771ddb';
const mediaRoot = `https://raw.githubusercontent.com/danibram/pwa-jiayou/${mediaRevision}/apps/web/public/`;

const target = beta ? ['--', '--outDir', web] : ['-w', '@jiayou/editor'];
execFileSync('npm', ['run', 'build', '-w', '@jiayou/web', ...target], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, JIAYOU_STROKE_DIR: binaries, VITE_KONAE_MEDIA_ROOT: mediaRoot, VITE_KONAE_FILES_ONLY: filesOnly ? '1' : '0', VITE_PRIVATE_BETA: beta ? '1' : '0' },
});

await rm(publicFolder, { recursive: true, force: true });
await mkdir(publicFolder, { recursive: true });
const walk = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const source = join(directory, entry.name);
    const path = relative(web, source);
    if (/^(?:audio\/[fmc]|packs\/hsk[2-6]\/(?:audio|strokes))\b/.test(path) || path === 'index.html') continue;
    if (!beta && ['audio', 'base', 'packs', 'strokes'].includes(path)) continue;
    const destination = join(publicFolder, path);
    if (entry.isDirectory()) {
      await mkdir(destination, { recursive: true });
      await walk(source);
    } else await cp(source, destination);
  }
};
await walk(web);
if (!beta) {
  await cp(join(root, 'node_modules/hanzi-writer-data/ARPHICPL.TXT'), join(publicFolder, 'licenses/makemeahanzi/ARPHICPL.TXT'));
}
if (bundled) {
  await cp(binaries, join(publicFolder, 'strokes'), { recursive: true, filter: path => !path.endsWith('index.json') });
  await rm(binaries, { recursive: true });
}
await cp(join(web, 'index.html'), join(capsule, 'index.html'));

if (beta) {
  const { seedMedia } = await import('./beta-media.mjs');
  const { seedDictionary } = await import('./seed-konae-dictionary.mjs');
  const read = async path => JSON.parse(await readFile(join(root, 'konae', path), 'utf8'));
  const production = await read('konae.json');
  const bundle = betaPackage(production, await read('app/actions.json'));
  validateBeta(bundle, production, await readdir(capsule, { recursive: true }));
  await writeFile(join(project, 'konae.json'), JSON.stringify(bundle.config, null, 2));
  await writeFile(join(capsule, 'actions.json'), JSON.stringify(bundle.actions, null, 2));
  const schema = await readFile(join(root, 'konae/app/schema.sql'), 'utf8');
  await writeFile(join(capsule, 'schema.sql'), schema);
  seedDictionary(project);
  seedMedia(join(project, 'data/database.sqlite'), web);
  await rm(web, { recursive: true });
  console.log('Beta local', project);
} else {
  await cp(join(editor, 'assets'), join(publicFolder, 'assets'), { recursive: true });
  await cp(join(editor, 'index.html'), join(capsule, 'editor.html'));
}
