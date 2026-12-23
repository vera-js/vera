/**
 * **What of a component's sheet is its look, and what it works by** (`adoptOwnSheet`): in a document the look stands in
 * `@layer vera`, where an app's own CSS wins over it, and the rest stands outside. The line is the guard: a rule that
 * `data-vera-look="none"` turns off is look. Read from every call in the components' source, so a new component is held to it:
 *
 * - no `!important` in a look: a layer turns its order around, and it would win over the page's own `!important`;
 * - each rule of a look carries the guard, and none of the others does, but for those in `EXCEPT`;
 * - an animation stands with the rule that names it.
 *
 * Then the text a document and a shadow root get, there and back in one move, on stand-ins for the two (jsdom adopts no sheet).
 * tests/browser/look-layer.test.js reads the same in the engines.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { posix } from '../scripts/fs-path.mjs';
import { blocksOf, split } from './css-rules.mjs';
import { withoutComments, withoutCssComments } from './source-comments.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Rules on the other side of the line than their guard says: the component, the side they stand on, a piece of the selector, why. */
const EXCEPT = [
  ['alert', 'works', '[data-vera-alert-measure]', '!important'],
  ['alert', 'works', '[data-vera-alert-measure="gone"]', '!important'],
  ['calendar', 'works', '[data-vera-part="heading"]', 'unseen'],
  ['input', 'works', 'input[data-vera-input]:not([data-vera-look="none"])', 'reset'],
  ['range', 'works', '[data-vera-range-end="high"]:focus-visible', '!important'],
  ['resizer', 'works', '[aria-disabled="true"]', 'cursor'],
  ['scheduler', 'works', '[data-vera-view="month"]:is(', 'layout'],
  ['scheduler', 'works', '>:is(h2,h3,h4,h5,h6))', 'unseen'],
  ['split-view', 'works', '[aria-disabled="true"]', 'cursor'],
  /** The table's sheets were in `@layer vera` of their own, in a shadow root too, before the others. */
  ['table', 'look', '>th[data-movable]', 'layered'],
  ['table', 'look', '>th [data-vera-part="resize"]', 'layered'],
  ['table', 'look', '[data-vera-table-scroll]', 'layered'],
  ['table', 'look', ':where([data-vera-look="none"])', 'layered'],
  ['table', 'look', '[data-vera-part="expand"])[hidden]', 'layered'],
  ['table', 'look', '>tr[data-vera-part="detail"][hidden]', 'layered'],
  ['table', 'look', '>tr [data-vera-part="expand"][type="button"]', 'layered'],
];

const GUARD = ':not([data-vera-look="none"]';

/** What is wrong with one sheet, and which of `EXCEPT` it needed. */
const faults = (component, look, works, except = EXCEPT) => {
  const wrong = [];
  const used = new Set();
  let rules = 0;
  for (const [side, css] of [['look', look], ['works', works]]) {
    const blocks = blocksOf(withoutCssComments(css));
    const named = blocks.filter(({ head }) => !head.startsWith('@')).map(({ body }) => body).join(';');
    for (const { head, body } of blocks) {
      if (side === 'look' && /!\s*important/.test(body)) wrong.push(`!important in the look: ${head}`);
      const animation = /^@(?:-webkit-)?keyframes\s+(\S+)/.exec(head)?.[1];
      if (animation !== undefined && !named.includes(`animation:${animation} `)) wrong.push(`${animation} is named on the other side`);
      if (head.startsWith('@')) continue;
      rules++;
      const ones = split(head, (c) => c === ',');
      const guarded = side === 'look' ? ones.every((one) => one.includes(GUARD)) : ones.some((one) => one.includes(GUARD));
      if (guarded === (side === 'look')) continue;
      const at = except.findIndex(([of, on, piece], i) => of === component && on === side && head.includes(piece) && (side === 'look' || !used.has(i)));
      if (at === -1) wrong.push(side === 'look' ? `in the look with no guard: ${head}` : `guarded, outside the look: ${head}`);
      else used.add(at);
    }
  }
  return { wrong, used, rules };
};

