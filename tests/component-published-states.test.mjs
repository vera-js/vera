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
  button: {
    'data-vera-variant': "a copy of the element's own `variant`",
    'data-vera-appearance': "a copy of the element's own `appearance`",
    'data-vera-shape': "a copy of the element's own `shape`",
    'data-vera-pending': "a copy of the element's own `pending`; a page reads the control's aria-disabled",
    'data-vera-button-mark': "the element's own mark on the pending part, which a control's name is read without",
  },
  dialog: {
    'data-vera-locked': 'on the page while its scroll is held, by whichever dialog holds it',
    'data-vera-scrolled': "beside it: the page had a scrollbar, whose room is kept",
  },
  input: { 'data-vera-input-stepper': 'that the stepper is wired, on the element' },
  lightbox: {
    'data-vera-lightbox-viewer': "the element's own mark on the viewer part",
    'data-vera-lightbox-slides': "the element's own mark on the slides part",
    'data-vera-lightbox-zoomed': "the zoomed slide; a page reads the zoom button's aria-pressed",
    'data-vera-lightbox-ease': 'on while a zoom moves',
  },
  carousel: { 'data-vera-carousel-slides': "the element's own mark on the list it took for the slides: a page styles its own list" },
};

/** Not gone through yet: taken off as each is read, and refused here once it would pass. */
const NOT_YET = new Set(['alert', 'avatar', 'calendar', 'data-grid', 'gradient-editor', 'image-cropper', 'inline-edit', 'kanban', 'listbox', 'menu', 'menubar', 'otp-input', 'progress', 'range', 'rating', 'resizer', 'scheduler', 'split-view', 'toast', 'toc', 'toolbar', 'tour', 'transfer-list', 'tree', 'virtual-list']);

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

/** Every component's marks: which component a node is, and which part. */
const isMark = (attribute, name) => ['data-vera-part', 'data-vera-look', `data-vera-${name}`, `data-vera-${name}-host`].includes(attribute);

const unpublished = (dir) => {
  const name = nameOf(dir);
  const manifest = readFileSync(`${ROOT}${dir}/custom-elements.json`, 'utf8');
  const read = files.filter((file) => file.startsWith(`${dir}/`)).flatMap((file) => [...selectedOn(withoutComments(readFileSync(ROOT + file, 'utf8'), file), /(?:sheet|styles)\.ts$/.test(file))]);
  return [...new Set(read)].filter((attribute) => !isMark(attribute, name) && !new RegExp(`(?<![\\w-])${attribute}(?![\\w-])`).test(manifest)).sort();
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
    if (NOT_YET.has(nameOf(dir))) {
      assert.notDeepEqual(missing, [], 'it passes: take it off NOT_YET');
      return;
    }
    assert.deepEqual(missing.filter((attribute) => !inside.includes(attribute)), [], 'publish it in the surface, or name it in INSIDE with the reason');
    assert.deepEqual(inside.filter((attribute) => !missing.includes(attribute)), [], 'named as inside, and no rule reads it unpublished');
  });

test('tabs publish what a page pairs and styles them by', () => {
  const { modules } = JSON.parse(readFileSync(`${ROOT}packages/components/tabs/custom-elements.json`, 'utf8'));
  const [tabs] = modules[0].declarations;
  assert.deepEqual(tabs['vera-states'].find(({ attribute }) => attribute === 'aria-selected')?.values, ['true', 'false']);
  assert.ok(tabs['vera-markup'].some(({ on, name }) => on === 'a panel' && name === 'data-value'));
});
