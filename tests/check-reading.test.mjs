/**
 * **What `@verajs/check` reads a page and a lockfile as.** The page reader is held to a real parser: on every page of ours it must
 * find the scripts, import maps and custom tags jsdom finds, with the same text and attributes.
 */
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { placeOf, tagsOf } from '../packages/check/src/html.ts';
import { copiesOf } from '../packages/check/src/lockfile.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

/** What a parser holds, a template's content included, as `tagsOf` lists it. */
const parsed = (page) => {
  const found = [];
  const walk = (node, inert) => {
    for (const element of node.children) {
      const name = element.localName;
      if (name === 'script' || name.includes('-') || name === 'template')
        found.push({ name, inert, attributes: Object.fromEntries([...element.attributes].map((a) => [a.name, a.value])), ...(name === 'script' ? { text: element.textContent } : {}) });
      walk(element, inert);
      if (name === 'template') walk(element.content, true);
    }
  };
  walk(new JSDOM(page).window.document, false);
  return found;
};
const scanned = (page) =>
  tagsOf(page).filter(({ name }) => name === 'script' || name.includes('-') || name === 'template')
    .map(({ name, inert, attributes, text }) => ({ name, inert, attributes: Object.fromEntries(attributes), ...(name === 'script' ? { text } : {}) }));

test('on every page of ours it finds what a real parser finds', () => {
  const pages = globSync(['examples/**/*.html', 'tests/**/*.html', 'bench/**/*.html', 'packages/*/examples/**/*.html'], { cwd: root, exclude: (path) => /node_modules|dist/.test(String(path)) });
  assert.ok(pages.length >= 20, `CONTROL: ${pages.length} pages were read`);
  let scripts = 0;
  for (const path of pages) {
    const page = readFileSync(root + path, 'utf8').replaceAll('\r\n', '\n');
    const want = parsed(page);
    scripts += want.filter(({ name }) => name === 'script').length;
    assert.deepEqual(scanned(page), want, path);
  }
  assert.ok(scripts >= 20, `CONTROL: they hold ${scripts} scripts`);
});

for (const [what, page] of [
  ['a comment', '<!-- <script src="no"></script> --><script src="yes"></script>'],
  ['an empty comment', '<!--><x-a></x-a><!---><x-b></x-b><!-- a --!><x-c></x-c>'],
  ['raw text', '<title><x-a></title><textarea><script></textarea><style>a::before{content:"<x-b>"}</style><x-c></x-c>'],
  ['a script holding a tag', '<script>const a = "<x-a>"; if (a </script/.length) b;</script><x-b></x-b>'],
  ['a quoted >', '<x-a title="a > b" other=\'<x-b>\'></x-a>'],
  ['names, spellings and repeats', '<X-A ID=One id=two DATA-b checked = yes c=a&amp;b&#38;c&#x26;d></X-A>'],
  ['a slash', '<x-a/><x-b a=b/ ></x-b><x-c a/b></x-c>'],
  ['a < that is text', '<p>1 < 2 <3</p><x-a></x-a>'],
  ['templates', '<template><x-a></x-a><template><x-b></x-b></template><x-c></x-c></template><x-d></x-d>'],
  ['a doctype and an odd end tag', '<!doctype html><?php x ?></ p><x-a></x-a>'],
])
  test(`it reads ${what} as a parser does`, () => {
    const want = parsed(page);
    assert.ok(want.length > 0, 'CONTROL: the parser found something');
    assert.deepEqual(scanned(page), want);
  });

test('a page cut short ends the list, and does not hang', () => {
  for (const page of ['<x-a', '<x-a b="', '<!-- ', '<script>', '<', '</', '<!']) assert.ok(tagsOf(`<x-z></x-z>${page}`).length <= 2, page);
});

test('a place is a line and a column from 1, and a script says where its text starts', () => {
  const page = '<p>\n  <script>let a;</script>';
  const [, script] = tagsOf(page);
  assert.deepEqual([placeOf(page, script.at), placeOf(page, script.textAt)], [{ line: 2, column: 3 }, { line: 2, column: 11 }]);
});

test('a lockfile lists the installed copies, never a workspace link', () => {
  const lock = (packages) => JSON.stringify({ lockfileVersion: 3, packages });
  const name = '@verajs/core';
  const one = { 'node_modules/@verajs/core': { version: '0.5.3' }, 'node_modules/@verajs/core-extra': { version: '1.0.0' } };
  assert.deepEqual(copiesOf(name, lock(one)), [{ path: 'node_modules/@verajs/core', version: '0.5.3' }]);
  assert.equal(copiesOf(name, lock({ ...one, 'node_modules/app/node_modules/@verajs/core': { version: '0.4.0' } })).length, 2);
  assert.deepEqual(copiesOf(name, lock({ 'node_modules/@verajs/core': { resolved: 'packages/core', link: true }, 'packages/core': { version: '0.5.3' } })), []);
  assert.deepEqual(copiesOf(name, readFileSync(`${root}package-lock.json`, 'utf8')), [], 'our own: core is a link');
  for (const other of ['', '{', 'null', '{"lockfileVersion":1,"dependencies":{}}']) assert.equal(copiesOf(name, other), null, 'not read is not "none"');
});
