/**
 * **The options that got `data-vera-` before their name, by both names.** Until the next minor version each package reads the name before too, in its
 * sheet and in its script, and development names the new word once for a page. A new option has one name and no row here.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { posix } from '../scripts/fs-path.mjs';
import { ROOT } from '../scripts/packages.mjs';

/** By package: each name before, and the one now where it is more than `data-vera-` before the rest. */
const OPTIONS = {
  tooltip: ['data-placement', 'data-delay'],
  'hover-card': ['data-placement', 'data-delay'],
  popover: ['data-placement'],
  steps: ['data-orientation', 'data-status'],
  nav: ['data-orientation'],
  'button-group': ['data-orientation', 'data-toggles'],
  timeline: ['data-status', 'data-align'],
  'avatar-group': ['data-shape'],
  breadcrumb: [['data-separator', 'data-vera-divider']],
  badge: [['data-vera-badge-variant', 'data-vera-appearance']],
  'copy-button': ['data-copy', 'data-copy-from', 'data-copied-label', 'data-failed-label'],
  resizer: ['data-collapsed-text', 'data-value-text'],
  table: [
    'data-zebra', 'data-density', 'data-borders', 'data-sticky', 'data-stacked', 'data-sort', 'data-sort-value', 'data-numeric', 'data-movable', 'data-moved-message', 'data-value-text',
    ['data-label', 'data-vera-cell-label'],
  ],
};
/** Read by a script alone, so in no sheet. */
const SCRIPTED = new Set(['data-delay', 'data-toggles', 'data-copy', 'data-copy-from', 'data-copied-label', 'data-failed-label', 'data-collapsed-text', 'data-value-text', 'data-sort', 'data-sort-value', 'data-moved-message']);
const pair = (option) => (Array.isArray(option) ? option : [option, option.replace('data-', 'data-vera-')]);

const built = (path, define = 'false') => buildSync({ absWorkingDir: ROOT, entryPoints: [path], bundle: true, write: false, format: 'esm', define: { __DEV__: define }, logLevel: 'silent' }).outputFiles[0].text;
const module = (text) => import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
const count = (text, name) => text.split(`[${name}`).slice(1).filter((rest) => /^[\]=~]/.test(rest)).length;

test('each sheet asks for an option by both names, and for one of a script alone by neither', async () => {
  let read = 0;
  for (const [name, options] of Object.entries(OPTIONS)) {
    let sheets = '';
    for (const file of globSync(`packages/components/${name}/src/**/sheet.ts`, { cwd: ROOT })) sheets += (await module(built(posix(file)))).LOOK;
    for (const [before, now] of options.map(pair)) {
      const [old, fresh] = [count(sheets, before), count(sheets, now)];
      if (SCRIPTED.has(before)) assert.deepEqual([old, fresh], [0, 0], `${name}: ${before} is in a sheet`);
      else {
        read++;
        assert.ok(fresh > 0, `${name}: ${now} is in no sheet`);
        assert.equal(old, fresh, `${name}: ${before} ${old} times, ${now} ${fresh}`);
      }
    }
  }
  assert.equal(read, 20, 'CONTROL: the options in sheets, by exact count');
});

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'CSSStyleSheet', 'Node', 'Element', 'ShadowRoot', 'DocumentFragment', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
const { document } = dom.window;
const said = [];
const { warn } = console;
console.warn = (line) => said.push(line);
after(() => {
  console.warn = warn;
  dom.window.close();
});
/** Every option by its name before, on the elements it is written on, twice, so once for a page is seen. */
const OLD = `
  <span data-vera-tooltip data-placement="block-end" data-delay="0"></span><div data-vera-hover-card data-placement="block-start" data-delay="0"></div>
  <div data-vera-popover data-placement="block-start"></div><ol data-vera-steps data-orientation="vertical"><li data-status="complete">A</li><li data-status="error">B</li></ol>
  <nav data-vera-nav data-orientation="horizontal"></nav><div data-vera-button-group data-orientation="vertical" data-toggles></div>
  <ol data-vera-timeline data-align="alternate"><li data-status="error">A</li></ol><ul data-vera-avatar-group data-shape="rounded"></ul>
  <nav data-vera-breadcrumb data-separator="slash"></nav><span data-vera-badge data-vera-badge-variant="solid"></span>
  <button data-vera-copy-button data-copy="a" data-copy-from="b" data-copied-label="c" data-failed-label="d"></button>
  <div data-vera-resizer data-collapsed-text="a" data-value-text="b"></div>
  <table data-vera-table data-zebra data-density="compact" data-borders="all" data-sticky="header" data-stacked data-sort="manual" data-moved-message="">
    <thead><tr><th data-numeric data-movable>A<div data-vera-part="resize" data-value-text="a"></div></th></tr></thead><tbody><tr><td data-sort-value="1" data-label="A">1</td></tr></tbody></table>`;
