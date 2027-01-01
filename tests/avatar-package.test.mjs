/**
 * **@vera-components/avatar: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-avatar> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-avatar';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/avatar'), { tag: TAG, attributes: { name: 'Ada Lovelace' } });
  const withImage = await renderToString(distUrl('vera-components/avatar'), { tag: TAG, children: '<img src="/ada.png" alt="Ada Lovelace">' });
  const noSource = await renderToString(distUrl('vera-components/avatar'), { tag: TAG, children: '<img alt="Ada Lovelace">' });
  process.stdout.write(JSON.stringify({ html, withImage: withImage.html, noSource: noSource.html }));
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
    const a = await load('vera-components/avatar', '?copy=a');
    const b = await load('vera-components/avatar', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/avatar/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/avatar/element');
    const Class = defineAs('my-avatar');
    out.registered = typeof Class === 'function' && customElements.get('my-avatar') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-avatar');
    element.setAttribute('name', 'Ada Lovelace');
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector('[data-vera-part="fallback"]') !== null;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/avatar');
    const element = document.createElement(TAG);
    element.setAttribute('name', 'Ada Lovelace');
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
    /** The status is the author's: written by the page, kept by the element. */
    element.insertAdjacentHTML('beforeend', '<span data-vera-part="status">Online</span>');
    flush();
    out.states['with a status'] = parts();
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
    assert.equal(rendered, true, 'the fallback is in the element');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { avatarSurface } = await import('../packages/components/avatar/src/avatar/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = avatarSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = avatarSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr: initials where there is no image, the author\'s <img> alone where there is one', () => {
    const { html, withImage, noSource } = run('ssr');
    assert.ok(html.includes(`<${TAG}`) && html.includes('data-vera-avatar-host'), html);
    assert.match(html, /data-vera-part="fallback"[^>]*role="img"[^>]*aria-label="Ada Lovelace"/);
    assert.match(html.replace(/<!--.*?-->/g, ''), />AL<\/span>/);
    assert.match(withImage, /<img src="\/ada\.png" alt="Ada Lovelace" data-vera-avatar(?:="")?>/, 'marked, so it has its look before the script comes, and with no state, which only the script can tell');
    assert.match(noSource, /<img alt="Ada Lovelace" data-vera-avatar="failed">/, 'with no source it has failed, and a server can tell');
    assert.equal(withImage.includes('data-vera-part="fallback"'), false, 'a server cannot know the image failed');
  });
}
