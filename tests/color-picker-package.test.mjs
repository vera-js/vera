/**
 * **@vera-components/color-picker: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-color-picker> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-color-picker';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/color-picker'), { tag: TAG });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** But for the line that the tag goes away, which `tests/color-picker-plain.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(color-picker-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/color-picker', '?copy=a');
    const b = await load('vera-components/color-picker', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'oklch-first' || SCENARIO === 'oklch-late' || SCENARIO === 'oklch-twice') {
    const oklch = ['vera-components/color-picker/oklch', '?copy=a'];
    const plain = ['vera-components/color-picker', '?copy=b'];
    for (const entry of { 'oklch-first': [oklch, plain], 'oklch-late': [plain, oklch], 'oklch-twice': [oklch, [oklch[0], '?copy=c']] }[SCENARIO]) await load(...entry);
    document.body.innerHTML = '<vera-color-picker space="oklch"><input value="#3366ff"></vera-color-picker>';
    flush();
    await new Promise((resolve) => setTimeout(resolve, 5));
    out.name = document.querySelector('[data-vera-part="saturation"]').getAttribute('aria-label');
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/color-picker/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/color-picker/element');
    const Class = defineAs('my-color-picker');
    out.registered = typeof Class === 'function' && customElements.get('my-color-picker') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-color-picker');
    element.innerHTML = '<input value="#3366ff">';
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector('[data-vera-part="hue"]')?.value === '225';
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/color-picker');
    const element = document.createElement(TAG);
    element.setAttribute('alpha', '');
    element.innerHTML = '<input value="#3366ff"><div role="radiogroup" aria-label="Brand" data-vera-part="swatches"><label><input type="radio" name="s" value="#3366ff"> Blue</label></div>';
    /** jsdom has no eyedropper; with one the button is made. */
    dom.window.EyeDropper = class {};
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

  test('"./oklch" first: the area is OKLCH\'s and "." stands down without a word; after "." it changes nothing and says so; two copies are named', () => {
    /** jsdom says of itself that it has no canvas. */
    const codes = ({ said }) => said.filter((line) => !line.includes('Not implemented')).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line);
    const [first, late, twice] = ['oklch-first', 'oklch-late', 'oklch-twice'].map(run);
    assert.deepEqual([first.name, late.name, twice.name], ['Chroma', 'Saturation', 'Chroma']);
    assert.deepEqual([first, late, twice].map(codes), isProduction ? [[], [], []] : [[], ['color-picker-oklch-too-late', 'color-picker-no-oklch'], ['defined-twice']]);
  });

  test('"./element" registers nothing at import, and exports only defineAs', () => {
    const { exports, untouched, said } = run('element');
    assert.deepEqual(exports, ['defineAs']);
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(said, []);
  });

  test('defineAs registers under the caller\'s tag, and the element serves the field', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'the hue slider stands at the hue of the field');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { colorPickerSurface } = await import('../packages/components/color-picker/src/color-picker/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = colorPickerSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = colorPickerSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
  });
}
