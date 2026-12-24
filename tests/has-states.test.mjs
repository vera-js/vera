/**
 * **No sheet of ours asks inside a `:has()` for a state that changes by itself**: open, modal, hovered, focused, pressed, checked, disabled, invalid. An
 * engine keeps for each such state what it may have to restyle when any element of the page takes it. With `[data-vera-menu]:has(> [slot="menu"]:popover-open)` in the menu's
 * sheet and a `body:has(dialog:modal)` of the page's, every popover of an app of 6,000 elements restyled all of it: 38 ms against 0.6 (Chrome 159, 2026-12-24). The element
 * writes a mark on the node in its place. What is listed was there before this rule, each by component and state.
 *
 * Every sheet a component's source exports is read, as text: jsdom drops a rule it cannot parse.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { posix } from '../scripts/fs-path.mjs';
import { blocksOf, closeOf } from './css-rules.mjs';
import { withoutComments, withoutCssComments } from './source-comments.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

const LISTED = [
  'card :focus-visible',
  'chip :disabled',
  'color-picker :focus-visible',
  'color-swatch :disabled',
  'file-input :disabled',
  'input :disabled',
  'input :user-invalid',
  'listbox :checked',
  'listbox :disabled',
  'radio-group :checked',
  'radio-group :disabled',
  'radio-group :enabled',
  'radio-group :focus-visible',
  'radio-group :hover',
  'table :checked',
];

/** Files that write `:has(` in their code and export no sheet, with what it is. */
const NO_SHEET = {
  'input/src/input/look.ts': 'the look by its boxes, read in sheet.ts and sheet.plain.ts, which are made of it',
  'table/src/selectors.ts': "a piece of a selector the table's sheets are written with",
};

const STATE = /:(?:popover-open|open|modal|hover|focus(?:-visible|-within)?|active|checked|indeterminate|disabled|enabled|(?:user-)?(?:in)?valid|placeholder-shown|target|fullscreen)(?![\w-])/g;

/** The states inside every `:has()` of a selector. */
const statesIn = (selector) => {
  const found = [];
  for (let at = selector.indexOf(':has('); at !== -1; at = selector.indexOf(':has(', at + 1)) {
    const open = at + 4;
    found.push(...(selector.slice(open + 1, closeOf(selector, open)).match(STATE) ?? []));
  }
  return found;
};
/** A sheet's, each once. */
const read = (css) => [...new Set(blocksOf(withoutCssComments(css)).flatMap(({ head }) => statesIn(head)))];

const bundle = (options) =>
  buildSync({ absWorkingDir: root, bundle: true, write: false, outdir: 'out', outbase: 'packages', format: 'esm', platform: 'node', conditions: ['development'], define: { __DEV__: 'true' }, logLevel: 'silent', ...options }).outputFiles;
const exportedBy = async ({ text }) => {
  const module = await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
  return Object.values(module).filter((value) => typeof value === 'string' && value.includes('{') && value.includes('}'));
};

const seen = new Map();
const unread = [];
let sheets = 0;
{
  const files = globSync('packages/components/*/src/**/*.ts', { cwd: root })
    .map(posix)
    .filter((file) => !file.endsWith('.d.ts') && readFileSync(`${root}/${file}`, 'utf8').includes(':has(') && withoutComments(readFileSync(`${root}/${file}`, 'utf8'), file).includes(':has('))
    .sort();
  for (const [i, output] of bundle({ entryPoints: files }).entries()) {
    const component = files[i].split('/')[2];
    const found = (await exportedBy(output)).filter((css) => css.includes(':has('));
    if (found.length === 0) unread.push(files[i].slice('packages/components/'.length));
    sheets += found.length;
    for (const css of found) for (const state of read(css)) seen.set(`${component} ${state}`, true);
  }
}

test('a :has() in a sheet of ours asks for no state that changes by itself, but for those listed', () => {
  assert.deepEqual([...seen.keys()].sort(), LISTED, 'write a mark on the node as the state changes, and key the rule on it');
});

test('every file with a :has() gives this test a sheet, or is listed with what it is; the sheets are counted', () => {
  assert.deepEqual(unread, Object.keys(NO_SHEET).sort());
  assert.equal(sheets, SHEETS);
});

test('PLANT: the rule the menu had, one inside :where() and :not(), and a state outside, which is no fault', () => {
  assert.deepEqual(read('[data-vera-menu]:has(> [slot="menu"]:popover-open) > [slot="trigger"]{color:red}'), [':popover-open']);
  assert.deepEqual(read('@media (hover:hover){:where(a:not(:has(b:is(:hover,:focus-visible)))){color:red}}'), [':hover', ':focus-visible']);
  assert.deepEqual(read('a:hover:has(> b[aria-checked="true"]):checked,c:has(d) e:disabled{color:red}'), []);
});

/** Sheets with a `:has()`. */
const SHEETS = 23;
