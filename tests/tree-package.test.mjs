/**
 * **@vera-components/tree: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-tree> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-tree';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

/** The author's list: a branch with one child, and a leaf. Tree renders no part of its own; it marks the author's nodes. */
const LIST = '<ul aria-label="Files"><li><span>src</span><ul><li><span>index.ts</span></li></ul></li><li><span>README.md</span></li></ul>';

/** Checkboxes: one item of the branch's two is served checked. */
const CHECKS = '<ul aria-label="Files"><li><span>src</span><ul><li aria-checked="true"><span>index.ts</span></li><li><span>tree.ts</span></li></ul></li></ul>';

/** Two closed branches: the first's list has nothing on it, the second's has the page's own `hidden`. */
const CLOSED =
  '<ul aria-label="Files"><li aria-expanded="false"><span>src</span><ul><li><span>index.ts</span></li></ul></li>' +
  '<li aria-expanded="false"><span>tests</span><ul hidden><li><span>tree.test.mjs</span></li></ul></li></ul>';

if (SCENARIO === 'ssr-closed') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/tree'), { tag: TAG, children: CLOSED });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO === 'ssr-checkbox') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/tree'), { tag: TAG, attributes: { selection: 'checkbox' }, children: CHECKS });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/tree'), { tag: TAG, children: LIST });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  console.warn = (...args) => said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/tree', '?copy=a');
    const b = await load('vera-components/tree', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/tree/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/tree/element');
    const Class = defineAs('my-tree');
    out.registered = typeof Class === 'function' && customElements.get('my-tree') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-tree');
    element.innerHTML = LIST;
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector(':scope > ul[data-vera-part="tree"][role="tree"]') !== null;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/tree');
    const element = document.createElement(TAG);
    element.innerHTML = LIST;
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
    element.rename(element.querySelector('li'));
    out.states.renaming = parts();
    /** A part that renders only in some state (open, invalid, with a value) is reached here: drive the state, flush, read. */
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

  test('"./element" registers nothing at import, and exports only defineAs', () => {
    const { exports, untouched, said } = run('element');
    assert.deepEqual(exports, ['defineAs']);
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(said, []);
  });

  test('defineAs registers under the caller\'s tag, and the element marks the author\'s list as the tree', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'the author\'s <ul> carries the tree part and role="tree"');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { treeSurface } = await import('../packages/components/tree/src/tree/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = treeSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = treeSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element around the author\'s list', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('role="tree" data-vera-part="tree"'), html);
    assert.ok(html.includes('<span data-vera-part="label">index.ts</span>'), html);
  });

  test('a server closes a branch with until-found, so find-in-page opens it on the served page; a hidden the page wrote stays (CONTROL: both are closed)', () => {
    const { html } = run('ssr-closed');
    const groups = [...html.matchAll(/<ul\b([^>]*)>/g)].map(([, attributes]) => attributes).filter((attributes) => attributes.includes('role="group"'));
    assert.deepEqual(groups.map((attributes) => /\shidden(?:="([^"]*)")?/.exec(attributes)?.[1] ?? (/\shidden/.test(attributes) ? '' : null)), ['until-found', ''], html);
  });

  test('a server says every checkbox\'s state, a branch\'s from its items, so nothing changes when the script runs', () => {
    const { html } = run('ssr-checkbox');
    const states = [...html.matchAll(/<li\b([^>]*)>/g)].map(([, attributes]) => /aria-checked="(\w+)"/.exec(attributes)?.[1]);
    assert.deepEqual(states, ['mixed', 'true', 'false'], html);
  });
}
