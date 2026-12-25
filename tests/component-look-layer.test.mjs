/**
 * **A component's sheet in a document is in `@layer vera`, all but its `!important` rules** (`adoptOwnSheet`), so an app's own
 * CSS wins over it. Read from every call in the components' source, so a new component is held to it:
 *
 * - no `!important` in the layered text, since a layer turns importance around and it would win over the page's own, and nothing
 *   but `!important` in the unlayered one;
 * - the look first, which is each rule that `data-vera-look="none"` turns off, then what holds without it, but for the rules in
 *   `EXCEPT`: of two rules of one weight the later wins, so one that hides or places wins over the look;
 * - no rule of the look weighs more than one that holds without it, where both write one property: it would win from before it.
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
import { blocksOf, split, strength, weigh } from './css-rules.mjs';
import { withoutComments, withoutCssComments } from './source-comments.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Rules out of the order "the look, then the rest": the component, a piece of the selector, why. */
const EXCEPT = [
  ['command-palette', ':where([data-vera-command-palette="dialog"])', 'first: the look has its own margin above'],
  ['resizer', '[aria-disabled="true"]', "last: over the bar's cursor, which holds without the look"],
  ['scheduler', '[data-vera-view="month"]:is(', "last: over the element's own display"],
  ['split-view', '[aria-disabled="true"]', "last: over the bar's cursor, which holds without the look"],
];

