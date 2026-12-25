/**
 * **@vera-components/virtual-list: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-virtual-list> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-virtual-list';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/virtual-list'), { tag: TAG });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle']) globalThis[key] = dom.window[key];
  /** jsdom has none, and lays nothing out. */
  dom.window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const said = [];
  /** But for the line that the tag goes away, which `virtual-list-plain.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(virtual-list-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/virtual-list', '?copy=a');
    const b = await load('vera-components/virtual-list', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/virtual-list/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/virtual-list/element');
    const Class = defineAs('my-virtual-list');
    out.registered = typeof Class === 'function' && customElements.get('my-virtual-list') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-virtual-list');
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.hasAttribute('data-vera-virtual-list');
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/virtual-list');
    const element = document.createElement(TAG);
    document.body.append(element);
    flush();
    out.range = element.range;
    out.members = Object.keys(Class.prototype).filter((name) => typeof Object.getOwnPropertyDescriptor(Class.prototype, name).value === 'function' && name !== 'connectedCallback' && !/^(?:disconnected|attributeChanged)Callback$/.test(name)).sort();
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

  test('defineAs registers under the caller\'s tag, and the element is served', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'it carries its mark');
    assert.deepEqual(said, []);
  });

  /** The surface stays true: what the element observes and the methods its class has are the declared ones. */
  test('every attribute it observes and every method it has is declared, and range reads before anything is rendered', async () => {
    const { virtualListSurface } = await import('../packages/components/virtual-list/src/virtual-list/surface.ts');
    const { observed, members, range, said } = run('surface');
    assert.ok(observed.length > 0, 'CONTROL: it observes attributes');
    const declared = virtualListSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), []);
    assert.deepEqual(members, virtualListSurface.methods.map((method) => method.name).sort());
    assert.deepEqual(range, { start: 0, end: 0, keep: -1 });
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('data-vera-virtual-list'), html);
  });
}
