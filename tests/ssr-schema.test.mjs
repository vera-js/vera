/**
 * **What `@verajs/ssr`'s `schema.json` says is what `renderToString` does**: the names are the ones its own check lists, in
 * every build, and the stated default is what leaving the key out does. Its own file, because ssr brings its own DOM; the
 * other packages' are in `tests/module-schemas.test.mjs`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as ssr from '@verajs/ssr';
import { schemaOf } from '../scripts/sync-schemas.mjs';

const { calls } = await schemaOf('packages/ssr');
const fixture = new URL('./fixtures/ssr/static-writer-ssr.js', import.meta.url);

test('both calls are listed, and a made-up option is refused with exactly the list', async () => {
  assert.deepEqual(calls.map(({ call }) => call), ['renderToString', 'renderToStringAsync']);
  for (const { call, keys } of calls)
    await assert.rejects(ssr[call](fixture, { madeUp: 1 }), (error) => error.message.includes(`The options are ${keys.map(({ name }) => name).join(', ')}.`), call);
});

test('static: left out, a component that writes to a store as it renders is served, as with false; with true it is refused', async () => {
  const stated = calls.flatMap(({ call, keys }) => keys.filter((key) => key.default !== undefined).map((key) => [call, key.name, key.default]));
  assert.deepEqual(stated, [['renderToString', 'static', false], ['renderToStringAsync', 'static', false]]);
  for (const [call] of stated) {
    const left = await ssr[call](fixture);
    assert.equal((await ssr[call](fixture, { static: false })).html, left.html);
    await assert.rejects(ssr[call](fixture, { static: true }), /declared itself static/);
  }
});
