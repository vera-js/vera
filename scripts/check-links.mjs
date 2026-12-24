#!/usr/bin/env node
/**
 * **Every relative link in the public docs resolves on this branch** (R6, 2026-11-12). A README can link a file that
 * exists on one line of history and not on another (core's README links docs/BROWSER-LEDGER.md, which a branch cut
 * before the ledger lacks), and nothing renders a broken relative link as an error. Run at each release checkpoint
 * (docs/RELEASING.md), not in every gate: a branch may legitimately wait on a merge to resolve one.
 *
 *   node scripts/check-links.mjs              every README.md, docs/**\/*.md and llms.txt; exit 1 on a broken link
 *   node scripts/check-links.mjs --self-check the control: a planted broken link is found, a good one is not
 *
 * Read: markdown links and images `[text](target)` whose target is not a URL (`http:`, `https:`, `mailto:`) or a bare
 * anchor; the `#fragment` and `?query` are dropped, and the path resolves from the linking file's directory. A page of the docs
 * site writes the site's own addresses, `/docs/components/card`: each is the page of that name below its content, or the `_index.md` of a folder of that name.
 */
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packageFiles } from './packages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const LINK = /!?\[[^\]\n]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;

const SITE = join(root, 'docs/site/content');
/** Whether a link's path is there: from the file, or, for an address of the docs site in one of its pages, as a page of it. */
const isThere = (path, file) => {
  if (!path.startsWith('/') || !file.startsWith(SITE + sep)) return existsSync(resolve(dirname(file), path));
  const page = join(SITE, path.replace(/\/$/, ''));
  return existsSync(`${page}.md`) || existsSync(join(page, '_index.md'));
};

/** The broken relative links in `text`, a file at `file` (absolute): each `{ line, target }`. */
export const broken = (text, file) => {
  const out = [];
  /** Code shows syntax, not links: a fence's lines are skipped, and what stands between backticks in a line. */
  let fenced = false;
  text.split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    for (const m of line.replace(/(`+)(?!`).*?(?<!`)\1(?!`)/g, '').matchAll(LINK)) {
      const target = m[1];
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) continue;
      const path = target.split('#')[0].split('?')[0];
      if (path && !isThere(decodeURIComponent(path), file)) out.push({ line: i + 1, target });
    }
  });
  return out;
};

if (process.argv.includes('--self-check')) {
  const here = join(root, 'README.md');
  const sample = '[good](./package.json) [web](https://example.com) [anchor](#top)\n[bad](./no-such-file.md) [`named by code`](./nor-this.md)\n```\n[in code](./also-missing.md)\n```\n`[in a line](address)` and ``[two `ticks`](address)``\n';
  const found = broken(sample, here).map((b) => b.target);
  const pages = broken('[page](/docs/components/card#top) [folder](/docs/components) [slash](/docs/)\n[bad](/docs/components/no-such-page)\n', join(SITE, '_index.md')).map((b) => b.target);
  const outside = broken('[an address of the site](/docs/components/card)\n', here).length;
  const ok = found.join() === './no-such-file.md,./nor-this.md' && pages.join() === '/docs/components/no-such-page' && outside === 1;
  console.log(`self-check: ${ok ? 'the planted broken links FOUND, the good ones and those in code not' : `WRONG: ${JSON.stringify({ found, pages, outside })}`}`);
  process.exit(ok ? 0 : 1);
}

const files = [
  ...globSync('README.md', { cwd: root }),
  ...packageFiles('README.md'),
  ...globSync('docs/**/*.md', { cwd: root }),
  ...globSync('llms.txt', { cwd: root }),
];
let count = 0;
for (const rel of files) {
  const file = join(root, rel);
  for (const b of broken(readFileSync(file, 'utf8'), file)) {
    count++;
    console.log(`${rel}:${b.line}  ${b.target}`);
  }
}
console.log(`check-links: ${files.length} files, ${count} broken relative link(s)`);
process.exitCode = count ? 1 : 0;
