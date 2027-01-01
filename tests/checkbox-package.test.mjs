/**
 * **@vera-components/checkbox: its two entries, as a page and a server meet them.** `.` registers <vera-checkbox> once
 * however many copies load, and development says so once; `./element` registers nothing at import, and its `defineAs`
 * registers under the caller's tag and serves the author's input there; a server importing `.` through `@verajs/ssr`
 * renders the element with the author's markup untouched.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-checkbox';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;
const LABELED = '<label><input type="checkbox" name="n"> Label</label>';

if (SCENARIO === 'ssr-marked') {
  const { renderToString } = await import('@verajs/ssr');
  const served = async (children, attributes = {}) => (await renderToString(distUrl('vera-components/checkbox'), { tag: TAG, attributes, children })).html;
  process.stdout.write(JSON.stringify({
    one: await served(LABELED),
    inner: await served(`<x-row>${LABELED}</x-row>`),
    off: await served(LABELED, { 'data-vera-look': 'none' }),
  }));
} else if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/checkbox'), { tag: TAG, children: LABELED });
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
  /** Past the development name check's task, so a warning it would print is heard. */
  const settle = async () => {
    flush();
    await Promise.resolve();
    flush();
    await new Promise((resolve) => setTimeout(resolve, 10));
  };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/checkbox', '?copy=a');
    const b = await load('vera-components/checkbox', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
    out.switchFree = customElements.get('vera-switch') === undefined;
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/checkbox/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/checkbox/element');
    const Box = defineAs('my-checkbox');
    out.registered = typeof Box === 'function' && customElements.get('my-checkbox') === Box;
    out.untouched = customElements.get(TAG) === undefined;
    document.body.innerHTML = `<my-checkbox>${LABELED}</my-checkbox>`;
    await settle();
    out.served = document.querySelector('input').hasAttribute('data-vera-checkbox');
  } else if (SCENARIO === 'surface') {
    const { element: Box } = await load('vera-components/checkbox');
    document.body.innerHTML = `<vera-checkbox indeterminate>${LABELED}</vera-checkbox>`;
    await settle();
    out.parts = document.querySelectorAll('[data-vera-part]').length;
    out.served = document.querySelectorAll('input[data-vera-checkbox]').length;
    out.observed = [...(Box.observedAttributes ?? [])].sort();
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

  test('two copies of "." register one class, and development says defined-twice once; the switch is not registered here', () => {
    const { one, switchFree, said } = run('twice');
    assert.equal(one, true, 'both copies export the registered class');
    assert.equal(switchFree, true, '<vera-switch> is its own package now');
    const lines = said.filter((line) => line.includes('defined-twice'));
    assert.equal(lines.length, isProduction ? 0 : 1, said.join(' | '));
    assert.deepEqual(said.filter((line) => !line.includes('defined-twice')), [], 'nothing else is said');
    if (!isProduction) {
      assert.match(lines[0], /^\[vera\] /);
      assert.ok(lines[0].includes(`<${TAG}>`), `the warning names <${TAG}>`);
    }
  });

  test('"./element" registers nothing at import, and exports only defineAs', () => {
    const { exports, untouched, said } = run('element');
    assert.deepEqual(exports, ['defineAs']);
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(said, []);
  });

  test("defineAs registers under the caller's tag and serves the author's input there", () => {
    const { registered, untouched, served, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(served, true, 'the input carries its mark');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): the element renders no part (the input and its label are the author's),
   * and every attribute it observes is declared in its `surface.ts`, so a name added to the element and not to its
   * surface is red here, in the change that made it.
   */
  test('no part renders, and no attribute it observes is undeclared', async () => {
    const { checkboxSurface } = await import('../packages/components/checkbox/src/checkbox/surface.ts');
    const { parts, served, observed, said } = run('surface');
    assert.equal(served, 1, 'CONTROL: the input was served');
    assert.equal(parts, 0, 'a part rendered: declare it in surface.ts with the element');
    assert.deepEqual(observed, ['indeterminate'], 'CONTROL: the checkbox observes its one live attribute');
    const declared = checkboxSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], `<${TAG}> observes an undeclared attribute`);
    assert.deepEqual(said, []);
  });

  test("a server imports \".\" through @verajs/ssr and renders the element around the author's markup", () => {
    const { html } = run('ssr');
    assert.ok(html.includes('<vera-checkbox'), html);
    assert.match(html, /<label><input type="checkbox" name="n"[^>]*> Label<\/label>/);
  });

  test("a server writes the mark on the author's input, so it has its look before the script comes", () => {
    const { one, inner, off } = run('ssr-marked');
    const input = (html) => /<input\b[^>]*>/.exec(html)?.[0] ?? html;
    assert.match(input(one), /data-vera-checkbox(?:=""|[\s>])/);
    assert.ok(!input(inner).includes('data-vera-'), `an input inside another custom element is that element's: ${inner}`);
    assert.ok(!input(off).includes('data-vera-'), `with no look there is nothing to mark: ${off}`);
  });
}
