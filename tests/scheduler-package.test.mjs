/**
 * **@vera-components/scheduler: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-scheduler> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-scheduler';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/scheduler'), { tag: TAG });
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
    const a = await load('vera-components/scheduler', '?copy=a');
    const b = await load('vera-components/scheduler', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/scheduler/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/scheduler/element');
    const Class = defineAs('my-scheduler');
    out.registered = typeof Class === 'function' && customElements.get('my-scheduler') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-scheduler');
    element.innerHTML = '<ol></ol>';
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelectorAll('ol > li[data-day]').length >= 28;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/scheduler');
    const element = document.createElement(TAG);
    element.innerHTML = `${['previous', 'next', 'today', 'heading'].map((name) => `<button type="button" data-vera-part="${name}"></button>`).join('')}<ol><li data-day="2026-12-03"><h3>3</h3><ul><li><a href="#">a</a></li><li data-end="2026-12-09">b</li></ul></li></ol>`;
    for (const [name, value] of [['date', '2026-12-03'], ['movable', ''], ['multiple', ''], ['selectable', '']]) element.setAttribute(name, value);
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
    element.querySelector('a').focus();
    element.querySelector('a').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'x', ctrlKey: true, bubbles: true }));
    out.states['an event cut'] = parts();
    element.querySelector('a').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    element.pick([element.querySelector('a').closest('li')]);
    const press = (type, x) => {
      const event = new window.MouseEvent(type, { bubbles: true, button: 0, buttons: 1, clientX: x, clientY: x });
      Object.defineProperty(event, 'pointerType', { value: 'mouse' });
      element.querySelector('h3').dispatchEvent(event);
    };
    out.states['an event picked'] = parts();
    /** jsdom has no layout: the day is where the press is. */
    element.querySelector('li[data-day="2026-12-03"]').getBoundingClientRect = () => ({ left: 0, right: 99, top: 0, bottom: 99, width: 99, height: 99 });
    press('pointerdown', 5);
    press('pointermove', 50);
    out.states['a box drawn'] = parts();
    press('pointerup', 50);
    const hours = { range: (day) => [day, day], step: (day, by) => day + by, serve: () => ({ placeAt: () => null, rectOf: () => ({ left: 0, top: 0, width: 9, height: 9 }), next: (place) => ({ ...place, time: '10:00' }), refresh: () => undefined, release: () => undefined }) };
    element.views = { hours };
    element.setAttribute('view', 'hours');
    flush();
    element.querySelector('a').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'x', ctrlKey: true, bubbles: true }));
    element.querySelector('a').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    out.states['led to a time'] = parts();
    element.views = { week: (await load('vera-components/scheduler/week')).week };
    element.setAttribute('view', 'week');
    flush();
    out.states['the week'] = parts();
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

  test('defineAs registers under the caller\'s tag, and the element fills in the days of its list', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'a month of days is in the list');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { schedulerSurface } = await import('../packages/components/scheduler/src/scheduler/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = schedulerSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = schedulerSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('data-vera-scheduler'), html);
  });
}
