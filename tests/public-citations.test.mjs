/**
 * **Every markdown file a public file cites is a public file.** A citation that resolves nowhere in this repository says
 * nothing to its reader: it names a file that was moved or removed, or one that was never public. The check is phrased
 * on the public tree alone, so it reads the same in a checkout that has nothing else beside it (CI) as on a machine that
 * does.
 *
 * A citation is a `*.md` path in a source file's comments (read by the shared full parse, so strings, where tests keep
 * fixture names, are never read) or in a markdown file's text. It resolves relative to the citing file, then
 * from the repository root, then as the tail of exactly one public path (a bare `README.md` that several directories
 * hold is ambiguous, so it does not resolve). A URL is not a path. Named exemptions, each with its reason, are below; an
 * allowance for a single citation is by exact file and text, and one whose citation is gone fails the suite.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';
import { comments } from './source-comments.mjs';

/**
 * Files whose citations are not held, by name:
 * - `CLAUDE.md`: the agents' instruction file, the one place allowed to point at material outside this repository;
 * - each package's changelog: release history, which names files as they were when it was written.
 */
const EXEMPT = (file) => file === 'CLAUDE.md' || posix.basename(file) === 'CHANGELOG.md';
/** Source files, read for their comments only; markdown, read whole. */
const SOURCE = /\.(?:mjs|cjs|js|ts|tsx|jsx)$/;
const MARKDOWN = /\.md$/;
/** The text a file's citations are read from, its line numbers kept: a source file's comments, blanked elsewhere. */
const readable = (file, text) => {
  if (MARKDOWN.test(file)) return text;
  const out = text.replace(/[^\n]/g, ' ').split('');
  for (const c of comments(text, file)) for (let i = c.pos; i < c.end; i++) out[i] = text[i];
  return out.join('');
};
/** A path ending in `.md`, not inside a longer word or a URL (the lookbehind refuses `/`, `:` and word characters). */
const CITE = /(?<![\w/:.@-])((?:\.{1,2}\/)*[A-Za-z0-9_][A-Za-z0-9_./-]*\.md)(?![\w/-])/g;
/** The corpus floor, about 80% of what the tree held when it was set: a scan that read nothing cannot pass. */
const FLOOR_FILES = 2200;
const FLOOR_CITES = 200;
/** `file|citation`, each read before it was let in, with its reason. */
const ALLOWED = new Set([
  /** A file name used as an example of two names that differ only in case, not a citation. */
  'packages/components/tree/README.md|readme.md',
]);

/** Every citation in `text`, with the 1-based line it is on. */
export const citationsIn = (text) => {
  const out = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    for (const m of lines[i].matchAll(CITE)) {
      const before = lines[i].slice(0, m.index);
      if (/[a-z][a-z0-9+.-]*:\/\/\S*$/i.test(before)) continue;
      out.push({ line: i + 1, cite: m[1] });
    }
  }
  return out;
};

/** Whether `cite`, written in `file`, names one of `files` (a Set of repository paths). */
export const resolves = (cite, file, files, byTail) => {
  const own = posix.normalize(posix.join(posix.dirname(file), cite));
  if (files.has(own)) return true;
  const root = posix.normalize(cite.replace(/^(?:\.\/)+/, ''));
  if (files.has(root)) return true;
  return byTail(root) === 1;
};

const tailCounter = (files) => {
  const counts = new Map();
  for (const f of files) {
    const parts = f.split('/');
    for (let k = 0; k < parts.length; k++) {
      const tail = parts.slice(k).join('/');
      counts.set(tail, (counts.get(tail) ?? 0) + 1);
    }
  }
  return (tail) => counts.get(tail) ?? 0;
};

test('CONTROL: a private sheet, a missing doc and an ambiguous bare name are unresolved; a public doc, a relative path and a URL are fine', () => {
  const files = new Set(['docs/BROWSER-LEDGER.md', 'packages/a/README.md', 'packages/b/README.md', 'packages/a/src/x.ts', 'docs/features/size.md']);
  const byTail = tailCounter(files);
  const text = [
    '/** the layer (sheets/some-sheet.md) */',
    ' * see docs/NOPE.md and README.md',
    ' * the ledger, docs/BROWSER-LEDGER.md, and ../README.md and features/size.md',
    ' * https://example.com/x/y.md stays a link',
  ].join('\n');
  const found = citationsIn(text).map(({ cite }) => [cite, resolves(cite, 'packages/a/src/x.ts', files, byTail)]);
  assert.deepEqual(found, [
    ['sheets/some-sheet.md', false],
    ['docs/NOPE.md', false],
    ['README.md', false],
    ['docs/BROWSER-LEDGER.md', true],
    ['../README.md', true],
    ['features/size.md', true],
  ]);
});

test('every *.md a public file cites resolves to a public file, and every allowance is still needed', () => {
  const files = execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean);
  const set = new Set(files);
  const byTail = tailCounter(files);
  const bad = [];
  const used = new Set();
  let read = 0;
  let cites = 0;
  for (const file of files) {
    if (!(SOURCE.test(file) || MARKDOWN.test(file)) || EXEMPT(file)) continue;
    read++;
    for (const { line, cite } of citationsIn(readable(file, readFileSync(file, 'utf8')))) {
      cites++;
      if (resolves(cite, file, set, byTail)) continue;
      const key = `${file}|${cite}`;
      if (ALLOWED.has(key)) used.add(key);
      else bad.push(`${file}:${line} cites ${cite}, which is no public file`);
    }
  }
  /** A floor on the corpus, so a scan that read nothing cannot pass (2727 files and 246 citations on 2026-12-19). */
  assert.ok(read >= FLOOR_FILES && cites >= FLOOR_CITES, `read ${read} files and ${cites} citations: the scan is not reading the tree`);
  assert.deepEqual(bad, [], `${bad.length} citations name no public file: state the substance instead, or fix the path`);
  assert.deepEqual([...ALLOWED].filter((k) => !used.has(k)), [], 'an allowance whose citation is gone: remove it');
});
