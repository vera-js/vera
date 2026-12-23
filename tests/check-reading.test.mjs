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
import { packageFiles } from '../scripts/packages.mjs';
import { copiesOf } from '../packages/check/src/lockfile.ts';
import { extendSeeds } from './fuzz-seeds.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

/** One window for every page: a window a page kept them all in memory until the test ended. */
const parser = new (new JSDOM('').window.DOMParser)();
/** What a parser holds, a template's content included, as `tagsOf` lists it. */
const parsed = (page, document = parser.parseFromString(page, 'text/html')) => {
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
  walk(document, false);
  return found;
};
const scanned = (page) =>
  tagsOf(page).filter(({ name }) => name === 'script' || name.includes('-') || name === 'template')
    .map(({ name, inert, attributes, text }) => ({ name, inert, attributes: Object.fromEntries(attributes), ...(name === 'script' ? { text } : {}) }));

test('on every page of ours it finds what a real parser finds', () => {
  const pages = [...globSync(['examples/**/*.html', 'tests/**/*.html', 'bench/**/*.html'], { cwd: root, exclude: (path) => /node_modules|dist/.test(String(path)) }), ...packageFiles('examples/**/*.html')];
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
  ['an empty value', '<x-a b=><script src="x"></script></x-a><x-c d= e=f/></x-c>'],
  ['a self-closed script in an svg', '<svg><script href="a.js"/></svg><x-a></x-a>'],
  ['a self-closed title and style in an svg', '<svg><title/><style/></svg><x-a></x-a><script>a</script>'],
  ['an unquoted slash that closes nothing', '<svg><title a=b/><title><x-b></title></title><x-c/></svg><x-a></x-a>'],
  ['HTML inside a foreignObject', '<svg><foreignObject><script>"<x-b>"</script><title><x-c></title></foreignObject><script/></svg><x-a></x-a>'],
  ['an svg that a div ends', '<svg><g><div></div><script>"<x-b>"</script><x-a></x-a>'],
  ['CDATA', '<svg><![CDATA[<x-b>]]></svg><![CDATA[ > <x-c></x-c> ]]><x-a></x-a>'],
  ['a script inside a script\'s comment', '<script><!-- <script>"<x-a>"</script> <x-b> --></script><x-c></x-c>'],
  ['a script\'s comment with no script in it', '<script><!-- <x-a> </script><x-b></x-b><script><!--><script></script><x-c></x-c>'],
  ['plaintext', '<x-a></x-a><plaintext><x-b></x-b></plaintext><x-c></x-c>'],
  ['a doctype and an odd end tag', '<!doctype html><?php x ?></ p><x-a></x-a>'],
])
  test(`it reads ${what} as a parser does`, () => {
    const want = parsed(page);
    assert.ok(want.length > 0, 'CONTROL: the parser found something');
    assert.deepEqual(scanned(page), want);
  });

/** Pieces a scanner goes wrong on, in any order. An `<svg>` is whole: one its parent's end tag closes is not modeled. */
const PIECES = ['<x-a>', '</x-a>', '<X-B c="d>" e>', "<x-c d='<x-a>'/>", '<x-d e=f/>', '<x-e f=>', '<x-f = g>', '<x-g a=1 A=2 b = "3">', '<!--', '-->', '<!-->', '--!>', '<!-- <x-a> -->',
  '<script>', '</script>', '<script src=a></script>', '<script/>', '</script >', '<scripty>', '<title>', '</title>', '<style>', '</style>', '<textarea>', '</textarea>', '<template>', '</template>',
  '<p>', '</p>', '<div>', '</div>', '<', '</', '</ x>', '<!x>', '<?x>', '<3', '>', '"', "'", '=', ' ', '\n', 'a',
  '<svg><script/></svg>', '<svg><title/><x-a/></svg>', '<svg><title><x-b></x-b></title></svg>', '<svg><title a=b/><title><x-b></title></title></svg>', '<svg><style><x-c/></style></svg>', '<svg><![CDATA[<x-a>]]></svg>', '<math><mi><x-d></x-d></mi></math>'];

test('random pages of those pieces read as a parser reads them', () => {
  const seeds = extendSeeds([3, 17, 71, 404]);
  let holding = 0;
  for (const seed of seeds) {
    let state = seed;
    const next = (below) => ((state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff) >>> 8) % below;
    for (let i = 0; i < 400; i++) {
      const page = Array.from({ length: 1 + next(12) }, () => PIECES[next(PIECES.length)]).join('');
      const want = parsed(page);
      if (want.length > 0) holding++;
      assert.deepEqual(scanned(page), want, `seed ${seed}, page ${i}: ${page}`);
    }
  }
  assert.ok(holding >= seeds.length * 200, `CONTROL: ${holding} pages held something`);
});

test('a quote that never closes takes the rest of the page, as in a parser', () => {
  const page = '<x-z></x-z><x-a b="c d> <script src=x></script><x-b></x-b>';
  assert.deepEqual(scanned(page), parsed(page));
  assert.deepEqual(scanned(page).map(({ name }) => name), ['x-z']);
});

test('a noscript is text, as it is where scripts run', () => {
  const page = '<noscript><x-a></x-a><script src="a"></script></noscript><x-b></x-b>';
  const want = parsed(page, new JSDOM(page, { runScripts: 'dangerously' }).window.document);
  assert.notDeepEqual(want, parsed(page), 'CONTROL: with scripts off it reads otherwise');
  assert.deepEqual(scanned(page), want);
  assert.deepEqual(want.map(({ name }) => name), ['x-b']);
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
  assert.deepEqual(copiesOf(name, lock({ ...one, 'node_modules/core-old': { name, version: '0.4.0' } })).map(({ path }) => path), ['node_modules/@verajs/core', 'node_modules/core-old'], 'an alias is a copy');
  assert.deepEqual(copiesOf(name, lock({ 'node_modules/@verajs/core': { name: 'another', version: '1.0.0' } })), [], 'and another package under our name is none');
  assert.deepEqual(copiesOf(name, readFileSync(`${root}package-lock.json`, 'utf8')), [], 'our own: core is a link');
  for (const other of ['', '{', 'null', '{"lockfileVersion":1,"dependencies":{}}']) assert.equal(copiesOf(name, other), null, 'not read is not "none"');
});
