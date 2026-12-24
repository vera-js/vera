/**
 * **@vera-components/relative-time: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-relative-time> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` leaves the author's text as it is.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-relative-time';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;
const INNER = '<time datetime="2016-03-01">March 1, 2016</time>';

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/relative-time'), { tag: TAG, children: INNER });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** But for the line that the tag goes away, which `relative-time.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(relative-time-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/relative-time', '?copy=a');
    const b = await load('vera-components/relative-time', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/relative-time/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/relative-time/element');
    const Class = defineAs('my-relative-time');
    out.registered = typeof Class === 'function' && customElements.get('my-relative-time') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-relative-time');
    element.lang = 'en';
    element.innerHTML = INNER;
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.text = element.textContent;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/relative-time');
    const element = document.createElement(TAG);
    element.lang = 'en';
    element.innerHTML = INNER;
    document.body.append(element);
    flush();
    out.text = element.textContent;
    out.children = element.childNodes.length;
    out.marks = element.querySelectorAll('[data-vera-part]').length;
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

  test('defineAs registers under the caller\'s tag, and the author\'s text is written there', () => {
    const { registered, untouched, text, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(text, 'Mar 1, 2016');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): the element adds no node and no part, core observes no attribute (its own
   * observer hears them), and what the source lists as heard is what `surface.ts` declares, so a name added to one and
   * not to the other is red here, in the change that made it.
   */
  test('the element adds nothing, and every attribute it hears on its host is declared, and every declared one heard', async () => {
    const { relativeTimeSurface } = await import('../packages/components/relative-time/src/relative-time/surface.ts');
    const { text, children, marks, observed, said } = run('surface');
    assert.equal(text, 'Mar 1, 2016', 'CONTROL: the text was written');
    assert.equal(children, 1, 'the author wrote one child, and there is one');
    assert.equal(marks, 0);
    assert.deepEqual(relativeTimeSurface.parts, []);
    assert.deepEqual(observed, []);
    const source = ['element.ts', 'relative-time/words.ts'].map((file) => readFileSync(new URL(`../packages/components/relative-time/src/${file}`, import.meta.url), 'utf8')).join('\n');
    /** The lists the observer is given (HEARD, and the lists spread into it), read as text: each is one array of strings. */
    const lists = [...source.matchAll(/^(?:export )?const (?:HEARD|DATE|TIME|HOW|NAMED|NAMES) = \[([^\]]*)\];$/gm)];
    const heard = new Set(lists.flatMap(([, list]) => [...list.matchAll(/'([a-z-]+)'/g)].map((match) => match[1])));
    /** Heard on the author's own element, and the platform's `lang`: neither is this element's to declare. */
    for (const theirs of ['datetime', 'lang']) assert.ok(heard.delete(theirs), `CONTROL: ${theirs} is in the lists read`);
    assert.ok(heard.size > 0, 'CONTROL: the host attributes were found');
    assert.deepEqual([...heard].sort(), relativeTimeSurface.attributes.map((attribute) => attribute.name).sort());
    assert.deepEqual(said, []);
  });

  test("a server imports \".\" through @verajs/ssr and leaves the author's text: it knows no reader", () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes(INNER), html);
  });
}
