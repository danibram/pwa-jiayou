import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { betaPackage, validateBeta } from './beta-access.mjs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const beta = process.argv.includes('--beta');
const scratch = beta ? await mkdtemp(join(tmpdir(), 'jiayou-beta-')) : null;
const project = scratch ? join(scratch, 'konae') : join(root, 'konae');
const capsule = join(project, 'app');
const publicFolder = join(capsule, 'public');
const web = scratch ? join(scratch, 'web') : join(root, 'apps/web/dist');
const editor = join(root, 'apps/editor/dist');
const mediaRevision = '4df9f8d978a981166bee195647c21f23f8f02bf5';
const mediaRoot = `https://raw.githubusercontent.com/danibram/pwa-jiayou/${mediaRevision}/apps/web/public/`;

const target = beta ? ['--', '--outDir', web] : ['-w', '@jiayou/editor'];
execFileSync('npm', ['run', 'build', '-w', '@jiayou/web', ...target], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, VITE_KONAE_MEDIA_ROOT: mediaRoot, VITE_PRIVATE_BETA: beta ? '1' : '0' },
});

await rm(publicFolder, { recursive: true, force: true });
await mkdir(publicFolder, { recursive: true });
const walk = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const source = join(directory, entry.name);
    const path = relative(web, source);
    if (/^(?:audio\/[fmc]|packs\/hsk[2-6]\/(?:audio|strokes))\b/.test(path) || path === 'index.html') continue;
    const destination = join(publicFolder, path);
    if (entry.isDirectory()) {
      await mkdir(destination, { recursive: true });
      await walk(source);
    } else await cp(source, destination);
  }
};
await walk(web);
await cp(join(web, 'index.html'), join(capsule, 'index.html'));

if (beta) {
  const { mediaSchema, seedMedia } = await import('./beta-media.mjs');
  const { seedDictionary } = await import('./seed-konae-dictionary.mjs');
  const read = async path => JSON.parse(await readFile(join(root, 'konae', path), 'utf8'));
  const production = await read('konae.json');
  const bundle = betaPackage(production, await read('app/actions.json'));
  validateBeta(bundle, production, await readdir(capsule, { recursive: true }));
  await writeFile(join(project, 'konae.json'), JSON.stringify(bundle.config, null, 2));
  await writeFile(join(capsule, 'actions.json'), JSON.stringify(bundle.actions, null, 2));
  const schema = await readFile(join(root, 'konae/app/schema.sql'), 'utf8');
  await writeFile(join(capsule, 'schema.sql'), schema + '\n' + mediaSchema + '\n');
  seedDictionary(project);
  seedMedia(join(project, 'data/database.sqlite'), web);
  await rm(web, { recursive: true });
  console.log('Beta local', project);
} else {
  await cp(join(editor, 'assets'), join(publicFolder, 'assets'), { recursive: true });
  await mkdir(join(publicFolder, 'base'), { recursive: true });
  await cp(join(editor, 'base/wenkai-hsk.woff2'), join(publicFolder, 'base/wenkai-hsk.woff2'));
  await cp(join(editor, 'index.html'), join(capsule, 'editor.html'));
}
