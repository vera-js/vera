/**
 * **page-total reports a page only when its parts can run together, and refuses a part that measured nothing.**
 *
 * The play-once page's size target is read off `bench/page-total.mjs`, so the tool's two refusals are pinned here, each
 * in both directions. The real set (kernel, lean host, driver) prints a total; a planted set without the kernel, whose
 * other parts need it, prints NOT A WORKING PAGE and no total. A ghost part that bundles to nothing exits 1 and is named; the real set exits 0.
 * Run from the repository root against the built `dist`, as the tool documents.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const run = (env) => spawnSync(process.execPath, ['bench/page-total.mjs'], { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' });

test('the play-once page (kernel, host, intersection) runs together and prints a total', () => {
  const out = run({});
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /PAGE TOTAL {2}/);
  assert.doesNotMatch(out.stdout, /NOT A WORKING PAGE/);
});

test('PLANT: a set without the kernel prints NOT A WORKING PAGE, naming what is unmet, and no total', () => {
  const out = run({ PAGE_TOTAL_NO_KERNEL: '1' });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /NOT A WORKING PAGE: motion core needs the kernel; intersection needs the kernel/);
  assert.doesNotMatch(out.stdout, /PAGE TOTAL {2}/, 'no total line for a page that cannot run');
});

test('a ghost part that bundles to nothing exits 1 and is named; the real set exits 0', () => {
  const ghost = run({ PAGE_TOTAL_GHOST: '1' });
  assert.equal(ghost.status, 1);
  assert.match(ghost.stderr, /MEASURED NOTHING for: ghost\./);
  assert.equal(run({}).status, 0, 'CONTROL: without the ghost the run succeeds');
});
