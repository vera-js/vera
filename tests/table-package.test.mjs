/**
 * **@vera-components/table: importing it registers nothing and says nothing, and its exports are `adopt`, `expand`, `sort`, `syncSelection` and `syncStacked`** (written by
 * `scripts/new-package.mjs`). A server, with no document, imports it too. The adoption itself is read in a browser.
 * `@vera-components/table/resize` and `@vera-components/table/move` are entries of their own, each with its own `adopt`, and the main one holds nothing of them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load } from './dist.mjs';

const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'server') {
  const said = [];
  console.warn = console.error = (...args) => said.push(String(args[0]));
  const exports = Object.keys(await load('vera-components/table')).sort();
  const resize = Object.keys(await load('vera-components/table/resize'));
  const move = Object.keys(await load('vera-components/table/move')).sort();
  process.stdout.write(JSON.stringify({ exports, resize, move, said }));
} else if (SCENARIO === 'page') {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  console.warn = console.error = (...args) => said.push(String(args[0]));
  const define = customElements.define;
  let defined = 0;
  customElements.define = (...args) => (defined++, define.apply(customElements, args));
  const { adopt } = await load('vera-components/table');
  const root = document.body.attachShadow({ mode: 'open' });
  adopt(root);
  const resize = await load('vera-components/table/resize');
  resize.adopt(root);
  const move = await load('vera-components/table/move');
  move.adopt(root);
  process.stdout.write(JSON.stringify({ defined, said, adopt: typeof adopt, resize: typeof resize.adopt, move: typeof move.adopt }));
} else {
  const run = (scenario) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, VERA_PACKAGE_SCENARIO: scenario },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };

  test('on a page, importing @vera-components/table registers nothing and says nothing, and adopt takes a shadow root', () => {
    const { defined, said, adopt, resize, move } = run('page');
    assert.deepEqual([adopt, resize, move], ['function', 'function', 'function']);
    assert.equal(defined, 0, 'no element is registered');
    assert.deepEqual(said, []);
  });

  test('a server imports @vera-components/table with no document, and its exports are adopt, expand, sort, syncSelection and syncStacked', () => {
    const { exports, resize, move, said } = run('server');
    assert.deepEqual(move, ['adopt', 'moveColumn', 'sayColumn'], 'the move entry');
    assert.deepEqual(resize, ['adopt'], 'the resize entry');
    assert.deepEqual(exports, ['adopt', 'expand', 'sort', 'syncSelection', 'syncStacked']);
    assert.deepEqual(said, []);
  });

  test('the main entry and the sheet file hold nothing of the resize entry and the move entry (CONTROL: those do)', () => {
    const built = (file) => readFileSync(new URL(`../packages/components/table/dist/${file}`, import.meta.url), 'utf8');
    const words = /resiz|separator|pointerdown|movable/i;
    for (const file of ['vera-table.min.js', 'vera-table.css']) assert.doesNotMatch(built(file), words, file);
    for (const file of ['vera-table-resize.min.js', 'vera-table-move.min.js']) assert.match(built(file), words, `CONTROL: ${file}`);
  });

  /** The `<link>` file is the text the shipped bundle adopts, byte for byte, so the two can never say different things. */
  test('the sheet file is exactly the text the built bundle adopts', async () => {
    const { capture } = await import('../scripts/attribute-css.mjs');
    const dir = new URL('../packages/components/table/', import.meta.url);
    const { filename } = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8'));
    const adopted = await capture(fileURLToPath(new URL(`dist/${filename}.min.js`, dir)));
    assert.match(adopted, /data-vera-table/, 'CONTROL: the capture read the look');
    assert.equal(readFileSync(new URL(`dist/${filename}.css`, dir), 'utf8'), `${adopted}\n`);
  });
}
