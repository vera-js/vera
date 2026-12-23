/**
 * The rules of `scripts/check-published-bytes.mjs`, apart from its top level so `tests/published-bytes.test.mjs` can hold
 * them to made-up packages, with no network.
 */
import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { setTimeout as sleep } from 'node:timers/promises';
import { posix } from './fs-path.mjs';
import { TRIES } from './publisher-verdict.mjs';

const BLOCK = 512;
const text = (bytes) => bytes.toString('utf8').replace(/\0[\s\S]*$/, '');

/**
 * The files of a package tarball, by path inside the package. npm writes plain ustar entries and, for a path or a value
 * ustar cannot hold, a pax header before the entry; anything else that names a file is refused rather than skipped, so
 * a file this cannot read is never a file that was not there.
 *
 * @param {Buffer} tgz
 * @returns {Map<string, Buffer>}
 */
export const filesOf = (tgz) => {
  const tar = gunzipSync(tgz);
  const files = new Map();
  let long;
  for (let at = 0; at + BLOCK <= tar.length && tar[at] !== 0; ) {
    const field = (from, length) => text(tar.subarray(at + from, at + from + length));
    const size = Number.parseInt(field(124, 12).trim(), 8);
    const type = field(156, 1) || '0';
    const body = tar.subarray(at + BLOCK, at + BLOCK + size);
    if (type === 'x') long = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1];
    else if (type === '0') {
      const prefix = field(345, 155);
      const path = long ?? (prefix ? `${prefix}/${field(0, 100)}` : field(0, 100));
      files.set(path.slice(path.indexOf('/') + 1), Buffer.from(body));
      long = undefined;
    } else if (type !== '5' && type !== 'g') throw new Error(`a tarball entry of type ${JSON.stringify(type)}, which this does not read`);
    at += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  return files;
};

/** A published tarball's bytes, checked against the integrity the registry gives for it; three tries, as `readRecord`. */
export const fetchTarball = async ({ tarball, integrity }, { fetch = globalThis.fetch, wait = sleep, timeoutMs = 30_000 } = {}) => {
  let last;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    if (attempt > 1) await wait(500 * (attempt - 1));
    try {
      const response = await fetch(tarball, { signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`the registry answered ${response.status} for ${tarball}`);
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (`sha512-${createHash('sha512').update(bytes).digest('base64')}` !== integrity) throw new Error(`${tarball} is not the bytes its integrity names`);
      return bytes;
    } catch (error) {
      last = error;
    }
  }
  throw new Error(`${last instanceof Error ? last.message : String(last)} (${TRIES} tries)`);
};

/**
 * The production files among `paths`: every `.min.js`, or, for a package that ships none (the server, compiled file by
 * file), every script of its `dist/` outside `dist/development/`.
 *
 * @param {Iterable<string>} paths
 * @returns {string[]}
 */
export const productionFiles = (paths) => {
  const scripts = [...paths].filter((path) => /^dist\/.*\.[cm]?js$/.test(path) && !path.startsWith('dist/development/'));
  const min = scripts.filter((path) => path.endsWith('.min.js'));
  return (min.length ? min : scripts).sort();
};

/** The files of a built package directory under `dist/`, by path inside the package. */
export const builtFiles = (dir) =>
  new Map(globSync('dist/**/*.*js', { cwd: dir }).map((file) => [posix(file), readFileSync(join(dir, file))]));

/** What differs between the published files and the built ones, one line each; empty when the production files are equal. */
export const differences = (published, built, shipped = () => true) => {
  const there = productionFiles(published.keys());
  const here = productionFiles([...built.keys()].filter(shipped));
  return [
    ...there.filter((path) => !here.includes(path)).map((path) => `${path} is on npm and not built here`),
    ...here.filter((path) => !there.includes(path)).map((path) => `${path} is built here and not on npm`),
    ...there.filter((path) => here.includes(path) && !published.get(path).equals(built.get(path))).map((path) => `${path} differs`),
  ];
};

/** What a manifest's `files` keeps out of the package: its `!` entries, each a plain path. */
export const shippedBy = (files = []) => {
  const out = new Set(files.filter((each) => each.startsWith('!')).map((each) => each.slice(1)));
  return (path) => !out.has(path);
};

/** The packages the waiting changesets name, read from each one's front matter. */
export const namedByChangesets = (sources) =>
  new Set(sources.flatMap((source) => [...(/^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? '').matchAll(/^\s*["']?(@?[\w./-]+)["']?\s*:\s*(?:patch|minor|major)\s*$/gm)].map(([, name]) => name)));

/**
 * The verdict for one package whose version is on npm: `same`, `waiting` (it differs, and a changeset names it) or `red`.
 *
 * @param {string} name
 * @param {string} version
 * @param {string[]} differing What `differences` said
 * @param {ReadonlySet<string>} named
 * @returns {{ verdict: 'same' | 'waiting' | 'red', why: string }}
 */
export const bytesVerdict = (name, version, differing, named) => {
  if (differing.length === 0) return { verdict: 'same', why: `${name}@${version} builds the bytes npm has` };
  if (named.has(name)) return { verdict: 'waiting', why: `${name}: changed since ${version}, and a changeset names it` };
  return { verdict: 'red', why: `${name}: this tree does not build what ${version} is on npm, and no changeset names it (npx changeset):\n    ${differing.join('\n    ')}` };
};
