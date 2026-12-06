/**
 * The type-check clears its own caches before any pass (`scripts/typecheck-caches.mjs`): every `.tsbuildinfo` the
 * root config and each package config write under the root `dist/`, and nothing else.
 *
 * The planted tree mirrors this repository's real package list, so a cache path that drifts from where `tsc` writes
 * (a glob one level too shallow clears only the root's) fails on the exact count, and the floor keeps an emptied
 * package list from passing with nothing planted.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { packageDirs, packageFiles, ROOT } from '../scripts/packages.mjs';
import { clearTypecheckCaches, typecheckCaches } from '../scripts/typecheck-caches.mjs';

const write = (root, path, text) => {
  mkdirSync(join(root, path, '..'), { recursive: true });
  writeFileSync(root + path, text);
};

test('every cache the type-check writes under the root dist/ is cleared, and nothing beside it', () => {
  const configs = packageFiles('tsconfig.json');
  assert.ok(configs.length > 100, `only ${configs.length} package configs: the plant would prove nothing`);
  const root = mkdtempSync(join(tmpdir(), 'vera-typecheck-caches-')) + '/';
  try {
    write(root, 'package.json', readFileSync(ROOT + 'package.json', 'utf8'));
    for (const dir of packageDirs()) write(root, `${dir}/package.json`, '{}');
    for (const config of configs) write(root, config, '{}');
    /** Where `tsc` writes them: the root config's `outDir` (`./dist`) plus each config's path from the root. */
    const planted = ['dist/tsconfig.tsbuildinfo', ...configs.map((config) => `dist/${config.replace(/\.json$/, '.tsbuildinfo')}`)].sort();
    for (const path of planted) write(root, path, '{"stale":true}');
    /** Must survive: not a cache, and a cache outside the root `dist/` (a package's own, which a clean build clears). */
    const kept = ['dist/notes.txt', `${packageDirs()[0]}/dist/tsconfig.tsbuildinfo`];
    for (const path of kept) write(root, path, 'keep');

    assert.deepEqual(typecheckCaches(root), planted);
    const cleared = clearTypecheckCaches(root);
    assert.equal(cleared.length, configs.length + 1);
    assert.deepEqual(cleared, planted);
    assert.deepEqual(typecheckCaches(root), []);
    for (const path of kept) assert.equal(existsSync(root + path), true, `${path} was deleted`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the type-check clears its caches before its first pass', () => {
  const source = readFileSync(ROOT + 'scripts/typecheck.mjs', 'utf8');
  const clears = source.indexOf('clearTypecheckCaches()');
  const runs = source.indexOf("execFileSync(...npmCommand('npx', ['tsc'");
  assert.ok(clears > 0, 'typecheck.mjs never calls clearTypecheckCaches()');
  assert.ok(runs > 0, 'the tsc call this guard looks for moved: update the guard');
  assert.ok(clears < runs, 'typecheck.mjs clears its caches after a pass has run');
});
