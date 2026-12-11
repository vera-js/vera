/**
 * **The production pass refuses a bundle built from other sources than the checkout's** (`staleAgainst` in
 * `web-test-runner.config.mjs`), read from the bundle's own source map, so a run after a rebase or checkout without a
 * build reads as "not built" and not as red rows. Read in a temporary tree laid out as the repository is (a bundle in
 * `packages/core/dist`, its map naming `../src` and another package's `../../inserts/src`, with the text each held at
 * the build). Every source is dated a minute AFTER the bundle, as CI's fresh checkout is newer than the bundles it
 * unpacks, so an answer read from file times would call every bundle here stale (written in one go, they would share a
 * millisecond and an age check could not tell).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { packageOf, staleAgainst } = await import(new URL('../web-test-runner.config.mjs', import.meta.url));

const BUILT = { core: 'export const core = 1;\n', inserts: 'export const inserts = 1;\n' };

/** A file's text, dated `seconds` after a fixed instant: the bundle and map at 0, the checkout's sources at 60. */
const at = (path, seconds, text) => {
  writeFileSync(path, text);
  const when = new Date(Date.UTC(2026, 0, 1) + seconds * 1000);
  utimesSync(path, when, when);
};

/**
 * core's bundle and map, built from BUILT; then its sources as the checkout now holds them (`null`: not there), and
 * `recorded` as the map's `sourcesContent` (the build's, unless a case says otherwise).
 */
const tree = (own, inserts, recorded = [BUILT.core, BUILT.inserts]) => {
  const root = mkdtempSync(join(tmpdir(), 'vera-stale-'));
  for (const dir of ['packages/core/dist', 'packages/core/src', 'packages/inserts/src']) mkdirSync(join(root, dir), { recursive: true });
  const bundle = join(root, 'packages/core/dist/vera.min.js');
  at(bundle, 0, '');
  at(`${bundle}.map`, 0, JSON.stringify({ version: 3, sources: ['../src/core.ts', '../../inserts/src/inserts.ts'], sourcesContent: recorded }));
  if (own !== null) at(join(root, 'packages/core/src/core.ts'), 60, own);
  if (inserts !== null) at(join(root, 'packages/inserts/src/inserts.ts'), 60, inserts);
  return { root, bundle };
};

test('a served path names its package, nested components and hooks included', () => {
  assert.equal(packageOf('/packages/core/dist/vera.min.js'), 'core');
  assert.equal(packageOf('/packages/components/menu/dist/vera-menu.min.js'), 'components/menu');
  assert.equal(packageOf('/packages/hooks/roving-focus/dist/development/vera-roving-focus.js'), 'hooks/roving-focus');
  assert.equal(packageOf('/tests/browser/until.js'), null, 'not a bundle: not checked');
});

test('a bundle whose sources hold the text it was built from is built, though they are newer; one whose own source changed is stale', () => {
  const fresh = tree(BUILT.core, BUILT.inserts);
  const own = tree('export const core = 2;\n', BUILT.inserts);
  try {
    assert.equal(staleAgainst(fresh.bundle), null, 'CONTROL: the same text, dated after the bundle as a fresh checkout is: served');
    assert.match(staleAgainst(own.bundle) ?? '', /core\/src\/core\.ts \(changed\)$/, 'its own source changed after it was built');
  } finally {
    for (const { root } of [fresh, own]) rmSync(root, { recursive: true, force: true });
  }
});

test("a bundle is stale when a source from ANOTHER package it inlines changed, as core's inserts does", () => {
  const other = tree(BUILT.core, 'export const inserts = 2;\n');
  try {
    assert.match(staleAgainst(other.bundle) ?? '', /inserts\/src\/inserts\.ts \(changed\)$/, "core's own source is the same, inserts' changed: stale, naming inserts");
  } finally {
    rmSync(other.root, { recursive: true, force: true });
  }
});

test('a source the map names that is gone, or that the map recorded no text for, is stale, and a bundle with no map is refused', () => {
  const gone = tree(BUILT.core, null);
  const untold = tree(BUILT.core, BUILT.inserts, [BUILT.core]);
  try {
    assert.match(staleAgainst(gone.bundle) ?? '', /inserts\/src\/inserts\.ts \(gone\)$/, 'a deleted source: stale, naming it');
    assert.match(staleAgainst(untold.bundle) ?? '', /inserts\/src\/inserts\.ts \(no text in the map\)$/, 'no recorded text: nothing to compare, stale');
    rmSync(`${gone.bundle}.map`);
    assert.match(staleAgainst(gone.bundle) ?? '', /vera\.min\.js\.map \(missing/, 'no map: refused');
  } finally {
    for (const { root } of [gone, untold]) rmSync(root, { recursive: true, force: true });
  }
});