/** Alone in its `:not()`, or beside what else the rule leaves out. */
const GUARD = /:not\((?:[^()]*,)?\[data-vera-look="none"\]/;

/** A rule's selectors, and whether the guard is on all of them. */
const selectorsOf = (head) => split(head, (c) => c === ',');
const isLook = (head) => selectorsOf(head).every((one) => GUARD.test(one));
const declarations = (body) => split(body, (c) => c === ';').map((one) => [one.slice(0, one.indexOf(':')).trim(), one.slice(one.indexOf(':') + 1).trim()]);

/** One name for a side and its logical twin, so `top` meets `inset-block-start`. */
const plain = (property) =>
  property
    .replace(/^-webkit-/, '')
    .replace(/^(?:top|right|bottom|left)$/, 'inset')
    .replace(/^(min-|max-|)(?:inline-size|block-size|width|height)$/, '$1size');
/** Whether two properties can write one value: the same, or one the shorthand of the other. Two sides of one shorthand count as apart. */
const meet = (a, b) => {
  const [one, other] = [plain(a), plain(b)].sort((x, y) => x.length - y.length);
  return one === other || (other.startsWith(`${one}-`) && !/^(?:border-.*radius|outline-offset|overflow-(?:wrap|anchor)|flex-(?:direction|wrap))$/.test(other));
};
/** What a selector draws on: `::before`, or the element itself. */
const drawn = (selector) => /::[\w-]+/.exec(selector)?.[0] ?? '';

/** Each rule of the look that weighs more than one that holds without it, on one property. */
const outweighed = (rules) => {
  const wrong = [];
  const [looks, rest] = [true, false].map((look) => rules.filter(({ head }) => isLook(head) === look).map(({ head, body }) => ({ head, ones: selectorsOf(head).map((one) => ({ on: drawn(one), weight: strength(one) })), written: declarations(body) })));
  for (const look of looks)
    for (const other of rest) {
      if (!look.ones.some((a) => other.ones.some((b) => a.on === b.on && weigh(a.weight, b.weight) > 0))) continue;
      const both = look.written.find(([a]) => other.written.some(([b]) => meet(a, b)));
      if (both !== undefined) wrong.push(`${both[0]} of the look outweighs what holds without it: ${look.head} over ${other.head}`);
    }
  return wrong;
};

/** What is wrong with one sheet, and which of `EXCEPT` it needed. */
const faults = (component, layered, unlayered, except = EXCEPT) => {
  const wrong = [];
  const used = new Set();
  const [inside, outside] = [layered, unlayered].map((css) => blocksOf(withoutCssComments(css)));
  for (const { head, body } of inside) if (/!\s*important/.test(body)) wrong.push(`!important in the layer: ${head}`);
  for (const { head, body } of outside) if (!declarations(body).every(([, value]) => /!\s*important$/.test(value))) wrong.push(`outside the layer with no !important: ${head}`);
  const rules = inside.filter(({ head }) => !head.startsWith('@'));
  /** The table's sheets have a layer of their own inside this one, in a shadow root too, and an order of their own there. */
  const own = rules.length > 0 && rules.every(({ under }) => under.includes('@layer vera'));
  let after = null;
  if (!own)
    for (const { head } of rules) {
      const at = except.findIndex(([of, piece], i) => of === component && head.includes(piece) && !used.has(i));
      if (at !== -1) used.add(at);
      else if (!isLook(head)) after ??= head;
      else if (after !== null) wrong.push(`the look after what holds without it: ${head} after ${after}`);
    }
  wrong.push(...outweighed(rules));
  return { wrong, used, rules: rules.length, looks: rules.filter(({ head }) => isLook(head)).length, important: outside.length };
};

/** Every call of `adoptOwnSheet` in the components, its two texts read from the modules that export them. */
const calls = [];
{
  const files = globSync('packages/components/*/src/**/*.ts', { cwd: root }).map(posix).filter((file) => !file.endsWith('.d.ts') && /adoptOwnSheet\(|\bsheet: \[/.test(readFileSync(`${root}/${file}`, 'utf8'))).sort();
  for (const file of files) {
    const source = withoutComments(readFileSync(`${root}/${file}`, 'utf8'), file);
    const from = (name) => {
      const at = [...source.matchAll(/import \{([^}]*)\} from '(\.[^']*)'/g)].find(([, names]) => names.split(',').some((each) => each.trim() === name));
      return at === undefined ? file : path.join(path.dirname(file), at[2].replace(/\.js$/, '.ts'));
    };
    /** A sheet that a part of the component brings (`...space.sheet`) is written there, as `sheet: [KEY, RULES]`: read as a call in that module. */
    for (const [, key, layered] of source.matchAll(/\bsheet: \[(\w+), (\w+)\]/g)) calls.push({ component: file.split('/')[2], file, key, texts: [{ name: layered, file: from(layered) }, null] });
    for (const [, inside] of source.matchAll(/adoptOwnSheet\(([^;]*?)\)(?:;|,)/g)) {
      if (/^\w+, \.\.\.\w+\.sheet$/.test(inside)) continue;
      const [, key, layered, unlayered = "''"] = split(inside, (c) => c === ',');
      calls.push({ component: file.split('/')[2], file, key, texts: [layered, unlayered].map((name) => (name === "''" ? null : { name, file: from(name) })) });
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
const sheets = calls.map(({ component, file, key, texts }) => ({ component, file, key, layered: textOf(texts[0]), unlayered: textOf(texts[1]) }));

test('only !important is outside the layer, and in it the look comes first, but for the named', () => {
  assert.deepEqual(sheets.filter(({ layered, unlayered }) => typeof layered !== 'string' || typeof unlayered !== 'string').map(({ file, key }) => `${file} ${key}`), [], 'export the text, so it can be read');
  const wrong = [];
  const used = new Set();
  const count = { rules: 0, looks: 0, important: 0 };
  for (const { component, layered, unlayered } of sheets) {
    const read = faults(component, layered, unlayered);
    wrong.push(...read.wrong.map((each) => `${component}: ${each}`));
    for (const at of read.used) used.add(at);
    for (const name of Object.keys(count)) count[name] += read[name];
  }
  assert.deepEqual([...new Set(wrong)], []);
  assert.deepEqual(EXCEPT.filter((_, i) => !used.has(i)).map((each) => each.join(' ')), [], 'an exception nothing needs');
  /** Exact, so a sheet or a rule it stopped seeing is seen, and a guard lost. */
  assert.deepEqual({ sheets: sheets.length, components: new Set(sheets.map(({ component }) => component)).size, ...count }, COUNTS);
});

test('each fault is named, planted in a shipped sheet, and the sheet as it ships has none', () => {
  const { layered } = sheets.find(({ component }) => component === 'chip');
  const of = (inside, outside = '', except = []) => faults('chip', inside, outside, except).wrong;
  assert.deepEqual(of(layered), [], 'CONTROL');
  const important = layered.replace('cursor:pointer', 'cursor:pointer!important');
  assert.notEqual(important, layered);
  assert.match(of(important).join(), /^!important in the layer/);
  assert.match(of(layered, 'b{color:red}').join(), /^outside the layer with no !important: b/);
  assert.match(of(layered, 'b{color:red!important;margin:0}').join(), /^outside the layer with no !important: b/, 'one of two');
  assert.deepEqual(of(layered, 'b{color:red!important;margin:0 !important}'), [], 'CONTROL: both');
  const guarded = ':where([data-vera-chip]:not([data-vera-look="none"])){color:red}';
  assert.match(of(layered + guarded).join(), /^the look after what holds without it/);
  assert.deepEqual(of(layered + guarded, '', [['chip', '[data-vera-chip]:not([data-vera-look="none"])){', 'planted'], ['chip', '[data-vera-chip][hidden]', 'planted']]), [], 'CONTROL: an exception lets it through');
  assert.match(of(`:where([data-vera-chip]){color:red}${layered}`).join(), /^the look after what holds without it/, 'a guard forgotten');
  const heavy = '[data-vera-chip]:not([data-vera-look="none"]){display:flex}';
  assert.match(of(heavy + layered).join(), /^display of the look outweighs what holds without it/);
  assert.deepEqual(of(`:where(${heavy.replace('{', '){')}${layered}`), [], 'CONTROL: of no weight');
  assert.deepEqual(of(heavy.replace('display:flex', 'color:red') + layered), [], 'CONTROL: another property');
  assert.deepEqual([meet('margin', 'margin-block-start'), meet('top', 'inset'), meet('width', 'inline-size'), meet('border', 'border-start-start-radius'), meet('margin-top', 'margin-left')], [true, true, true, false, false]);
});

/** `adoptOwnSheet` on stand-ins for what it reads: a window's sheet, the two kinds of root, and a class core wrapped. */
test('a document gets the sheet in the layer and its !important after it, a shadow root the same text with no layer, there and back in one move', async () => {
  const { outputFiles } = buildSync({ absWorkingDir: root, entryPoints: ['packages/components-utils/src/own-sheet.ts'], bundle: true, write: false, format: 'esm', platform: 'node', conditions: ['development'], define: { __DEV__: 'true' } });
  const { adoptOwnSheet } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  class Sheet {
    replaceSync(text) {
      this.text = text;
    }
  }
  const aDocument = (defaultView = { CSSStyleSheet: Sheet }) => ({ nodeType: 9, ownerDocument: null, defaultView, adoptedStyleSheets: [] });
  const doc = aDocument();
  const aShadow = () => ({ nodeType: 11, host: {}, ownerDocument: doc, adoptedStyleSheets: [] });
  const texts = (root) => root.adoptedStyleSheets.map((sheet) => sheet.text);
  const LAYERED = 'a{color:red}a{display:block}';
  const IMPORTANT = 'a{margin:0!important}';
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
  adoptOwnSheet(host, '_$test$', LAYERED, IMPORTANT);
  adoptOwnSheet(host, '_$test$', LAYERED, IMPORTANT);
  assert.deepEqual(texts(doc), ['@layer vera{a{color:red}a{display:block}}a{margin:0!important}'], 'once');
  const shadow = aShadow();
  host.move(shadow);
  assert.deepEqual(texts(shadow), ['a{color:red}a{display:block}a{margin:0!important}'], 'moved in: the same text, no layer');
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
  adoptOwnSheet(other, '_$other$', LAYERED);
  other.move(doc);
  assert.deepEqual(texts(doc).slice(1), ['@layer vera{a{color:red}a{display:block}}'], 'from a shadow root into the document, with nothing !important');
  /** Nowhere to adopt into: each does nothing, and throws nothing. */
  const windowless = aDocument(null);
  for (const root of [windowless, { nodeType: 1, ownerDocument: doc }]) adoptOwnSheet({ getRootNode: () => root }, '_$test$', LAYERED, IMPORTANT);
  adoptOwnSheet({}, '_$test$', LAYERED, IMPORTANT);
  assert.deepEqual(texts(windowless), []);
});

/** What is read: the calls, the components they are of, the rules in the layer, those of them the look's guard is on, and the `!important` rules. */
const COUNTS = { sheets: 89, components: 78, rules: 1437, looks: 1109, important: 20 };