document.body.innerHTML = OLD + OLD;
const loaded = new Promise((resolve) => (document.readyState === 'complete' ? resolve() : dom.window.addEventListener('load', () => setTimeout(resolve, 0))));

test('development names the new word once for a page; production says nothing', async () => {
  for (const name of Object.keys(OPTIONS)) await load(`vera-components/${name}`);
  for (const entry of ['move', 'resize']) await load(`vera-components/table/${entry}`);
  await loaded;
  const lines = said.filter((line) => line.includes('(attribute-renamed)'));
  if (isProduction) return assert.deepEqual(said.filter((line) => /renamed/.test(line)), []);
  const want = Object.entries(OPTIONS).flatMap(([name, options]) => options.map(pair).map(([before, now]) => `[vera] ${name}: has ${before}, Write ${now}`)).sort();
  const got = lines.map((line) => line.replace(/^(\[vera\] [\w-]+:) <\w+> — has ([\w-]+), which is read only until the next minor version\. Write ([\w-]+).*$/, '$1 has $2, Write $3')).sort();
  assert.deepEqual(got, want);
});

const press = (html, selector) => {
  document.body.innerHTML = html;
  const at = document.querySelector(selector);
  at.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  return at;
};

test("data-label in a table that is not stacked is the page's own: development says nothing", async () => {
  const lines = async (attributes) => {
    const page = new JSDOM(`<!doctype html><table data-vera-table ${attributes}><tbody><tr><td data-label="A">1</td></tr></tbody></table>`);
    if (page.window.document.readyState !== 'complete') await new Promise((resolve) => page.window.addEventListener('load', resolve));
    /** Its own copy, so what was said for the page before is not remembered; and with no document, so it does not listen on this one. */
    delete globalThis.document;
    const table = await module(`${built('packages/components/table/src/index.ts', 'true')}\n// ${attributes}`);
    globalThis.document = document;
    const from = said.length;
    table.adopt(page.window.document);
    page.window.close();
    return said.slice(from).filter((line) => line.includes('data-label')).length;
  };
  assert.deepEqual([await lines(''), await lines('data-vera-stacked'), await lines('data-stacked')], [0, 1, 1], 'the stacked ones are the CONTROL');
});

test('a script reads an option by both names, the new one first', () => {
  const copied = [];
  const onCopy = (event) => {
    copied.push(event.detail.text);
    event.preventDefault();
  };
  document.addEventListener('copying', onCopy);
  for (const words of ['data-copy="old"', 'data-vera-copy="new"', 'data-copy="old" data-vera-copy="both"', 'data-copy-from="s"', 'data-vera-copy-from="s"', ''])
    press(`<p id="s">source</p><button type="button" data-vera-copy-button ${words}>Copy</button>`, 'button');
  document.removeEventListener('copying', onCopy);
  assert.deepEqual(copied, ['old', 'new', 'both', 'source', 'source', ''], 'copy-button; the last, with neither, is the CONTROL');

  const toggled = (words) => press(`<div role="group" data-vera-button-group ${words}><button type="button" aria-pressed="false">B</button></div>`, 'button').getAttribute('aria-pressed');
  assert.deepEqual(['data-toggles', 'data-vera-toggles', ''].map(toggled), ['true', 'true', 'false'], 'button-group');

  const order = (table, value) => {
    const row = (name, sort) => `<tr><td>${name}</td><td ${value}="${sort}">x</td></tr>`;
    press(`<table data-vera-table ${table}><thead><tr><th>N</th><th><button type="button" data-vera-part="sort">V</button></th></tr></thead><tbody>${row('a', 2)}${row('b', 1)}</tbody></table>`, 'button');
    return [...document.querySelectorAll('tbody tr')].map((each) => each.cells[0].textContent).join('');
  };
  assert.deepEqual([['', 'data-sort-value'], ['', 'data-vera-sort-value'], ['', 'data-x'], ['data-sort="manual"', 'data-vera-sort-value'], ['data-vera-sort="manual"', 'data-vera-sort-value']].map((each) => order(...each)), ['ba', 'ba', 'ab', 'ab', 'ab'], 'table; data-x is the CONTROL');
});

test("a text's name is the one before only where the new one, or a plural form of it, is not there", async () => {
  const { optionOf, writtenAs } = await module(built('packages/components-utils/src/option-name.ts'));
  const named = (words) => {
    document.body.innerHTML = `<p ${words}></p>`;
    return writtenAs(document.querySelector('p'), 'data-vera-value-text');
  };
  assert.deepEqual(['', 'data-value-text="a"', 'data-value-text-one="a"', 'data-value-text="a" data-vera-value-text="b"', 'data-value-text="a" data-vera-value-text-few="b"'].map(named),
    ['data-vera-value-text', 'data-value-text', 'data-value-text', 'data-vera-value-text', 'data-vera-value-text']);
  document.body.innerHTML = '<p data-vera-sort="" data-sort="manual"></p>';
  assert.equal(optionOf(document.querySelector('p'), 'data-vera-sort'), '', 'an empty new one is an answer');
});
