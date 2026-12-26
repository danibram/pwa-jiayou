import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { localHttps } from './beta-local-https.mjs';

const { PLAYWRIGHT_CORE, KONAE_KERNEL_BIN, CHROME_PATH } = process.env;
if (!PLAYWRIGHT_CORE) throw Error('Indica la ruta de playwright-core/index.mjs en PLAYWRIGHT_CORE.');
const { chromium } = await import(pathToFileURL(resolve(PLAYWRIGHT_CORE)).href);
const port = Number(process.env.JIAYOU_BETA_PORT ?? 53285);
assert.ok(Number.isInteger(port) && port > 1024 && port < 65535);
const kernelOrigin = `http://jiayou-beta.localhost:${port}`;
const scratch = await mkdtemp(join(tmpdir(), 'jy09-update-'));
const read = file => readFile(file, 'utf8');
let kernel;
let browser;
let https;

async function stop() {
  if (!kernel?.pid || kernel.exitCode !== null || kernel.signalCode) return;
  const exited = once(kernel, 'exit');
  process.kill(-kernel.pid, 'SIGINT');
  await exited;
}

async function start(project) {
  kernel = spawn('konae', ['dev', '--dir', project, '--port', String(port), '--events-port', String(port + 1)],
    { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  await once(kernel, 'spawn');
  let log = '';
  for (const stream of [kernel.stdout, kernel.stderr]) stream.on('data', chunk => { log += chunk; });
  for (let i = 0; i < 300; i++) {
    if (kernel.exitCode !== null || kernel.signalCode) throw Error('Konae no arrancó. Comprueba los puertos de prueba.');
    if (log.includes(kernelOrigin) && log.includes('mail-testbox.jsonl')) return;
    await delay(100);
  }
  throw Error('Konae no indicó que la beta local estuviera lista.');
}

async function fixture(project) {
  const box = join(project, '.konae/kernel/mail-testbox.jsonl');
  const invitation = async () => {
    const mail = await read(box).catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    return mail.trim().split('\n').filter(Boolean).map(JSON.parse)
      .find(row => row.purpose === 'invitation' && row.to === 'test@example.com')?.link;
  };
  await start(project);
  if (!await invitation()) {
    await stop();
    if (!KONAE_KERNEL_BIN) throw Error('Esta versión necesita KONAE_KERNEL_BIN para preparar la cuenta local.');
    const config = JSON.parse(await read(join(project, 'konae.json')));
    const env = Object.fromEntries((await read(join(project, '.konae/kernel.env'))).trim().split('\n')
      .map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
    assert.equal(env.KONAE_DATA_DIR, join(project, '.konae/kernel'));
    assert.equal(env.KONAE_MAIL_TRANSPORT, 'development');
    assert.equal(env.KONAE_EXECUTION_MODE, 'test');
    execFileSync(KONAE_KERNEL_BIN, ['invite', 'test@example.com', '--app', config.id], { env, stdio: 'ignore' });
    await start(project);
  }
  for (let i = 0; i < 50; i++) {
    const link = await invitation();
    if (link) {
      assert.equal(new URL(link).origin, kernelOrigin);
      return link;
    }
    await delay(100);
  }
  throw Error('Falta el enlace en el buzón local de desarrollo.');
}

async function update(project) {
  await stop();
  const index = join(project, 'app/index.html');
  const worker = join(project, 'app/public/sw.js');
  const marker = randomUUID();
  await writeFile(index, (await read(index)).replace('</head>', `<meta name="jy09" content="${marker}"></head>`));
  const source = await read(worker);
  const next = source.replace(/(url:"index\.html",revision:")[^"]+"/, `$1${marker}"`);
  assert.notEqual(source, next);
  await writeFile(worker, next);
  await start(project);
  return marker;
}

async function snapshot() {
  const request = indexedDB.open('jiayou-learning');
  const db = await new Promise((ok, fail) => {
    request.onsuccess = () => ok(request.result);
    request.onerror = () => fail(request.error);
  });
  const result = {};
  const stores = ['events', 'configs', 'schedulerStates', 'sessions'];
  const transaction = db.transaction(stores);
  await Promise.all(stores.map(name => new Promise((ok, fail) => {
    const rows = transaction.objectStore(name).getAll();
    rows.onsuccess = () => { result[name] = rows.result; ok(); };
    rows.onerror = () => fail(rows.error);
  })));
  db.close();
  return {
    ...result,
    settings: JSON.parse(localStorage.getItem('jiayou-learning-settings-v1')),
    lists: JSON.parse(localStorage.getItem('jiayou-personal-lists-v1')),
    device: localStorage.getItem('jiayou-device-id'),
  };
}

async function checkAudio(page) {
  const paths = [];
  for (const voice of ['c', 'm', 'f']) {
    const prefix = 'audio/' + voice;
    const files = await readdir(join('apps/web/public', prefix));
    paths.push(...files.filter(name => name.endsWith('.mp3')).map(name => prefix + '/' + name));
  }
  assert.ok(paths.length);
  const failures = await page.evaluate(async files => {
    const context = new OfflineAudioContext(1, 1, 24000);
    const faults = [];
    for (let i = 0; i < files.length; i += 24) {
      const batch = files.slice(i, i + 24);
      const rows = await miniapp.actions.call('media.read', { paths: JSON.stringify(batch) });
      const clips = new Map(rows.map(row => [row.path, row.payload]));
      await Promise.all(batch.map(async path => {
        try {
          const bytes = Uint8Array.from(atob(clips.get(path)), c => c.charCodeAt(0));
          const decoded = await context.decodeAudioData(bytes.buffer);
          if (!decoded.getChannelData(0).some(sample => Math.abs(sample) > 0.001)) faults.push([path, 'silencio']);
        } catch (error) {
          faults.push([path, error.name]);
        }
      }));
    }
    return faults;
  }, paths);
  assert.deepEqual(failures, []);
  console.log(`Chrome descodificó ${paths.length} MP3 con señal de audio en las tres voces.`);
}

async function checkGuest(origin) {
  const guest = await browser.newPage();
  try {
    for (const path of ['/', '/progreso', '/editor.html']) {
      const response = await guest.goto(origin + path);
      assert.equal(new URL(guest.url()).origin, origin);
      assert.equal(await guest.title(), 'Sign in · Jiāyóu beta');
      assert.equal(await guest.locator('input[type=password]').count(), 1);
      assert.equal(await guest.locator('script[src^="/assets/index-"]').count(), 0);
      if (https) assert.ok((await response.securityDetails())?.protocol?.startsWith('TLS'));
    }
  } finally {
    await guest.context().close();
  }
}

async function exercise(page, project, link, origin) {
  const button = name => page.getByRole('button', { name, exact: true });
  const card = name => button(`Ver significado de ${name}`).waitFor();
  const pace = page.getByRole('group', { name: 'Palabras nuevas al día' }).getByRole('status');
  await page.goto(link).catch(() => { throw Error('Konae no abrió el alta de prueba.'); });
  await page.locator('input[type=password]').fill(randomUUID() + 'aA1!');
  await button('Accept and enter').click();
  await button('Empezar con 5 palabras').click();
  assert.equal(new URL(page.url()).origin, origin);
  const student = await page.evaluate(async () => {
    const { role } = await miniapp.auth.session();
    const editor = await fetch('/editor.html');
    const html = await editor.text();
    return { role, status: editor.status, shell: html.includes('<title>加油 · Hanzi HSK</title>') };
  });
  assert.equal(student.role, 'member');
  assert.ok([403, 404].includes(student.status) || (student.status === 200 && student.shell),
    'La cuenta de prueba recibió una respuesta inesperada al abrir el editor.');
  console.log(`Konae asignó el rol ${student.role}. La cuenta no recibió el editor.`);
  await card('你');
  await button('Enséñamela').click();
  await button('Continuar').click();
  await card('今天');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto(origin + '/palabras');
  await page.getByRole('region', { name: 'Resultados' }).getByRole('button').first().click();
  await button('Guardar en una lista').click();
  await page.getByRole('checkbox', { name: /Favoritas/ }).check();
  await button('Listo').click();
  await page.goto(origin + '/opciones');
  await page.getByText('También entra tu favorita.', { exact: false }).waitFor();
  await button('Más palabras nuevas').click();
  assert.equal(await pace.textContent(), '10');
  await page.goto(origin + '/opciones/sin-internet');
  await page.getByText('ya funciona sin internet', { exact: false }).waitFor();
  await page.goto(origin + '/repaso');
  await card('今天');
  const before = await page.evaluate(snapshot);
  assert.equal(before.events.length, 1);
  assert.ok(before.device);
  assert.equal(before.sessions.length, 1);
  assert.equal(before.lists[0].wordIds.length, 1);
  assert.equal(before.settings.todayNewPerDay, 10);
  console.log('La sesión tiene una palabra vista, una favorita y un límite de diez nuevas.');

  const marker = await update(project);
  await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
  await button('Actualizar').click();
  await page.locator(`meta[name="jy09"][content="${marker}"]`).waitFor({ state: 'attached' });
  await card('今天');
  assert.deepEqual(await page.evaluate(snapshot), before);
  console.log('La actualización conservó la tarjeta, el historial, el plan y las listas.');

  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('ended', () => { window.finishedClip = this.currentTime; }, { once: true });
      return play.call(this);
    };
  });
  await page.context().setOffline(true);
  const response = await page.reload();
  assert.ok(response.fromServiceWorker());
  await card('今天');
  await button('Enséñamela').click();
  await page.getByRole('button', { name: 'Escuchar', exact: true, pressed: false }).first().click();
  await page.waitForFunction(() => window.finishedClip > 0);
  await button('Ver el carácter 今: trazos y palabras').click();
  const strokes = button('Repetir los trazos de 今').locator('.glyph-stroke');
  await strokes.first().waitFor({ state: 'attached' });
  assert.equal(await strokes.count(), 4);
  await button('Cerrar').click();
  console.log('Sin red, Chrome reprodujo el audio de 今天 hasta el final y mostró los cuatro trazos de 今.');
  await button('Continuar').click();
  await page.getByRole('group', { name: '今天', exact: true }).waitFor({ state: 'hidden' });
  await button('Enséñamela').click();
  await button(/^(Continuar|Practicar)$/).click();
  await button('No lo sé').click();
  await button('Continuar').click();
  await button('No lo sé').waitFor();
  const offline = await page.evaluate(snapshot);
  assert.equal(offline.events.length, 4);
  assert.deepEqual(offline.lists, before.lists);
  assert.deepEqual(offline.settings, before.settings);
  assert.equal(offline.events.filter(event => event.type === 'practice').length, 1);
  await page.context().setOffline(false);
  await page.goto(origin + '/opciones');
  await page.getByText('También entra tu favorita.', { exact: false }).waitFor();
  assert.equal(await pace.textContent(), '10');
  assert.deepEqual(await page.evaluate(snapshot), offline);
  console.log('La respuesta sin conexión sigue registrada una sola vez al volver la red.');
}

try {
  const output = execFileSync(process.execPath, ['scripts/build-konae.mjs', '--beta'], {
    env: { ...process.env, TMPDIR: scratch }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  const project = output.match(/^Beta local (.+)$/m)?.[1];
  assert.ok(project && dirname(dirname(project)) === scratch);
  const link = await fixture(project);
  if (process.argv.includes('--https')) https = await localHttps(scratch, port);
  const origin = https?.origin ?? kernelOrigin;
  browser = await chromium.launch({
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : { channel: 'chrome' }),
    args: https?.args,
  });
  await checkGuest(origin);
  console.log(`El perfil anónimo recibió el formulario de acceso por ${https ? 'HTTPS' : 'HTTP'} local.`);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(12000);
  await exercise(page, project, origin + link.slice(kernelOrigin.length), origin);
  await checkGuest(origin);
  console.log('Un segundo perfil sin sesión sigue necesitando acceso tras actualizar la app.');
  if (process.argv.includes('--audio')) await checkAudio(page);
} finally {
  await browser?.close();
  https?.close();
  await stop();
  await rm(scratch, { recursive: true, force: true });
}
