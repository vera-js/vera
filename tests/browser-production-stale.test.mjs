/**
 * **The production pass refuses a bundle older than what it was built from** (`staleAgainst` in
 * `web-test-runner.config.mjs`), read from the bundle's own source map, so a run after a rebase or checkout without a
 * build reads as "not built" and not as red rows. Read in a temporary tree laid out as the repository is (a bundle in
 * `packages/core/dist`, its map naming `../src` and another package's `../../inserts/src`), with every file's age set
 * here, so the answer does not depend on when this checkout was last built.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { packageOf, staleAgainst } = await import(new URL('../web-test-runner.config.mjs', import.meta.url));

/** A file with its age: `seconds` after a fixed instant. */
const at = (path, seconds, text = '') => {
  writeFileSync(path, text);
  const when = new Date(Date.UTC(2026, 0, 1) + seconds * 1000);
  utimesSync(path, when, when);
};

/** core's bundle and map, own source `../src/core.ts` and inlined `../../inserts/src/inserts.ts`; the bundle at 10 s. */
const tree = (own, inserts) => {
  const root = mkdtempSync(join(tmpdir(), 'vera-stale-'));
  for (const dir of ['packages/core/dist', 'packages/core/src', 'packages/inserts/src']) mkdirSync(join(root, dir), { recursive: true });
  if (own !== null) at(join(root, 'packages/core/src/core.ts'), own);
  if (inserts !== null) at(join(root, 'packages/inserts/src/inserts.ts'), inserts);
  const bundle = join(root, 'packages/core/dist/vera.min.js');
  at(bundle, 10);
  at(`${bundle}.map`, 10, JSON.stringify({ version: 3, sources: ['../src/core.ts', '../../inserts/src/inserts.ts'] }));
  return { root, bundle };
};

test('a served path names its package, nested components and hooks included', () => {
  assert.equal(packageOf('/packages/core/dist/vera.min.js'), 'core');
  assert.equal(packageOf('/packages/components/menu/dist/vera-menu.min.js'), 'components/menu');
  assert.equal(packageOf('/packages/hooks/roving-focus/dist/development/vera-roving-focus.js'), 'hooks/roving-focus');
  assert.equal(packageOf('/tests/browser/until.js'), null, 'not a bundle: not checked');
});

test('a bundle newer than every source its map names is built; one older than its own source is stale', () => {
  const fresh = tree(0, 0);
  const own = tree(20, 0);
  try {
    assert.equal(staleAgainst(fresh.bundle), null, 'CONTROL: built after both sources, it is served');
    assert.match(staleAgainst(own.bundle) ?? '', /core\/src\/core\.ts$/, 'its own source changed after it was built');
  } finally {
    for (const { root } of [fresh, own]) rmSync(root, { recursive: true, force: true });
  }
});

test("a bundle is stale when a source from ANOTHER package it inlines changed, as core's inserts does", () => {
  const other = tree(0, 20);
  try {
    assert.match(staleAgainst(other.bundle) ?? '', /inserts\/src\/inserts\.ts$/, "core's own source is older, inserts' is newer: stale, naming inserts");
  } finally {
    rmSync(other.root, { recursive: true, force: true });
  }
});

test('a source the map names that is gone is stale, and a bundle with no map is refused', () => {
  const gone = tree(0, null);
  try {
    assert.match(staleAgainst(gone.bundle) ?? '', /inserts\/src\/inserts\.ts \(gone\)$/, 'a deleted source: stale, naming it');
    rmSync(`${gone.bundle}.map`);
    assert.match(staleAgainst(gone.bundle) ?? '', /vera\.min\.js\.map \(missing/, 'no map: refused');
  } finally {
    rmSync(gone.root, { recursive: true, force: true });
  }
});
