/**
 * `static dependencies` as scripts/component-dependencies.mjs makes it: what a page loads for a tag, read out of what the tag's file imports. Each case is
 * a file written here, so what the maker must see, or refuse, is in it by itself. The kit files are held to it by both kit scripts' `--check`.
 * `static hydrationOptional` stands beside it only for code that was measured, and no kit file says an empty list.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../scripts/packages.mjs';
import { codeHash, dependenciesLine, dependenciesOf, directivePackages, OPTIONAL, WITHOUT_SCRIPT, withDependencies } from '../scripts/component-dependencies.mjs';

const dir = mkdtempSync(join(tmpdir(), 'vera-dependencies-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));
const beside = (name, text) => writeFileSync(join(dir, name), text);

const STYLES = `import { css } from '@verajs/styles';\nconsole.log(css);\n`;
const CASES = [
  ['core and styles', `import { define, effect } from '@verajs/core';\n${STYLES}console.log(define, effect);`, ['@verajs/core', '@verajs/styles']],
  ['a name that draws brings the renderer', `import { define, html } from '@verajs/core';\nconsole.log(define, html);`, ['@verajs/core', '@verajs/renderer']],
  ['so does one under another name', `import { svg as draw } from '@verajs/core';\nconsole.log(draw);`, ['@verajs/core', '@verajs/renderer']],
  ['a name that only holds "html" does not', `import { htmlish } from '@verajs/core';\nconsole.log(htmlish);`, ['@verajs/core']],
  ['core as a namespace may draw', `import * as vera from '@verajs/core';\nconsole.log(vera);`, ['@verajs/core', '@verajs/renderer']],
  ['core imported when it is asked for may draw', `console.log(import('@verajs/core'));`, ['@verajs/core', '@verajs/renderer']],
  ['an entry imported when it is asked for', `${STYLES}console.log(import('@verajs/renderer/keyed'));`, ['@verajs/renderer/keyed', '@verajs/styles']],
  ['an import for its effect alone', `import '@verajs/styles';`, ['@verajs/styles']],
  ['a re-export', `export { effect } from '@verajs/core';`, ['@verajs/core']],
  ['static is the tier', `import { html } from '@verajs/static';\nconsole.log(html);`, ['@verajs/static']],
  ['nothing of the page\'s', `console.log(1);`, []],
];
for (const [name, text, wanted] of CASES) test(name, async () => assert.deepEqual(await dependenciesOf(text, dir), wanted));

test('what a file beside it imports counts', async () => {
  beside('behavior.js', `import { html } from '@verajs/core';\nexport const draw = () => html;\nexport const later = () => import('@verajs/renderer/slots');`);
  assert.deepEqual(await dependenciesOf(`import { draw, later } from './behavior.js';\nconsole.log(draw, later);`, dir), ['@verajs/core', '@verajs/renderer', '@verajs/renderer/slots']);
});

test('two tiers are refused', () => assert.rejects(dependenciesOf(`import { a } from '@verajs/core';\nimport { b } from '@verajs/lite';\nconsole.log(a, b);`, dir), /needs @verajs\/core and @verajs\/lite/));

const ENGINE = ['@verajs/core', '@verajs/directives/reactivity'];
const MARKUP = [
  ['a path needs no expressions', '<p data-vd-text="user.name" data-vd-show="!closed">', ['interactions']],
  ['a sum does', '<b data-vd-on-click="{ n: n + 1 }">', ['expressions', 'interactions']],
  ['a comparison does', '<b data-vd-bind-aria-selected="tab == 1">', ['expressions', 'interactions']],
  ['a value the file fills in may be anything', '<b data-vd-text="${name}">', ['expressions', 'interactions']],
  ['state alone is the engine\'s', '<b data-vd-state="{ n: 0 }" data-vd-cloak>', []],
  ['each, a sensor and a query', '<b data-vd-each="rows"><i data-vd-size="box"></i><i data-vd-route="path">', ['each', 'query', 'sensors']],
  ['a fetch', "<b data-vd-fetch=\"{ url: '/a' }\">", ['remote']],
  ['a fetch on a rhythm', "<b data-vd-fetch=\"{ url: '/a', every: '30s' }\">", ['poll', 'remote']],
  ['the wall round others\' markup', '<b data-vd-untrusted>', ['untrusted']],
];
for (const [name, markup, wanted] of MARKUP)
  test(`in its markup: ${name}`, async () => {
    const text = `import { define } from '@verajs/core';\n/* data-vd-stream in a comment is none. */\nconsole.log(define, \`${markup}\`);`;
    assert.deepEqual(await dependenciesOf(text, dir), [...ENGINE, ...wanted.map((entry) => `@verajs/directives/${entry}`)].sort());
  });

