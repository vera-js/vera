/**
 * **@vera-components/notification-center: its two entries, as a page and a server meet them.** `.` registers <vera-notification-center> once
 * however many copies load; `./element` registers nothing at import, and its `defineAs` registers under the caller's tag; a
 * server importing `.` through `@verajs/ssr` sends the host and leaves what is in it to the client.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-notification-center';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;
/** Every part an author writes; the row with no word of its own gets ours. */
const MARKUP =
  '<button type="button" popovertarget="inbox" data-vera-part="trigger">Notifications <span data-vera-part="count"></span></button>' +
  '<div id="inbox" popover data-vera-part="popup" aria-label="Notifications"><button type="button" data-vera-part="read-all">All</button>' +
  '<ul><li data-unread><a href="#a">A</a><button type="button" data-vera-part="read">Read</button></li></ul><p data-vera-part="empty">None</p></div>';

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/notification-center'), { tag: TAG, attributes: { max: '9' } });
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
  const settle = async () => {
    flush();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 0));
    flush();
  };
  const parts = (element) => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/notification-center', '?copy=a');
    const b = await load('vera-components/notification-center', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/notification-center/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/notification-center/element');
    const Class = defineAs('my-notification-center');
    out.registered = typeof Class === 'function' && customElements.get('my-notification-center') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-notification-center');
    element.innerHTML = MARKUP;
    document.body.append(element);
    await settle();
    out.parts = parts(element);
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/notification-center');
    const element = document.createElement(TAG);
    element.innerHTML = MARKUP;
    document.body.append(element);
    await settle();
    out.states = { 'at rest': parts(element) };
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

  test('two copies of "." register one class; development says defined-twice once', () => {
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

  test('defineAs registers under the caller\'s tag, and that element serves its rows', () => {
    const { registered, untouched, parts, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(parts, ['count', 'empty', 'popup', 'read', 'read-all', 'trigger', 'unread'], 'unread is ours');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`, and
   * every attribute the element observes is declared. `point` is made only over a transformed trigger in an engine that
   * places it wrong, which jsdom is not.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { notificationCenterSurface } = await import('../packages/components/notification-center/src/notification-center/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = notificationCenterSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    assert.deepEqual(rendered.filter((name) => !parts.includes(name)), [], 'a part rendered and not declared: add it to surface.ts with the element');
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), ['point'], 'a part declared and rendered in no state the scenario drives');
    const declared = notificationCenterSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server sends the host with its attributes and none of our parts', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`) && html.includes('max="9"'), html);
    assert.ok(!html.includes('data-vera-part'), html);
  });
}
