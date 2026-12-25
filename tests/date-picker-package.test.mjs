/**
 * **@vera-components/date-picker: its two entries, as a page and a server meet them.** `.` registers <vera-date-picker>
 * once however many copies load, and <vera-calendar> with it; `./element` registers neither at import, its `defineAs`
 * registers under the caller's tag, and opening it with no calendar on the page opens nothing and says so; a server
 * importing `.` through `@verajs/ssr` sends the host and leaves what is in it to the client.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-date-picker';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/date-picker'), { tag: TAG, attributes: { 'trigger-label': 'Open' } });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** But for the line that the tag goes away, which `tests/date-picker-plain.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(date-picker-tag-goes)') || said.push(String(args[0]));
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
    const a = await load('vera-components/date-picker', '?copy=a');
    const b = await load('vera-components/date-picker', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
    out.calendar = customElements.get('vera-calendar') !== undefined;
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/date-picker/element')).sort();
    out.untouched = customElements.get(TAG) === undefined && customElements.get('vera-calendar') === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/date-picker/element');
    const Class = defineAs('my-date-picker');
    out.registered = typeof Class === 'function' && customElements.get('my-date-picker') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-date-picker');
    element.innerHTML = '<input type="date" aria-label="Departure">';
    document.body.append(element);
    await settle();
    out.parts = parts(element);
    out.before = [...said];
    const event = new dom.window.Event('beforetoggle', { cancelable: true });
    event.newState = 'open';
    out.opens = element.querySelector('[data-vera-part="popup"]').dispatchEvent(event);
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/date-picker');
    const element = document.createElement(TAG);
    element.innerHTML = '<input type="date" aria-label="Departure">';
    document.body.append(element);
    await settle();
    const served = async (markup, attributes = '') => {
      const holder = document.createElement('div');
      holder.innerHTML = `<${TAG}${attributes}><input type="date" aria-label="Departure">${markup}</${TAG}>`;
      document.body.append(holder);
      await settle();
      const event = new dom.window.Event('beforetoggle', { cancelable: true });
      event.newState = 'open';
      holder.querySelector('[data-vera-part="popup"]').dispatchEvent(event);
      /** The calendar's parts are its own. */
      for (const calendar of holder.querySelectorAll('vera-calendar')) calendar.replaceChildren();
      return parts(holder);
    };
    out.states = {
      'at rest': parts(element),
      'with a clear button': await served('', ' clear-label="Clear"'),
      'a popover of the page\'s, with a preset': await served('<div popover data-vera-part="popup"><vera-calendar></vera-calendar><button type="button" data-vera-part="preset" value="today">Today</button></div>'),
    };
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

  test('two copies of "." register one class, and the calendar; development says defined-twice once', () => {
    const { one, calendar, said } = run('twice');
    assert.equal(one, true, 'both copies export the registered class');
    assert.equal(calendar, true, '<vera-calendar> comes with it');
    const lines = said.filter((line) => line.includes('defined-twice'));
    assert.equal(lines.length, isProduction ? 0 : 1, said.join(' | '));
    assert.deepEqual(said.filter((line) => !line.includes('defined-twice')), [], 'nothing else is said');
    if (!isProduction) assert.match(lines[0], /^\[vera\] /);
  });

  test('"./element" registers nothing at import, and exports only defineAs', () => {
    const { exports, untouched, said } = run('element');
    assert.deepEqual(exports, ['defineAs']);
    assert.equal(untouched, true, `<${TAG}> and <vera-calendar> stay free`);
    assert.deepEqual(said, []);
  });

  test('defineAs registers under the caller\'s tag; with no calendar on the page it opens nothing, and says so', () => {
    const { registered, untouched, parts, before, opens, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(parts, ['popup', 'trigger']);
    assert.deepEqual(before, [], 'CONTROL: nothing said until it is asked to open');
    assert.equal(opens, false);
    assert.equal(said.length, 1);
    assert.match(said[0], /^\[vera\] .*date-picker-no-calendar/);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`, and
   * every attribute the element observes is declared. `point` is made only over a transformed trigger in an engine that
   * places it wrong, which jsdom is not.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { datePickerSurface } = await import('../packages/components/date-picker/src/date-picker/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = datePickerSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    assert.deepEqual(rendered.filter((name) => !parts.includes(name)), [], 'a part rendered and not declared: add it to surface.ts with the element');
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), ['point'], 'a part declared and rendered in no state the scenario drives');
    const declared = datePickerSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server sends the host with its attributes and none of our parts', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`) && html.includes('trigger-label="Open"'), html);
    assert.ok(!html.includes('data-vera-part'), html);
  });
}
