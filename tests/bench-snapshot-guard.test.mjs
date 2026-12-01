/**
 * **`size.mjs --snapshot` refuses while any contender failed to measure.** A failed contender prints `FAILED` and is
 * left out of the tables; written into the committed snapshot, that silently drops a competitor (or a Vera entry) from
 * every generated size table. The guard lives in `bench/snapshot-guard.mjs`; these cases pin what it reports and that
 * `size.mjs` asks it, about every app shape it measures, before it writes.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { failedContenders } from '../bench/snapshot-guard.mjs';

test('the guard names every failed contender, by shape, and nothing else', () => {
  const got = failedContenders({
    apps: [{ name: 'Lit' }, { name: 'Vue', error: 'Could not resolve "vue"' }],
    lists: [{ name: 'Solid', error: 'Could not resolve "solid-js"' }, { name: 'VeraJS' }],
    variants: [{ name: 'lite' }],
  });
  assert.deepEqual(got, ['apps: Vue (Could not resolve "vue")', 'lists: Solid (Could not resolve "solid-js")']);
  assert.deepEqual(failedContenders({ apps: [{ name: 'Lit' }], lists: [], variants: [{ name: 'lite' }] }), [],
    'CONTROL: a run where every contender measured is not refused');
});

test('size.mjs asks the guard about every shape it measures, and exits before writing the snapshot', () => {
  const src = readFileSync(new URL('../bench/size.mjs', import.meta.url), 'utf8');
  /** Every results array `measure` fills: a new app shape adds one, and must reach the guard too. */
  const filled = [...src.matchAll(/await measure\(c, (\w+),/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(filled)], ['results', 'listResults', 'variantResults'], 'CONTROL: the three shapes are found');
  const snapshot = src.indexOf("process.argv.includes('--snapshot')");
  const call = src.indexOf('failedContenders({', snapshot);
  const refuse = src.indexOf('process.exit(1)', call);
  const write = src.indexOf("writeFileSync('bench/size-snapshot.json'", snapshot);
  assert.ok(snapshot > 0 && write > snapshot, 'CONTROL: the snapshot branch and its write are found');
  assert.ok(call > snapshot && refuse > call && refuse < write, 'the guard is asked, and refuses, inside the snapshot branch before the write');
  const args = src.slice(call, src.indexOf('})', call));
  for (const name of new Set(filled)) assert.ok(new RegExp(`:\\s*${name}\\b`).test(args), `the guard is given ${name}`);
});
