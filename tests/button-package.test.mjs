/**
 * **@vera-components/button: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-button> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-button';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr-marked') {
  const { renderToString } = await import('@verajs/ssr');
  const served = async (children, attributes = {}) => (await renderToString(distUrl('vera-components/button'), { tag: TAG, attributes, children })).html;
  process.stdout.write(JSON.stringify({
    one: await served('<button type="button">Save</button>', { variant: 'brand', scale: 'lg' }),
    plain: await served('<a href="/x">Go</a>'),
    sized: await served('<button type="button" data-vera-button="sm">Save</button>'),
    inner: await served('<x-menu><button type="button">Theirs</button></x-menu>'),
    off: await served('<button type="button">Save</button>', { 'data-vera-look': 'none' }),
  }));
} else if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/button'), { tag: TAG });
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
    const a = await load('vera-components/button', '?copy=a');
    const b = await load('vera-components/button', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/button/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/button/element');
    const Class = defineAs('my-button');
    out.registered = typeof Class === 'function' && customElements.get('my-button') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-button');
    element.innerHTML = '<button type="button">Go</button>';
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector('button[data-vera-button]') !== null;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/button');
    const element = document.createElement(TAG);
    element.innerHTML = '<button type="button">Go</button>';
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
    element.setAttribute('pending', '');
    flush();
    out.states.pending = parts();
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

  test('defineAs registers under the caller\'s tag, and the element marks the control inside it', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, "the author's button carries the mark");
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { buttonSurface } = await import('../packages/components/button/src/button/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = buttonSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = buttonSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element, adding nothing (the control is the author\'s)', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(!html.includes('data-vera-'), html);
  });

  test("a server writes the marks on the author's control, so it has its look before the script comes", () => {
    const { one, plain, sized, inner, off } = run('ssr-marked');
    const control = (html, tag = 'button') => new RegExp(`<${tag}\\b[^>]*>`).exec(html)?.[0] ?? html;
    assert.match(control(one), /data-vera-button="lg"/);
    assert.match(control(one), /data-vera-variant="brand"/);
    assert.match(control(plain, 'a'), /data-vera-button(?:=""|[\s>])/);
    assert.match(control(sized), /data-vera-button="sm"/, 'a size the page wrote stays');
    assert.ok(!control(inner).includes('data-vera-button'), `a control inside another custom element is that element's: ${inner}`);
    assert.match(control(off), /data-vera-look="none"/, 'the look opt-out reaches the control');
  });
}
