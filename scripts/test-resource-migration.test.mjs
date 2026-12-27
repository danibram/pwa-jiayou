import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { sha256 } from '@jiayou/content';
import { groupFiles } from './resource-migration.mjs';

test('a changed stroke keeps the other file hashes and exact audio bytes', async () => {
  const values = { 'strokes/一.json': { strokes: ['M0'] }, 'audio/c/yi1.mp3': 'AP8=' };
  const [a,b] = groupFiles(values,1);
  assert.deepEqual(groupFiles({...values,'strokes/一.json':{}},1)[0],a);
  assert.notEqual(groupFiles({...values,'strokes/一.json':{}},1)[1].hash,b.hash);
  for (const pack of [a,b]) {
    const bytes = Buffer.from(pack.bytes,'base64');
    assert.equal(pack.hash,await sha256(bytes));
    const key = pack.keys[0];
    assert.deepEqual(JSON.parse(gunzipSync(bytes))[key],values[key]);
  }
});
