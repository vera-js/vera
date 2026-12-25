/**
 * **@vera-components/data-grid: its entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-data-grid> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-data-grid';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/data-grid'), { tag: TAG });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** But for the line that the tag goes away, which `data-grid.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(data-grid-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/data-grid', '?copy=a');
    const b = await load('vera-components/data-grid', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'filter-first' || SCENARIO === 'filter-late' || SCENARIO === 'filter-twice') {
    const filter = ['vera-components/data-grid/filter', '?copy=a'];
    const plain = ['vera-components/data-grid', '?copy=b'];
    for (const entry of { 'filter-first': [filter, plain], 'filter-late': [plain, filter], 'filter-twice': [filter, [filter[0], '?copy=c']] }[SCENARIO]) await load(...entry);
    document.body.innerHTML =
      '<vera-data-grid><input data-vera-part="search"><table aria-label="T"><thead><tr><th>A</th></tr></thead><tbody><tr><td>x</td></tr><tr><td>y</td></tr></tbody></table></vera-data-grid>';
    flush();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const field = document.querySelector('input');
    field.value = 'y';
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    out.hidden = [...document.querySelectorAll('td')].map((cell) => cell.parentElement.hidden);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/data-grid/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/data-grid/element');
    const Class = defineAs('my-data-grid');
    out.registered = typeof Class === 'function' && customElements.get('my-data-grid') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-data-grid');
    element.innerHTML = '<table aria-label="T"><thead><tr><th data-key="a" data-editable>A</th></tr></thead><tbody><tr data-key="1"><td>x</td></tr></tbody></table>';
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector('table')?.hasAttribute('data-vera-data-grid') === true;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/data-grid');
    const element = document.createElement(TAG);
    element.innerHTML = '<table aria-label="T"><thead><tr><th data-key="a" data-editable>A</th></tr></thead><tbody><tr data-key="1"><td>x</td></tr></tbody></table>';
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
    /** A part that renders only in some state (open, invalid, with a value) is reached here: drive the state, flush, read. */
    const cell = element.querySelector('td');
    cell.focus();
    cell.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true }));
    out.states.open = parts();
    /** The author's own, which only the ./filter entry reads. */
    element.insertAdjacentHTML('beforeend', '<input data-vera-part="search"><p data-vera-part="empty" hidden>None</p>');
    out.states['with a search of the author\'s'] = parts();
    out.observed = [...(Class.observedAttributes ?? [])].sort();
  }
  process.stdout.write(JSON.stringify(out));
} else {
  const run = (scenario) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, VERA_PACKAGE_SCENARIO: scenario },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };

  test('two copies of "." register one class, and development says defined-twice once', () => {
    const { one, said } = run('twice');
    assert.equal(one, true, 'both copies export the registered class');
    const lines = said.filter((line) => line.includes('defined-twice'));
    assert.equal(lines.length, isProduction ? 0 : 1, said.join(' | '));
    assert.deepEqual(said.filter((line) => !line.includes('defined-twice')), [], 'nothing else is said');
    if (!isProduction) assert.match(lines[0], /^\[vera\] /);
  });

  test('"./filter" first: rows are filtered and "." stands down without a word; after "." it changes nothing and says so; two copies are named', () => {
    const codes = ({ said }) => said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line);
    const [first, late, twice] = ['filter-first', 'filter-late', 'filter-twice'].map(run);
    assert.deepEqual([first.hidden, late.hidden, twice.hidden], [[true, false], [false, false], [true, false]]);
    assert.deepEqual([first, late, twice].map(codes), isProduction ? [[], [], []] : [[], ['data-grid-filter-too-late', 'data-grid-no-filter'], ['defined-twice']]);
  });

  test('"./element" registers nothing at import, and exports only defineAs', () => {
    const { exports, untouched, said } = run('element');
    assert.deepEqual(exports, ['defineAs']);
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(said, []);
  });

  test('defineAs registers under the caller\'s tag, and the element serves the table in it', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'the table is marked');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { dataGridSurface } = await import('../packages/components/data-grid/src/data-grid/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = dataGridSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = dataGridSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
  });
}
