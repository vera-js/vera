/**
 * **Whether a change may take the shorter check** (`scripts/patterns-gate.mjs`), read from git and never from a person's word:
 * every commit since `origin/main`, fetched now, touches `packages/patterns/` alone, and the tree's built packages are the ones a
 * full gate passed. One doubt is a refusal, and the full gate is the answer to it.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { builtDigest, readGate } from './gate-record.mjs';
import { packageDirs } from './packages.mjs';
import { POINTER } from '../tests/private-pointers.mjs';

export const FOLDER = 'packages/patterns/';
const TRAILER = /co-authored-by|generated (?:with|by)|\u{1F916}/iu;

const git = (root, ...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 ** 28 });
const lines = (text, cut = '\n') => text.split(cut).map((line) => line.trim()).filter(Boolean);
const versionOf = (path) => /^packages\/patterns\/([^/]+\/[^/]+)\//.exec(path)?.[1];

/**
 * Why this checkout may not take it, one line each (`refusals`, empty when it may), and the versions the change adds (`ids`);
 * `shared` when it touches a file they all stand on, so all of them are run.
 *
 * @param {string} root The checkout
 * @param {{ fetch?: () => unknown, dirs?: string[] }} [given] `dirs` are the packages whose built files are compared
 */
export const scopeOf = (root, { fetch = () => git(root, 'fetch', '--quiet', 'origin', 'main'), dirs = packageDirs(join(root, '/')) } = {}) => {
  const refusals = [];
  const none = { refusals, ids: [], shared: false };
  const changes = lines(git(root, 'status', '--porcelain'));
  if (changes.length > 0) refusals.push(`the tree has changes that are in no commit: ${changes.join(', ')}`);
  try {
    fetch();
  } catch (error) {
    refusals.push(`origin/main could not be fetched (${lines(String(error.stderr || error.message))[0]}), so what changed since is not known`);
    return none;
  }
  try {
    git(root, 'merge-base', '--is-ancestor', 'origin/main', 'HEAD');
  } catch {
    refusals.push('origin/main has commits HEAD does not: rebase first');
    return none;
  }
  const range = 'origin/main..HEAD';
  if (lines(git(root, 'rev-list', range)).length === 0) refusals.push('there is no commit since origin/main: nothing to check');

  /** Each commit's own paths, not the sum's alone: a file changed and changed back was still in a commit. A rename is both its paths. */
  const paths = new Set(git(root, 'log', '-m', '--no-renames', '--name-only', '--format=', '-z', range).split('\0').map((path) => path.trim()).filter(Boolean));
  const outside = [...paths].filter((path) => !path.startsWith(FOLDER));
  if (outside.length > 0) refusals.push(`outside ${FOLDER}: ${outside.slice(0, 5).join(', ')}${outside.length > 5 ? ` and ${outside.length - 5} more` : ''}: the full gate`);
  for (const entry of git(root, 'ls-tree', '-r', '-z', 'HEAD', FOLDER).split('\0').filter(Boolean)) if (!entry.startsWith('100644 ')) refusals.push(`${entry.split('\t')[1]} is not a plain file (mode ${entry.slice(0, 6)})`);

  /** A version main has is one somebody may have copied. */
  const out = new Set(lines(git(root, 'ls-tree', '-r', '--name-only', '-z', 'origin/main', FOLDER), '\0').map(versionOf));
  const touched = new Set([...paths].map(versionOf).filter(Boolean));
  for (const id of touched) if (out.has(id)) refusals.push(`${id} is out already and does not change: a mend is the next version`);

  /** One author: whoever wrote what main ends on. */
  const author = git(root, 'log', '-1', '--format=%an <%ae>', 'origin/main').trim();
  for (const commit of git(root, 'log', '--format=%h%x01%an <%ae>%x01%B%x00', range).split('\0').map((one) => one.trim()).filter(Boolean)) {
    const [hash, by, message] = commit.split('\u0001');
    if (by !== author) refusals.push(`${hash} is by another author than main's last commit`);
    if (TRAILER.test(message)) refusals.push(`${hash}'s message holds a trailer or a "Generated with" line`);
    const pointer = message.match(POINTER)?.[0];
    if (pointer !== undefined) refusals.push(`${hash}'s message holds a private pointer: ${pointer}`);
  }

  const gate = readGate(root);
  if (gate === null) refusals.push('no green full gate is recorded in this checkout, so what its built files are is not known');
  else {
    let since = null;
    try {
      git(root, 'merge-base', '--is-ancestor', gate.commit, 'HEAD');
      since = lines(git(root, 'diff', '--no-renames', '--name-only', '-z', gate.commit, 'HEAD'), '\0').filter((path) => !path.startsWith(FOLDER));
    } catch {
      refusals.push(`the last green gate here was on ${gate.commit.slice(0, 9)}, which HEAD does not stand on`);
    }
    if (since !== null && since.length > 0) refusals.push(`${since.length} file(s) outside ${FOLDER} changed since the last green gate here: ${since.slice(0, 3).join(', ')}`);
    for (const dir of dirs) if (builtDigest(join(root, dir)) !== (gate.built[dir] ?? null)) refusals.push(`${dir}: its dist/ is not the one the gate passed`);
  }
  const there = new Set(lines(git(root, 'ls-tree', '-r', '--name-only', '-z', 'HEAD', FOLDER), '\0').map(versionOf));
  return { refusals, ids: [...touched].filter((id) => there.has(id)).sort(), shared: paths.has(`${FOLDER}index.html`) };
};