test('a selector writes no directive, and one set by script may hold anything', async () => {
  assert.deepEqual(await dependenciesOf("import { css } from '@verajs/styles';\nconsole.log(css`[data-vd-show][hidden] { opacity: 0 }`);", dir), ['@verajs/styles']);
  assert.deepEqual(await dependenciesOf("console.log((element) => element.setAttribute('data-vd-text', element.id));", dir), ['@verajs/core', '@verajs/directives/expressions', '@verajs/directives/interactions', '@verajs/directives/reactivity']);
});

test('a directive that no entry runs is refused by name', async () => {
  await assert.rejects(dependenciesOf('console.log(`<p data-vd-motion="fade-up">`);', dir), /its markup has data-vd-motion, which no entry/);
  await assert.rejects(dependenciesOf('console.log(`<p data-vd-nothing-such>`);', dir), /data-vd-nothing-such/);
});

test('every name the packs of directives declare has its entry', async () => {
  const names = globSync('packages/directives/src/*.ts', { cwd: ROOT }).filter((file) => !file.endsWith('diagnostics.ts'))
    .flatMap((file) => [...readFileSync(join(ROOT, file), 'utf8').matchAll(/^(?!\s*\*).*?\bname: '([a-z-]+)',$/gm)].map(([, name]) => name));
  assert.ok(names.length >= 30, `${names.length} names found`);
  for (const name of names) await directivePackages([[`data-vd-${name}`, null]]);
});

test('a directive in what it imports is refused by name, but for one that is only read', async () => {
  beside('markup.js', 'export const markup = `<p data-vd-motion="fade-up">`;');
  await assert.rejects(dependenciesOf(`import { markup } from './markup.js';\nconsole.log(markup);`, dir), /what it imports names data-vd-motion/);
  beside('sum.js', 'export const sum = `<p data-vd-text="a + b">`;');
  const both = (value) => dependenciesOf(`import { sum } from './sum.js';\nconsole.log(sum, \`<p data-vd-text="${value}">\`);`, dir);
  await assert.rejects(both('name'), /what it imports names data-vd-text/);
  assert.ok((await both('a + b')).includes('@verajs/directives/expressions'));
  beside('reads.js', '/** A comment may name data-vd-motion. */\nexport const reads = (element) => element.hasAttribute("data-vd-untrusted");');
  assert.deepEqual(await dependenciesOf(`import { reads } from './reads.js';\nconsole.log(reads);`, dir), []);
});

test('a plain element that listens gets no line: a list of none is never written', async () => {
  const file = "customElements.define('a-tag', class extends HTMLElement {\n  static styles = css`p {}`;\n  connectedCallback() { this.addEventListener('click', () => this.remove()); }\n});";
  assert.match((await dependenciesLine(file, dir)).why, /imports nothing that a page loads/);
  await assert.rejects(withDependencies(file, dir), /a-tag: it imports nothing that a page loads/);
});

