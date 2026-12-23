/**
 * **The codes a release printed and the tables no longer hold**, written to `scripts/retired-diagnostics.json` with the
 * words they last had. A released bundle links to `verajs.dev/e/<code>` for good, so its page must outlive the code
 * (`scripts/error-pages.mjs` reads this file beside the tables).
 *
 *   node scripts/retired-diagnostics.mjs     # after a code is removed or renamed
 *
 * It is read from the release tags alone, never kept by hand: each tag's own package and the shared table it inlines.
 * `tests/retired-diagnostics.test.mjs` holds the file to it. A code never released leaves nothing behind.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { comparable, fsPath } from './fs-path.mjs';
import { packageDirs, packageFiles, ROOT } from './packages.mjs';

export const RETIRED = 'scripts/retired-diagnostics.json';
const SHARED = 'packages/shared-utils';

const git = (args, input) => execFileSync('git', args, { cwd: ROOT, input, maxBuffer: 2 ** 30 });

/** The files `names` (each `<tag>:<path>`) as text, or undefined for one that is not there. One git process for all. */
const readAll = (names) => {
  const answer = git(['cat-file', '--batch'], `${names.join('\n')}\n`);
  let at = 0;
  return names.map(() => {
    const end = answer.indexOf('\n', at);
    const head = answer.toString('utf8', at, end);
    at = end + 1;
    if (head.endsWith(' missing')) return undefined;
    const size = Number(head.slice(head.lastIndexOf(' ') + 1));
    const text = answer.toString('utf8', at, at + size);
    at += size + 1;
    return text;
  });
};

/**
 * @typedef {{ name: string, shared: boolean, last: string, entries: import('./diagnostic-entries.mjs').Entry[] }} Retired
 *   `last`: the newest release that held it: the package's version, or for a shared code the release's whole tag
 * @param {(code: string) => boolean} [kept] Which of today's codes count as still there
 * @returns {{ read: number, retired: Retired[] }} How many released tables were read, and what is gone from today's
 */
export const readRetired = (kept = () => true) => {
  const nameOf = (dir) => JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8')).name;
  const folders = new Map(packageDirs().map((dir) => [nameOf(dir), dir]));
  const sharedName = nameOf(SHARED);
  const current = new Set(packageFiles('diagnostics.json').flatMap((file) => JSON.parse(readFileSync(ROOT + file, 'utf8')).entries.map(({ code }) => code)).filter(kept));
  /** Oldest first, so the newest release that held a code is the one kept. */
  const releases = git(['tag', '--list', '@*', '--sort=creatordate']).toString().split('\n').filter(Boolean)
    .map((tag) => ({ tag, name: tag.slice(0, tag.lastIndexOf('@')) }));
  /** A package since renamed or withdrawn has no folder today, and its releases are still installed. */
  for (const { tag, name } of releases)
    if (!folders.has(name)) folders.set(name, git(['grep', '-lF', `"name": "${name}"`, tag, '--', '*package.json']).toString().split('\n')[0].slice(tag.length + 1, -'/package.json'.length));
  const asked = releases.flatMap(({ tag, name }) => [folders.get(name), SHARED].map((dir) => ({ tag, name: dir === SHARED ? sharedName : name, shared: dir === SHARED, file: `${tag}:${dir}/diagnostics.json` })));
  const texts = readAll(asked.map(({ file }) => file));
  const gone = new Map();
  asked.forEach(({ tag, name, shared }, i) => {
    for (const entry of texts[i] === undefined ? [] : JSON.parse(texts[i]).entries)
      if (!current.has(entry.code)) gone.set(entry.code, { name, shared, last: shared ? tag : tag.slice(name.length + 1), entries: [entry] });
  });
  return { read: texts.filter((text) => text !== undefined).length, retired: [...gone.values()].sort((a, b) => (a.entries[0].code < b.entries[0].code ? -1 : 1)) };
};

export const textOf = (retired) => `${JSON.stringify(retired, null, 2)}\n`;

if (comparable(fsPath(import.meta.url)) === comparable(process.argv[1] ?? '')) {
  const { read, retired } = readRetired();
  if (read === 0) throw new Error('no released table was read: fetch the release tags (git fetch --tags)');
  writeFileSync(ROOT + RETIRED, textOf(retired));
  console.log(`${RETIRED}: ${retired.length} retired codes, from ${read} released tables`);
}
