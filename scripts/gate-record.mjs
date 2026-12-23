/**
 * **What the last green gate of this checkout passed: its commit, and the built bytes it left.** `scripts/gate.mjs`
 * writes it, `scripts/first-publish.mjs` reads it, because a first publish is made by hand from this tree and cannot be
 * taken back: the bytes it sends must be the ones a gate passed, not what a later build left in `dist/`.
 *
 * It lives in the checkout's own git directory: never committed, and each worktree has its own. A gate that began or
 * ended on a changed tree, or on another commit than it began on, records nothing. A red gate removes the record.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { globSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { packageDirs } from './packages.mjs';
import { posix } from './fs-path.mjs';

const git = (root, ...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();

/** Where the record of the checkout at `root` is kept. */
export const recordPath = (root) => resolve(root, git(root, 'rev-parse', '--git-dir'), 'vera-gate.json');

/** The commit a clean checkout is on, or null when a file is changed, staged or untracked. */
export const cleanHead = (root) => (git(root, 'status', '--porcelain') === '' ? git(root, 'rev-parse', 'HEAD') : null);

/** One sha256 over a package's built files, names and bytes, source maps included; null when it has none. */
export const builtDigest = (dir) => {
  const files = globSync('dist/**/*', { cwd: dir, withFileTypes: true }).filter((each) => each.isFile())
    .map((each) => posix(join(each.parentPath, each.name))).sort();
  if (files.length === 0) return null;
  const hash = createHash('sha256');
  for (const file of files) hash.update(`${file.slice(posix(dir).length)}\0`).update(createHash('sha256').update(readFileSync(file)).digest());
  return hash.digest('hex');
};

/** Writes the record of a green gate that began on `began` (`cleanHead` then), and returns its commit; null when it records nothing. */
export const recordGreen = (root, began) => {
  if (began === null || cleanHead(root) !== began) return null;
  const built = Object.fromEntries(packageDirs(join(root, '/')).map((dir) => [dir, builtDigest(join(root, dir))]));
  writeFileSync(recordPath(root), `${JSON.stringify({ commit: began, at: new Date().toISOString(), built }, null, 2)}\n`);
  return began;
};

export const clearRecord = (root) => rmSync(recordPath(root), { force: true });

/** The record, or null when no gate has passed here since the last red one. */
export const readGate = (root) => {
  try {
    return JSON.parse(readFileSync(recordPath(root), 'utf8'));
  } catch {
    return null;
  }
};
