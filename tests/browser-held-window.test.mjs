/**
 * **The runner's hold on select's long-list window stays inside its own pass** (2026-12-12). The held rows
 * (`tests/browser/held/`) ask the runner to hold `vera-select-window(.min).js` while they act in a select's first frames.
 * The hold cannot be scoped to the page that asked, so it lives only in the `VERA_HELD_WINDOW=1` pass, one file at a time:
 * the normal pass leaves those files out and has no hold route, and a hold left on lets go by itself. Read here: the hold
 * waits and releases, lets go after its time, never holds another file; and the passes are wired so.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHoldWindow } from '../web-test-runner.config.mjs';

const ask = (hold, path, query = {}) => {
  let passed = false;
  const ctx = { path, query, body: undefined };
  const done = hold(ctx, async () => {
    passed = true;
  });
  return { ctx, done, passed: () => passed };
};
const tick = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('held: the window waits until the release; another file, and the window with no hold, never wait', async () => {
  const hold = createHoldWindow({ releaseAfter: 10_000 });
  const free = ask(hold, '/packages/components/select/dist/development/vera-select-window.js');
  await free.done;
  assert.equal(free.passed(), true, 'no hold: the window passes at once');
  await ask(hold, '/wtr-hold-window', { on: '' }).done;
  const window = ask(hold, '/packages/components/select/dist/vera-select-window.min.js');
  const other = ask(hold, '/packages/components/select/dist/development/vera-select.js');
  await other.done;
  await tick(20);
  assert.equal(other.passed(), true, 'another file passes while the window is held');
  assert.equal(window.passed(), false, 'CONTROL: the window is held');
  await ask(hold, '/wtr-hold-window', { off: '' }).done;
  await window.done;
  assert.equal(window.passed(), true, 'the window passes once released');
});

test('a hold left on lets go by itself after its time', async () => {
  const hold = createHoldWindow({ releaseAfter: 50 });
  await ask(hold, '/wtr-hold-window', { on: '' }).done;
  const window = ask(hold, '/packages/components/select/dist/development/vera-select-window.js');
  await tick(10);
  assert.equal(window.passed(), false, 'CONTROL: held before its time');
  await tick(80);
  assert.equal(window.passed(), true, 'released after it');
});

test('the passes: the normal run leaves tests/browser/held/ out and has no hold; browser-all runs the held pass on every engine', () => {
  const config = readFileSync(new URL('../web-test-runner.config.mjs', import.meta.url), 'utf8');
  assert.match(config, /'!tests\/browser\/held\/\*\*'\]/);
  assert.match(config, /files: heldWindow \? 'tests\/browser\/held\/\*\*\/\*\.test\.js'/);
  assert.match(config, /\.\.\.\(heldWindow \? \[createHoldWindow\(\{ releaseAfter: 3000 \}\)\] : \[\]\),/);
  assert.match(config, /concurrency: heldWindow \? 1 :/);
  const all = readFileSync(new URL('../scripts/browser-all.mjs', import.meta.url), 'utf8');
  assert.match(all, /for \(const \[limits, held\] of \[\['0', '0'\], \['1', '0'\], \['0', '1'\]\]\)/);
  assert.match(all, /`VERA_HELD_WINDOW=\$\{held\}`/);
});
