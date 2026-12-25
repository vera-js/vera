/**
 * **@vera-components/calendar: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-calendar> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-calendar';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/calendar'), { tag: TAG, attributes: { value: '2026-12-02', lang: 'en-US' } });
  const { html: unknown } = await renderToString(distUrl('vera-components/calendar'), { tag: TAG, attributes: { lang: 'en-US' } });
  const { html: wordless } = await renderToString(distUrl('vera-components/calendar'), { tag: TAG, attributes: { value: '2026-12-02' } });
  const fitted = [];
  for (const weeks of [{}, { weeks: 'fit' }]) fitted.push((await renderToString(distUrl('vera-components/calendar'), { tag: TAG, attributes: { month: '2026-02', lang: 'en-US', ...weeks } })).html);
  const { html: iconed } = await renderToString(distUrl('vera-components/calendar'), { tag: TAG, attributes: { value: '2026-12-02', lang: 'en-US' }, props: { previousIcon: (await load('core')).html`<svg class="mine"></svg>` } });
  const named = [];
  for (const more of [{ props: { name: 'when' } }, { attributes: { name: 'when' } }, {}, { props: { name: undefined } }])
    named.push(/<vera-calendar[^>]*>/.exec((await renderToString(distUrl('vera-components/calendar'), { tag: TAG, ...more })).html)[0]);
  process.stdout.write(JSON.stringify({ html, unknown, wordless, iconed, named, fitted }));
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
    const a = await load('vera-components/calendar', '?copy=a');
    const b = await load('vera-components/calendar', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/calendar/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/calendar/element');
    const Class = defineAs('my-calendar');
    out.registered = typeof Class === 'function' && customElements.get('my-calendar') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-calendar');
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector('[data-vera-part="grid"]') !== null;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/calendar');
    const element = document.createElement(TAG);
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
    element.weekNumbers = '';
    flush();
    out.states['with week numbers'] = parts();
    element.months = '2';
    flush();
    out.states['with two months'] = parts();
    element.monthMenus = '';
    flush();
    out.states['with menus'] = parts();
    element.nextIcon = document.createElement('i');
    flush();
    out.states['with an icon'] = parts();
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

  test('defineAs registers under the caller\'s tag, and the element renders its part', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'the grid is in the element');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { calendarSurface } = await import('../packages/components/calendar/src/calendar/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = calendarSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = calendarSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server renders the month when it knows the date and the language, and never today; else it leaves the element empty', () => {
    const { html, unknown, wordless } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('data-date="2026-12-02"') && html.includes('December 2026'), html);
    assert.ok(!html.includes('aria-current'), 'today is the reader\'s');
    for (const empty of [unknown, wordless]) {
      assert.ok(empty.includes(`<${TAG}`), empty);
      assert.ok(!empty.includes('<table'), empty);
    }
  });

  test('a server draws only the rows the month needs with weeks="fit" (CONTROL: six without)', () => {
    const { fitted } = run('ssr');
    /** One more, over the columns. */
    assert.deepEqual(fitted.map((html) => html.match(/<tr[ >]/g).length - 1), [6, 4]);
  });

  test('a server draws an icon it was given as a property, in place of the character (CONTROL: the other button has ours)', () => {
    const { iconed } = run('ssr');
    const [previous, next] = iconed.match(/<button[^]*?<\/button>/g);
    assert.ok(previous.includes('<svg class="mine">') && !previous.includes('‹'), previous);
    assert.ok(next.includes('›'), next);
  });

  test('a server writes the name it was given as a property on the tag (CONTROL: as an attribute; none, or undefined, writes none)', () => {
    const { named } = run('ssr');
    assert.deepEqual(named.map((tag) => / name="([^"]*)"/.exec(tag)?.[1] ?? null), ['when', 'when', null, null], named.join(' '));
  });
}