test('hydrationOptional stands for the code that was measured, whatever its look, beside the list of what the file needs when it runs', async () => {
  const file = (body, look) => `import { define } from '@verajs/core';\nimport { css } from '@verajs/styles';\ncustomElements.define('a-tag', class extends define({ tag: 'a-tag' }, (host) => { ${body} }) {\n  static styles = css\`${look}\`;\n});`;
  const measured = new Map([['a-tag', await codeHash(file('', 'p { color: red }'), dir)]]);
  const line = (body, look) => dependenciesLine(file(body, look), dir, measured);
  const LIST = "  static dependencies = ['@verajs/core', '@verajs/styles'];";
  const both = `${LIST}\n${OPTIONAL}`;
  assert.equal(OPTIONAL, '  static hydrationOptional = true;');
  assert.equal((await line('', 'p { color: red }')).line, both);
  assert.equal((await line('', 'p { color: blue; content: "\\\\201c" }')).line, both);
  const withList = await withDependencies(file('', 'p {}'), dir, measured);
  assert.ok(withList.includes(`${both}\n\n  static styles`), withList);
  assert.equal((await dependenciesLine(withList, dir, measured)).line, both, 'made again from a file that has both lines');
  const listens = "host.addEventListener('click', () => host.remove());";
  const ordinary = { lost: true, line: LIST };
  assert.deepEqual(await line(listens, 'p { color: red }'), ordinary);
  await assert.rejects(withDependencies(file(listens, 'p {}'), dir, measured), /a-tag: it was measured to need no script, with other code/);
  assert.deepEqual(await line('', 'p { color: ${host.id} }'), ordinary);
  assert.equal((await dependenciesLine(file(listens, 'p {}'), dir)).line, LIST);
  assert.equal((await dependenciesLine(file('', 'p {}'), dir, new Map())).line, LIST, 'a tag that was never measured has its list alone');
});

/** What a kit file says, as a reader of the two lines takes it. */
const said = (text) => ({
  list: /^ {2}static dependencies = \[([^\]]*)\];$/m.exec(text)?.[1].split(',').map((each) => each.trim()).filter((each) => each !== ''),
  optional: /^ {2}static hydrationOptional = (\w+);$/m.exec(text)?.[1],
  page: /from '@verajs\/(?:core|lite|static|renderer|styles)(?:\/[\w-]+)?'/.test(text),
});
test('no kit file says an empty list, and hydrationOptional is on the measured tags alone, never false (CONTROL: a planted file of each kind is seen)', () => {
  const kits = globSync('packages/components/*/kit/vera-*.js', { cwd: ROOT });
  assert.ok(kits.length >= 80, `${kits.length} kit files found`);
  const faults = (name, text) => {
    const { list, optional, page } = said(text);
    const measured = WITHOUT_SCRIPT.has(name);
    return [
      list === undefined && 'no list',
      list?.length === 0 && page && 'an empty list beside an import of a page package',
      optional !== undefined && optional !== 'true' && `hydrationOptional = ${optional}`,
      optional === 'true' && !measured && 'hydrationOptional on a tag that was not measured',
      optional === undefined && measured && 'a measured tag without hydrationOptional',
    ].filter(Boolean).map((fault) => `${name}: ${fault}`);
  };
  const plant = (lines) => `import { define } from '@verajs/core';\nclass A extends define({}) {\n${lines}\n}`;
  assert.deepEqual(faults('vera-planted', plant('  static dependencies = [];')), ['vera-planted: an empty list beside an import of a page package']);
  assert.deepEqual(faults('vera-planted', plant("  static dependencies = ['@verajs/core'];\n  static hydrationOptional = false;")), ['vera-planted: hydrationOptional = false']);
  assert.deepEqual(faults('vera-planted', plant("  static dependencies = ['@verajs/core'];\n  static hydrationOptional = true;")), ['vera-planted: hydrationOptional on a tag that was not measured']);
  assert.deepEqual(faults('vera-spinner', plant("  static dependencies = ['@verajs/core'];")), ['vera-spinner: a measured tag without hydrationOptional']);
  assert.deepEqual(faults('vera-planted', plant('')), ['vera-planted: no list']);
  const found = kits.flatMap((file) => faults(/(vera-[\w-]+)\.js$/.exec(file)[1], readFileSync(join(ROOT, file), 'utf8')));
  assert.deepEqual(found, []);
  const optional = kits.filter((file) => said(readFileSync(join(ROOT, file), 'utf8')).optional === 'true');
  assert.equal(optional.length, WITHOUT_SCRIPT.size, 'every measured tag has a kit file that says it');
  assert.equal(WITHOUT_SCRIPT.size, 19);
});

test('the line goes over the look, once', async () => {
  const file = "import { define } from '@verajs/core';\ncustomElements.define('a-tag', class extends define({}) {\n  static styles = css`p {}`;\n});";
  assert.equal(await withDependencies(file, dir), file.replace('  static styles', "  static dependencies = ['@verajs/core'];\n\n  static styles"));
  await assert.rejects(withDependencies("customElements.define('a-tag', class {});", dir), /a-tag: no one place/);
});
