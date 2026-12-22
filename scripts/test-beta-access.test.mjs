import { test } from 'node:test';
import { get } from 'node:http';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { betaPackage, validateBeta } from './beta-access.mjs';

const read = async path => JSON.parse(await readFile(new URL('../konae/' + path, import.meta.url), 'utf8'));
const production = await read('konae.json');
const actions = await read('app/actions.json');

test('isolates a fresh invitation-only project with read-only dictionary access', () => {
  const before = structuredClone({ production, actions });
  const beta = betaPackage(production, actions);
  validateBeta(beta, production, ['index.html', 'public']);
  assert.notEqual(beta.config.id, production.id);
  assert.notEqual(beta.config.id, betaPackage(production, actions).config.id);
  assert.notEqual(beta.config.slug, production.slug);
  assert.deepEqual(Object.keys(beta.actions.actions).sort(), ['dictionary.current', 'dictionary.read', 'media.read']);
  assert.deepEqual({ production, actions }, before);
});

test('rejects shared identity, public access, anonymous queries, editor files and mutations', () => {
  for (const change of [
    ({ config }) => delete config.id,
    ({ config }) => config.id = production.id,
    ({ config }) => config.slug = production.slug,
    ({ config }) => config.visibility = 'public',
    ({ config }) => config.signupPolicy.mode = 'open',
    ({ config }) => config.modules.auth.on = false,
    ({ actions }) => actions.actions['dictionary.read'].access = 'anonymous',
    ({ actions }) => actions.actions['media.read'].access = 'anonymous',
    ({ actions }) => actions.actions['dictionary.read'].kind = 'mutation',
    (beta) => beta.actions = actions,
  ]) {
    const beta = betaPackage(production, actions);
    change(beta);
    assert.throws(() => validateBeta(beta, production, ['index.html']));
  }
  assert.throws(() => validateBeta(betaPackage(production, actions), production, ['editor.html']));
});

const port = process.env.JIAYOU_BETA_PORT;
test('the local Kernel requires sign-in for anonymous visits', { skip: !port, timeout: 15000 }, async () => {
  for (const path of ['/', '/progreso', '/editor.html']) {
    const body = await new Promise((resolve, reject) => {
      const request = get({
        hostname: '127.0.0.1', port, path, headers: { Host: `jiayou-beta.localhost:${port}` },
      }, response => {
        let html = '';
        response.setEncoding('utf8');
        response.on('data', chunk => html += chunk);
        response.on('end', () => resolve(html));
        response.on('error', reject);
      });
      request.setTimeout(4000, () => request.destroy(new Error('Local Kernel timeout')));
      request.on('error', reject);
    });
    assert.match(body, /<title>Sign in · Jiāyóu beta<\/title>/, path);
    assert.doesNotMatch(body, /\/assets\/index-[^"]+\.js/, path);
  }
});
