/**
 * **@vera-components/mention-input: its two entries, as a page and a server meet them.** `.` registers
 * <vera-mention-input> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` sends the host and leaves what is in it
 * to the client.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-mention-input';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/mention-input'), { tag: TAG, attributes: { 'empty-label': 'None' } });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** jsdom computes no transform, filter or containment, so every ancestor reads as one that clips: the net's limit. */
  console.warn = console.error = (...args) => {
    /** Nor the line that the tag goes away, which `tests/mention-input-plain.test.mjs` holds. */
    if (!String(args[0]).includes('anchor-clipped') && !String(args[0]).trim().endsWith('(mention-input-tag-goes)')) said.push(String(args[0]));
  };
  /** jsdom has no popovers, and without them the element leaves the field alone. */
  const openNow = new Set();
  const { matches } = dom.window.Element.prototype;
  dom.window.Element.prototype.matches = function (selector) {
    return selector === ':popover-open' ? openNow.has(this) : matches.call(this, selector);
  };
  dom.window.HTMLElement.prototype.showPopover = function () {
    openNow.add(this);
  };
  dom.window.HTMLElement.prototype.hidePopover = function () {
    openNow.delete(this);
  };
  dom.window.Element.prototype.getClientRects = () => [1];
  /** jsdom lays nothing out, so a range has no box. */
  dom.window.Range.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
  const MARKUP = '<label>Comment <textarea></textarea></label><datalist><option value="ann">Ann Lee</option></datalist>';
  const settle = async () => {
    flush();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 0));
    flush();
  };
  const parts = (element) => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/mention-input', '?copy=a');
    const b = await load('vera-components/mention-input', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/mention-input/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/mention-input/element');
    const Class = defineAs('my-mention-input');
    out.registered = typeof Class === 'function' && customElements.get('my-mention-input') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-mention-input');
    element.innerHTML = MARKUP;
    document.body.append(element);
    await settle();
    out.parts = parts(element);
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/mention-input');
    const element = document.createElement(TAG);
    element.innerHTML = MARKUP;
    document.body.append(element);
    await settle();
    out.states = { 'at rest': parts(element) };
    const field = element.querySelector('textarea');
    field.focus();
    field.value = '@a';
    field.setSelectionRange(2, 2);
    field.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    await settle();
    out.states.open = parts(element);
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

  test('defineAs registers under the caller\'s tag, and the element serves the field in it', () => {
    const { registered, untouched, parts, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(parts, ['list', 'marks', 'more']);
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { mentionInputSurface } = await import('../packages/components/mention-input/src/mention-input/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = mentionInputSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = mentionInputSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and sends the host with none of our parts', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('empty-label="None"') && !html.includes('data-vera-part'), html);
  });
}
