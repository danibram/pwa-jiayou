import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { mediaAction } from './beta-media.mjs';

const queries = ['dictionary.current', 'dictionary.read'];

export function betaPackage(production, source) {
  const config = structuredClone(production);
  delete config.modules.files;
  config.id = `app_${randomUUID()}`;
  config.slug = 'jiayou-beta';
  config.name = 'Jiāyóu beta';
  config.visibility = 'private';
  config.signInMethods = ['password'];
  config.signupPolicy = { mode: 'invitation', allowlist: [] };
  const actions = Object.fromEntries(queries.map(name =>
    [name, { ...source.actions[name], access: 'authenticated' }]));
  actions['media.read'] = structuredClone(mediaAction);
  return { config, actions: { version: source.version, actions } };
}

export function validateBeta({ config, actions }, production, files) {
  assert.match(config.id, /^app_[0-9a-f-]{36}$/);
  assert.notEqual(config.id, production.id);
  assert.equal(config.slug, 'jiayou-beta');
  assert.notEqual(config.slug, production.slug);
  assert.equal(config.visibility, 'private');
  assert.equal(config.modules.auth.on, true);
  assert.deepEqual(config.signupPolicy, { mode: 'invitation', allowlist: [] });
  assert.deepEqual(Object.keys(actions.actions).sort(), [...queries, 'media.read']);
  assert.deepEqual(actions.actions['media.read'], mediaAction);
  for (const action of Object.values(actions.actions)) {
    assert.equal(action.kind, 'query');
    assert.equal(action.access, 'authenticated');
  }
  assert.ok(!files.some(file => /(^|\/)editor(\.html|\/|$)/i.test(file)), 'Editor present in student build');
}
