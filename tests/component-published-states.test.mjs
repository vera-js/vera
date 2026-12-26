/**
 * **What an element's look reads off its nodes, its surface publishes**: an `aria-*` or `data-*` attribute one of its CSS rules
 * selects on is a state a page's own CSS will read too, so it is in the surface (a state, an attribute, what the page writes), or it
 * is named here as inside, with the reason. A published name is a promise, so neither list is filled without reading the source.
 *
 * Components with no element are held both ways by `attribute-surfaces.test.mjs`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { packageDirs, packageFiles, ROOT } from '../scripts/packages.mjs';
import { posix } from '../scripts/fs-path.mjs';
import { withoutComments } from './source-comments.mjs';

/** Read by a rule and not for a page: each with why. */
const INSIDE = {
  calendar: { 'data-several': "the element's own `months`, on its header", 'data-menus': "the element's own `month-menus`, on its header" },
  dialog: {
    'data-vera-locked': 'on the page while its scroll is held, by whichever dialog holds it',
    'data-vera-scrolled': 'beside it: the page had a scrollbar, whose room is kept',
  },
  'gradient-editor': { 'data-away': 'on the bar while a stop is dragged off it', 'data-empty': 'on the dial while the angle is a word' },
  'image-cropper': { 'data-handle': 'which corner or side a handle of the frame is', 'data-whole': 'on the frame while it is the whole picture' },
  menu: { 'aria-haspopup': "on the page's own button of a menu that is its own: what it writes, by which the sheet finds it" },
  menubar: { 'data-vera-expanded': "menu's own state, published there: on the button of a menu in the bar while that is open" },
  rating: { 'data-fill': 'how much of one star is drawn, in tenths' },
  select: { 'data-longest': 'the labels its value is as wide as, with sizing="options"' },
  scheduler: {
    'data-vera-days': "the list the element took for the days",
    'data-vera-bar': 'an event drawn over days, in the month',
    'data-vera-out': "a day of the page's that the view does not show",
    'data-vera-timed': 'an event placed by its hours',
  },
  'split-view': { 'data-vera-pane': 'a child the element took for a pane', 'data-vera-shut': "how a collapsed pane is hidden; a page reads data-vera-collapsed" },
  'tag-input': { 'data-vera-tag-input-part': 'beside data-vera-part on what this component serves, so a part of another one in it is not drawn' },
  toast: { 'data-vera-entering': 'on while a toast comes in' },
  toolbar: { 'data-vera-button': "on the control of a <vera-button>, which draws its own pressed look" },
  'virtual-list': {
    'data-vera-virtual-rows': 'the list the element took for the rows',
    'data-vera-virtual-axis': 'whether the rows go across or in a grid',
    'data-vera-kept': 'a row kept out of its place for the focus in it',
  },
};

const elements = packageDirs().filter((dir) => dir.startsWith('packages/components/') && existsSync(`${ROOT}${dir}/custom-elements.json`));
const nameOf = (dir) => dir.split('/').at(-1);
const files = packageFiles('src/**/*.ts').map(posix).filter((file) => !/\/(?:surface|demo)\.ts$/.test(file));

/** The attributes a source's CSS rules select on. A rule's line has a declaration, or its file is a sheet. */
export const selectedOn = (text, isSheet) => {
  const found = new Set();
  /** A query's own selector is no rule, whatever else its line holds. */
  for (const line of text.replace(/\b(?:closest|matches|querySelector(?:All)?)(?:<[^>]*>)?\([^)]*\)/g, '').split('\n')) {
    if (!isSheet && !/\{[^}]*:|\)\}\{|\}`/.test(line)) continue;
    for (const [, name] of line.matchAll(/\[((?:aria|data)-[a-z-]+)(?=[\]=~|^$*])/g)) found.add(name);
  }
  return found;
};

/**
 * What needs no entry: every component's marks (which component a node is, which part), a copy of the element's own attribute on the
 * node it styles (`variant` as `data-vera-variant`), and the element's own marks, `data-vera-<name>-…`, unless its README names one.
 */
const isOwn = (attribute, name, manifest, readme) =>
  ['data-vera-part', 'data-vera-look', `data-vera-${name}`].includes(attribute) ||
  (attribute.startsWith(`data-vera-${name}-`) && !readme.includes(attribute)) ||
  JSON.parse(manifest).modules.some(({ declarations }) => declarations.some(({ attributes }) => attributes.some((one) => attribute === `data-vera-${one.name}`)));

const unpublished = (dir) => {
  const name = nameOf(dir);
  const manifest = readFileSync(`${ROOT}${dir}/custom-elements.json`, 'utf8');
  const readme = readFileSync(`${ROOT}${dir}/README.md`, 'utf8');
  const read = files.filter((file) => file.startsWith(`${dir}/`)).flatMap((file) => [...selectedOn(withoutComments(readFileSync(ROOT + file, 'utf8'), file), /(?:sheet|styles)\.ts$/.test(file))]);
  return [...new Set(read)].filter((attribute) => !isOwn(attribute, name, manifest, readme) && !new RegExp(`(?<![\\w-])${attribute}(?![\\w-])`).test(manifest)).sort();
};

test('CONTROL: a rule is read, a selector for a query is not, and there is a corpus', () => {
  assert.deepEqual([...selectedOn('const a = `${HOST} :where([aria-selected="true"]){color:red}`;\nroot.querySelector("[data-inner]") ?? { a: 1 };', false)], ['aria-selected']);
  assert.deepEqual([...selectedOn("  part('day', '[data-range~=\"middle\"]')", true)], ['data-range']);
  assert.ok(elements.length > 45, `${elements.length} elements`);
});

for (const dir of elements)
  test(`${nameOf(dir)}: what its look selects on is published, or named as inside`, () => {
    const inside = Object.keys(INSIDE[nameOf(dir)] ?? {});
    const missing = unpublished(dir);
    assert.deepEqual(missing.filter((attribute) => !inside.includes(attribute)), [], 'publish it in the surface, or name it in INSIDE with the reason');
    assert.deepEqual(inside.filter((attribute) => !missing.includes(attribute)), [], 'named as inside, and no rule reads it unpublished');
  });

test('tabs publish what a page pairs and styles them by', () => {
  const { modules } = JSON.parse(readFileSync(`${ROOT}packages/components/tabs/custom-elements.json`, 'utf8'));
  const [tabs] = modules[0].declarations;
  assert.deepEqual(tabs['vera-states'].find(({ attribute }) => attribute === 'aria-selected')?.values, ['true', 'false']);
  assert.ok(tabs['vera-markup'].some(({ on, name }) => on === 'a panel' && name === 'data-value'));
});
