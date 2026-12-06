/**
 * **The type-check's own caches, found and cleared before every pass.**
 *
 * The root `tsconfig.json` sets `composite`, which turns on `incremental`, and every package config extends it. So each
 * `tsc --noEmit -p <config>` still writes a `.tsbuildinfo` under the ROOT `dist/` (the root config's `outDir`, which a
 * package config inherits unresolved against its own directory): `dist/tsconfig.tsbuildinfo` for the root pass and
 * `dist/<package>/tsconfig.tsbuildinfo` for each package. The next pass reuses the diagnostics stored there for files
 * it thinks unchanged. A clean build clears each package's `dist/` and `.wireit`, never the root `dist/`, so in a
 * reused tree the gate's type-check read the last run's verdicts. Measured 2026-12-06 on TypeScript 6.0.3 with
 * `@types/node` 26.2.0, in one built tree: with a cache left by an earlier run, the root pass read red on a file that
 * reads green from nothing, and green on one that reads red from nothing; this script, clearing first, read both right.
 *
 * **Cost: every pass runs cold.** The whole type-check took 62 and 64 s on warm caches and 173 and 171 s cleared (the
 * fanless MacBook Air, thermal pressure 0 before each run, alternating). A warm reading is not a reading, so the time is
 * the price of a type-check that can fail.
 */
import { globSync, rmSync } from 'node:fs';
import { posix } from './fs-path.mjs';
import { ROOT } from './packages.mjs';

/**
 * Every `.tsbuildinfo` under the root `dist/`, relative to the root, with forward slashes, sorted.
 *
 * @param {string} [root] Repository root (absolute, trailing slash); defaults to this repo's
 * @returns {string[]}
 */
export const typecheckCaches = (root = ROOT) =>
  globSync('dist/**/*.tsbuildinfo', { cwd: root })
    .map(posix)
    .sort();

/**
 * Deletes every cache `typecheckCaches` finds and returns what it deleted, so a caller can print the count.
 *
 * @param {string} [root] Repository root (absolute, trailing slash); defaults to this repo's
 * @returns {string[]}
 */
export const clearTypecheckCaches = (root = ROOT) => {
  const found = typecheckCaches(root);
  for (const path of found) rmSync(root + path, { force: true });
  return found;
};
