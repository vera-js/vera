/**
 * **@vera-components/repeater: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-repeater> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-repeater';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/repeater'), { tag: TAG });
  const named = [];
  for (const more of [{ props: { name: 'given' } }, { attributes: { name: 'given' } }, {}, { props: { name: undefined } }])
    named.push(/<vera-repeater[^>]*>/.exec((await renderToString(distUrl('vera-components/repeater'), { tag: TAG, ...more })).html)[0]);
  process.stdout.write(JSON.stringify({ html, named }));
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
    const a = await load('vera-components/repeater', '?copy=a');
    const b = await load('vera-components/repeater', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/repeater/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/repeater/element');
    const Class = defineAs('my-repeater');
    out.registered = typeof Class === 'function' && customElements.get('my-repeater') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-repeater');
    element.innerHTML = '<div data-vera-part="rows"><li><span data-vera-part="number"></span><input name="items[0][name]"><button data-vera-part="earlier">E</button><button data-vera-part="later">L</button><button data-vera-part="remove">R</button></li></div><template><li><span data-vera-part="number"></span><input name="items[0][name]"><button data-vera-part="earlier">E</button><button data-vera-part="later">L</button><button data-vera-part="remove">R</button></li></template><button data-vera-part="add">A</button><button type="button" data-vera-part="undo" hidden>U</button>';
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector('[data-vera-part="add"]').type === 'button' && element.querySelector('[data-vera-part="number"]').textContent === '1';
  } else if (SCENARIO === 'name') {
    await load('vera-components/repeater');
    const make = (give) => {
      const host = document.createElement(TAG);
      host.innerHTML = '<ol><li><input name="items[7][a]"></li><li><input name="items[7][a]"></li></ol><template><li><input name="items[0][a]"></li></template>';
      give(host);
      document.body.append(host);
      return host;
    };
    const names = (host) => [...host.querySelectorAll('ol input')].map((field) => field.name);
    const settle = async () => {
      flush();
      await new Promise((resolve) => dom.window.setTimeout(resolve, 5));
    };
    out.attribute = names(make((host) => host.setAttribute('name', 'items')));
    /** Read in the task that connects it: the name was there for the first count. */
    const given = make((host) => (host.name = 'items'));
    out.given = names(given);
    given.add();
    out.added = names(given);
    const late = make(() => {});
    out.none = names(late);
    late.name = 'items';
    await settle();
    out.late = names(late);
    out.gone = [];
    for (const none of [null, undefined]) {
      late.name = 'items';
      await settle();
      late.name = none;
      await settle();
      out.gone.push(late.hasAttribute('name'), make((host) => (host.name = none)).hasAttribute('name'));
    }
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/repeater');
    const element = document.createElement(TAG);
    element.innerHTML = '<div data-vera-part="rows"><li><span data-vera-part="number"></span><input name="items[0][name]"><button data-vera-part="earlier">E</button><button data-vera-part="later">L</button><button data-vera-part="copy">C</button><button data-vera-part="remove">R</button><button data-vera-part="fold" hidden>F</button><p data-vera-part="body">B</p></li></div><template><li><span data-vera-part="number"></span><input name="items[0][name]"><button data-vera-part="earlier">E</button><button data-vera-part="later">L</button><button data-vera-part="copy">C</button><button data-vera-part="remove">R</button></li></template><button data-vera-part="add">A</button><button type="button" data-vera-part="undo" hidden>U</button>';
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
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

  test('defineAs registers under the caller\'s tag, and the element serves the rows', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'the buttons are served and the row is numbered');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { repeaterSurface } = await import('../packages/components/repeater/src/repeater/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = repeaterSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = repeaterSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a name given as a property counts the rows as it connects, at an add and when it comes later; null and undefined are no name', () => {
    const { attribute, given, added, none, late, gone, said } = run('name');
    const counted = ['items[0][a]', 'items[1][a]'];
    assert.deepEqual(attribute, counted, 'CONTROL: the attribute');
    assert.deepEqual(given, counted);
    assert.deepEqual(added, [...counted, 'items[2][a]']);
    assert.deepEqual(none, ['items[7][a]', 'items[7][a]'], 'CONTROL: with no name nothing is counted');
    assert.deepEqual(late, counted);
    assert.deepEqual(gone, [false, false, false, false]);
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
  });

  test('a server writes the name it was given as a property on the tag (CONTROL: as an attribute; none, or undefined, writes none)', () => {
    const { named } = run('ssr');
    assert.deepEqual(named.map((tag) => / name="([^"]*)"/.exec(tag)?.[1] ?? null), ['given', 'given', null, null], named.join(' '));
  });
}