/** Every call of `adoptOwnSheet` in the components, its two texts read from the modules that export them. */
const calls = [];
{
  const files = globSync('packages/components/*/src/**/*.ts', { cwd: root }).map(posix).filter((file) => !file.endsWith('.d.ts') && readFileSync(`${root}/${file}`, 'utf8').includes('adoptOwnSheet(')).sort();
  for (const file of files) {
    const source = withoutComments(readFileSync(`${root}/${file}`, 'utf8'), file);
    const from = (name) => {
      const at = [...source.matchAll(/import \{([^}]*)\} from '(\.[^']*)'/g)].find(([, names]) => names.split(',').some((each) => each.trim() === name));
      return at === undefined ? file : path.join(path.dirname(file), at[2].replace(/\.js$/, '.ts'));
    };
    for (const [, inside] of source.matchAll(/adoptOwnSheet\(([^;]*?)\)(?:;|,)/g)) {
      const [, key, look, works = "''"] = split(inside, (c) => c === ',');
      calls.push({ component: file.split('/')[2], file, key, texts: [look, works].map((name) => (name === "''" ? null : { name, file: from(name) })) });
    }
  }
}
const built = new Map();
{
  const entryPoints = [...new Set(calls.flatMap(({ texts }) => texts.filter((each) => each !== null).map((each) => each.file)))];
  const { outputFiles } = buildSync({ absWorkingDir: root, entryPoints, bundle: true, write: false, outdir: 'out', outbase: 'packages', format: 'esm', platform: 'node', conditions: ['development'], define: { __DEV__: 'true' }, logLevel: 'silent' });
  for (const [i, { text }] of outputFiles.entries()) built.set(entryPoints[i], await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`));
}
const textOf = (each) => (each === null ? '' : built.get(each.file)[each.name]);
const sheets = calls.map(({ component, file, key, texts }) => ({ component, file, key, look: textOf(texts[0]), works: textOf(texts[1]) }));

test('each rule of a look has the guard and no !important, and no other rule has it, but for the named', () => {
  assert.deepEqual(sheets.filter(({ look, works }) => typeof look !== 'string' || typeof works !== 'string').map(({ file, key }) => `${file} ${key}`), [], 'export the text, so it can be read');
  const wrong = [];
  const used = new Set();
  let rules = 0;
  for (const { component, look, works } of sheets) {
    const read = faults(component, look, works);
    wrong.push(...read.wrong.map((each) => `${component}: ${each}`));
    for (const at of read.used) used.add(at);
    rules += read.rules;
  }
  assert.deepEqual([...new Set(wrong)], []);
  assert.deepEqual(EXCEPT.filter((_, i) => !used.has(i)).map((each) => each.join(' ')), [], 'an exception nothing needs');
  /** Exact, so a sheet or a rule it stopped seeing is seen. */
  assert.deepEqual([sheets.length, new Set(sheets.map(({ component }) => component)).size, rules], [CALLS, COMPONENTS, RULES]);
});

test('each fault is named, planted in a shipped sheet, and the sheet as it ships has none', () => {
  const { look, works } = sheets.find(({ component }) => component === 'chip');
  const of = (l, w, except = []) => faults('chip', l, w, except).wrong;
  assert.deepEqual(of(look, works), [], 'CONTROL');
  const important = look.replace('cursor:pointer', 'cursor:pointer!important');
  assert.notEqual(important, look);
  assert.match(of(important, works).join(), /^!important in the look/);
  assert.match(of(look + works, '').join(), /^in the look with no guard: :where\(\[data-vera-chip\]\[hidden\]/);
  assert.match(of(look.replace(GUARD, ':not([data-x]'), works).join(), /^in the look with no guard/);
  const guarded = ':where([data-vera-chip]:not([data-vera-look="none"])){color:red}';
  assert.match(of(look, works + guarded).join(), /^guarded, outside the look/);
  assert.deepEqual(of(look, works + guarded, [['chip', 'works', '[data-vera-chip]:not(', 'planted']]), [], 'CONTROL: an exception lets it through');
  assert.equal(of(look, works + guarded + guarded, [['chip', 'works', '[data-vera-chip]:not(', 'planted']]).length, 1, 'one exception, one rule');
  assert.match(of(`${look}@keyframes vera-chip-x{to{opacity:0}}`, `${works}[data-x]{animation:vera-chip-x 1s}`).join(), /vera-chip-x is named on the other side/);
  assert.match(of(look, `${works}:where([data-vera-look="none"] [data-vera-chip]){color:red}`).join(), /^$/, 'CONTROL: a rule for the look turned off');
});

/** `adoptOwnSheet` on stand-ins for what it reads: a window's sheet, the two kinds of root, and a class core wrapped. */
test('a document gets the look in its layer, a shadow root the same text with no layer, there and back in one move', async () => {
  const { outputFiles } = buildSync({ absWorkingDir: root, entryPoints: ['packages/components-utils/src/own-sheet.ts'], bundle: true, write: false, format: 'esm', platform: 'node', conditions: ['development'], define: { __DEV__: 'true' } });
  const { adoptOwnSheet } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  class Sheet {
    replaceSync(text) {
      this.text = text;
    }
  }
  const aDocument = (defaultView = { CSSStyleSheet: Sheet }) => ({ ownerDocument: null, defaultView, adoptedStyleSheets: [] });
  const doc = aDocument();
  const aShadow = () => ({ ownerDocument: doc, adoptedStyleSheets: [] });
  const texts = (root) => root.adoptedStyleSheets.map((sheet) => sheet.text);
  const LOOK = 'a{color:red}';
  const WORKS = 'a{display:block}';
  class Host {
    connectedCallback() {}
    ownerDocument = doc;
    root = doc;
    getRootNode() {
      return this.root;
    }
    move(root) {
      this.root = root;
      this._$n$();
    }
  }
  const host = new Host();
  adoptOwnSheet(host, '_$test$', LOOK, WORKS);
  adoptOwnSheet(host, '_$test$', LOOK, WORKS);
  assert.deepEqual(texts(doc), ['@layer vera{a{color:red}}a{display:block}'], 'once');
  const shadow = aShadow();
  host.move(shadow);
  assert.deepEqual(texts(shadow), ['a{color:red}a{display:block}'], 'moved in: what works is last, over a look of its own weight');
  host.move(doc);
  host.move(shadow);
  assert.deepEqual([texts(doc).length, texts(shadow).length], [1, 1], 'and back');
  assert.deepEqual([doc.adoptedStyleSheets[0]._$veraLight$, shadow.adoptedStyleSheets[0]._$veraLight$], [undefined, true], 'marked light in the shadow root alone');
  /** The other way round, on a class of its own. */
  class Other extends Host {
    connectedCallback() {}
    root = aShadow();
  }
  const other = new Other();
  adoptOwnSheet(other, '_$other$', LOOK);
  other.move(doc);
  assert.deepEqual(texts(doc).slice(1), ['@layer vera{a{color:red}}'], 'from a shadow root into the document, with a look alone');
  /** Nowhere to adopt into: each does nothing, and throws nothing. */
  const windowless = aDocument(null);
  for (const root of [windowless, { ownerDocument: doc }, null]) adoptOwnSheet({ getRootNode: () => root }, '_$test$', LOOK, WORKS);
  adoptOwnSheet({}, '_$test$', LOOK, WORKS);
  assert.deepEqual(texts(windowless), []);
});

/** The calls read, the components they are of, and the rules in their texts. */
const CALLS = 88;
const COMPONENTS = 77;
const RULES = 1414;
