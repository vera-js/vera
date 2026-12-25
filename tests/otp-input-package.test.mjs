/**
 * **@vera-components/otp-input: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-otp-input> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-otp-input';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;
/** The author's markup: the element renders nothing of its own. */
const AUTHORED = '<input aria-label="Code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6">';

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/otp-input'), { tag: TAG, children: AUTHORED });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** But for the line that the tag goes away, which `otp-input.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(otp-input-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/otp-input', '?copy=a');
    const b = await load('vera-components/otp-input', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/otp-input/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/otp-input/element');
    const Class = defineAs('my-otp-input');
    out.registered = typeof Class === 'function' && customElements.get('my-otp-input') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-otp-input');
    element.innerHTML = AUTHORED;
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.served = element.querySelector('input[data-vera-otp-input]') !== null;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/otp-input');
    const element = document.createElement(TAG);
    element.innerHTML = AUTHORED;
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.served = element.querySelectorAll('input[data-vera-otp-input]').length;
    out.children = element.childNodes.length;
    /** The one part is the author's button, in a masked element. */
    const masked = document.body.appendChild(document.createElement(TAG));
    masked.setAttribute('masked', '');
    masked.innerHTML = AUTHORED + '<button type="button" data-vera-part="reveal" hidden>Show</button>';
    flush();
    await Promise.resolve();
    out.parts = document.querySelectorAll('[data-vera-part]:not([hidden])').length;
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

  test('defineAs registers under the caller\'s tag, and the element serves the input written in it', () => {
    const { registered, untouched, served, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(served, true, 'the input carries its mark');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): the element renders no part and adds no node (the input is the
   * author's), and every attribute it observes is declared in `surface.ts`.
   */
  test('no part renders and no node is added, as declared; no attribute it observes is undeclared', async () => {
    const { otpInputSurface } = await import('../packages/components/otp-input/src/otp-input/surface.ts');
    const { served, parts, children, observed, said } = run('surface');
    assert.equal(served, 1, 'CONTROL: the input was served');
    assert.equal(parts, otpInputSurface.parts.length, 'a part rendered: declare it in surface.ts with the element');
    assert.equal(children, 1, "only the author's input");
    const declared = otpInputSurface.attributes.map((attribute) => attribute.name);
    assert.ok(declared.length > 0, 'CONTROL: attributes are declared');
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('autocomplete="one-time-code"'), html);
  });
}
