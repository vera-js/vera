/**
 * **page-total reports a page only when its parts can run together, and refuses a part that measured nothing.**
 *
 * The play-once page's size target is read off `bench/page-total.mjs`, so the tool's two refusals are pinned here, each
 * in both directions. A set with a part that needs something no part provides (the real kernel beside today's motion
 * pack, which runs on the engine) prints NOT A WORKING PAGE and no total; the set that can run (the engine standing in
 * for the kernel) prints a total. A ghost part that bundles to nothing exits 1 and is named; the real set exits 0.
 * Run from the repository root against the built `dist`, as the tool documents.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const run = (env) => spawnSync(process.execPath, ['bench/page-total.mjs'], { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' });

test('a set that cannot run together prints NOT A WORKING PAGE, and no total', () => {
  const out = run({});
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /NOT A WORKING PAGE: motion core needs the engine/);
  assert.doesNotMatch(out.stdout, /PAGE TOTAL {2}/, 'no total line for a page that cannot run');
});

test('CONTROL: the set that can run (the engine in the kernel\'s place) prints a total', () => {
  const out = run({ PAGE_TOTAL_SET: 'engine' });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /PAGE TOTAL {2}/);
  assert.doesNotMatch(out.stdout, /NOT A WORKING PAGE/);
});

test('a ghost part that bundles to nothing exits 1 and is named; the real set exits 0', () => {
  const ghost = run({ PAGE_TOTAL_GHOST: '1' });
  assert.equal(ghost.status, 1);
  assert.match(ghost.stderr, /MEASURED NOTHING for: ghost\./);
  assert.equal(run({}).status, 0, 'CONTROL: without the ghost the run succeeds');
});
