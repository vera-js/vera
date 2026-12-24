/**
 * **@vera-components/range: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-range> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag and serves the author's slider there; a server importing `.` through
 * `@verajs/ssr` renders the element with the author's markup untouched.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-range';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;
const SLIDER = '<span data-vera-part="value"></span><input type="range" aria-label="Volume" value="40">';

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/range'), { tag: TAG, children: SLIDER });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** But for the line that the tag goes away, which `range.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(range-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/range', '?copy=a');
    const b = await load('vera-components/range', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/range/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/range/element');
    const Class = defineAs('my-range');
    out.registered = typeof Class === 'function' && customElements.get('my-range') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-range');
    element.innerHTML = SLIDER;
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.served = element.querySelector('input').hasAttribute('data-vera-range') && element.textContent === '40';
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/range');
    const element = document.createElement(TAG);
    element.innerHTML = SLIDER;
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    /** The parts are the author's: the one written is served (marked and filled), and the element adds none. */
    out.parts = parts();
    out.served = element.querySelectorAll('[data-vera-part][data-vera-range]').length;
    out.children = element.children.length;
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

  test('defineAs registers under the caller\'s tag, and the author\'s slider is served there', () => {
    const { registered, untouched, served, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(served, true, 'the slider carries its mark and the value text its value');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): the one part is the author's, served where they wrote it, the element
   * adds no node, and it observes no attribute through core (its own observer hears them), so a part or a declared
   * attribute added to the element and not to `surface.ts` is red here, in the change that made it.
   */
  test("the declared part is the author's own, served in place; the element adds no node and observes nothing undeclared", async () => {
    const { rangeSurface } = await import('../packages/components/range/src/range/surface.ts');
    const { parts, served, children, observed, said } = run('surface');
    assert.equal(served, 1, 'CONTROL: the value text was served');
    assert.deepEqual(parts, rangeSurface.parts.map((part) => part.name));
    assert.equal(children, 2, 'the author wrote two children, and there are two');
    assert.deepEqual(observed, [], 'core observes no attribute');
    assert.deepEqual(said, []);
  });

  /** Every host attribute the observer hears or the setup reads is in the surface, read from the source, so one added to either is caught. */
  test('every attribute the source reads from its host is declared, and every declared one is read', async () => {
    const { rangeSurface } = await import('../packages/components/range/src/range/surface.ts');
    const source = readFileSync(new URL('../packages/components/range/src/element.ts', import.meta.url), 'utf8');
    const loop = /for \(const name of \[([^\]]+)\]\)/.exec(source);
    assert.ok(loop !== null, 'CONTROL: the marks loop is found');
    const read = new Set([...source.matchAll(/host\.getAttribute\('([a-z-]+)'\)/g)].map((match) => match[1]));
    const marks = /const MARKS = \[(.*)\] as const/.exec(source);
    assert.ok(marks !== null, 'CONTROL: the marks are found');
    for (const [, name] of marks[1].matchAll(/\['([a-z-]+)',/g)) read.add(name);
    for (const [, name] of loop[1].matchAll(/'([a-z-]+)'/g)) read.add(name);
    assert.ok(read.size >= 5, `CONTROL: only ${read.size} host attributes found in the source`);
    assert.deepEqual([...read].sort(), rangeSurface.attributes.map((attribute) => attribute.name).sort());
  });

  test("a server imports \".\" through @verajs/ssr and renders the element around the author's markup", () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('<input type="range" aria-label="Volume" value="40">'), html);
    assert.ok(html.includes('data-vera-part="value"'), html);
  });
}
