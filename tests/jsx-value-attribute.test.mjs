/**
 * **JSX's `value` is controlled on `input`, `textarea` and `select`, and is the attribute on every other native element.**
 * Only those three have a value a person changes, so only there is the live one compared (`!value`); an `output` keeps it too, having no such attribute. On an `option`, a
 * `progress`, a `meter`, a `li`, a `data` or a `button` the property answers the attribute, or a default when there is none
 * ('' on an option with no text yet, 0 on a progress bar): bound to that default, a comparison finds nothing to write and
 * the attribute is lost. There null and undefined take the attribute away, and '' and 0 are written.
 *
 * Each row is asked of a written element, which the compiler maps, and of a tag component (`tag`), which the renderer maps
 * at run time; drawn in the browser, served, and adopted. The server runs in a child: it installs globals of its own.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { distUrl, load } from './dist.mjs';
import { hydrating } from './hydration.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'])
  globalThis[key] = dom.window[key];

const { transformJsx } = await load('jsx');
const { html } = await load('core');
const { spread } = await load('renderer/spread');
const { tag } = await load('renderer/tag');
const renderInto = await hydrating();

/** What each element is written as, around the attribute under test, and where it stands. */
const ELEMENTS = {
  option: (attribute) => `<select><option ${attribute}>{s.label}</option></select>`,
  progress: (attribute) => `<p><progress max="4" ${attribute}></progress></p>`,
  meter: (attribute) => `<p><meter ${attribute}></meter></p>`,
  li: (attribute) => `<ol><li ${attribute}>{s.label}</li></ol>`,
  data: (attribute) => `<p><data ${attribute}>{s.label}</data></p>`,
  button: (attribute) => `<p><button ${attribute}>{s.label}</button></p>`,
};
/** The same markup through a tag component: `<option …>` as `<T …>`. */
const asTag = (name, source) => source.replace(`<${name} `, '<T ').replace(`</${name}>`, '</T>');
const compile = (source) => transformJsx(`const view = (s) => (${source});`, 'case.jsx', { inject: false });
/** Compiled once per element and source, since two compilations are two templates (a tag component's source names no element). */
const views = new Map();
const viewOf = (name, source) => {
  const key = `${name} ${source}`;
  if (!views.has(key)) views.set(key, new Function('html', 'spread', 'T', `${compile(source)}\nreturn view;`)(html, spread, tag(Object.assign([name], { raw: [name] }))));
  return views.get(key);
};

const VALUES = [['an empty string', ''], ['zero', 0], ['a number', 3], ['text', 'a"b'], ['null', null], ['undefined', undefined]];
const written = (value) => (value === null || value === undefined ? null : String(value));

const SPELLINGS = { element: (name, source) => source, 'tag component': asTag };
const CASES = Object.entries(ELEMENTS).flatMap(([name, around]) =>
  Object.entries(SPELLINGS).flatMap(([spelling, spell]) =>
    VALUES.map(([what, value]) => ({ name, spelling, what, value, source: spell(name, around('value={s.v}')) }))));
const label = ({ name, spelling, what }) => `${name}, ${spelling}, ${what}`;

/** Every wrong case at once, so a red run names them all. */
const none = (wrong, checked) => {
  assert.equal(checked, CASES.length, 'CONTROL: every case was read');
  assert.deepEqual(wrong, []);
};
const holder = () => document.createElement('div');

test('the browser: the attribute is what was given, and none for null and undefined', () => {
  const wrong = [];
  for (const one of CASES) {
    const host = holder();
    let got;
    try {
      renderInto(viewOf(one.name, one.source)({ v: one.value, label: 'Label' }), host);
      got = host.querySelector(one.name).getAttribute('value');
    } catch (error) {
      got = `threw: ${error.message}`;
    }
    if (got !== written(one.value)) wrong.push(`${label(one)}: ${JSON.stringify(got)}`);
  }
  none(wrong, CASES.length);
});

const serve = `
  const { serializeTemplate } = await import('@verajs/ssr');
  const { html } = await import(${JSON.stringify(distUrl('core'))});
  const { spread } = await import(${JSON.stringify(distUrl('renderer/spread'))});
  const { tag } = await import(${JSON.stringify(distUrl('renderer/tag'))});
  const out = [];
  for (const { name, code, state } of JSON.parse(process.env.VERA_CASES)) {
    const T = tag(Object.assign([name], { raw: [name] }));
    out.push(serializeTemplate(new Function('html', 'spread', 'T', code + '\\nreturn view;')(html, spread, T)(state)));
  }
  process.stdout.write(JSON.stringify(out));`;
/** What the server answers for each case. Without `NODE_TEST_CONTEXT`, which would start the test harness in the child. */
const served = (() => {
  const env = { ...process.env, VERA_CASES: JSON.stringify(CASES.map(({ name, source, value }) => ({ name, code: compile(source), state: { v: value, label: 'Label' } }))) };
  delete env.NODE_TEST_CONTEXT;
  return JSON.parse(execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-'], { input: serve, encoding: 'utf8', env }));
})();

test('the server: the same attribute is in what it serves', () => {
  const wrong = [];
  served.forEach((markup, i) => {
    const host = holder();
    host.innerHTML = markup;
    const element = host.querySelector(CASES[i].name);
    assert.ok(element, `CONTROL: ${label(CASES[i])} is served: ${markup}`);
    const got = element.getAttribute('value');
    if (got !== written(CASES[i].value)) wrong.push(`${label(CASES[i])}: ${JSON.stringify(got)}`);
  });
  none(wrong, served.length);
});

test('adopted: the served element is kept, its attribute is right, and a later draw changes it and takes it away', () => {
  const wrong = [];
  served.forEach((markup, i) => {
    const one = CASES[i];
    const host = holder();
    host.innerHTML = markup;
    const element = host.querySelector(one.name);
    const view = viewOf(one.name, one.source);
    const reads = [];
    for (const value of [one.value, 2, null, 0, '']) {
      renderInto(view({ v: value, label: 'Label' }), host);
      if (host.querySelector(one.name) !== element) wrong.push(`${label(one)}: not adopted`);
      reads.push(host.querySelector(one.name).getAttribute('value'));
    }
    const right = [written(one.value), '2', null, '0', ''];
    if (JSON.stringify(reads) !== JSON.stringify(right)) wrong.push(`${label(one)}: ${JSON.stringify(reads)}`);
  });
  none(wrong, served.length);
});

test('what the attribute is for: an empty choice is the empty string, and a bar at 0 is a bar at 0', () => {
  const draw = (name, source, state) => {
    const host = holder();
    const view = viewOf(name, source);
    renderInto(view(state), host);
    return { element: host.querySelector(name), select: host.querySelector('select'), again: (next) => renderInto(view(next), host) };
  };
  for (const [spelling, spell] of Object.entries(SPELLINGS)) {
    const choice = draw('option', spell('option', ELEMENTS.option('value={s.v}')), { v: '', label: 'Choose one' });
    assert.equal(choice.select.value, '', `${spelling}: the select's value is '', not the label`);
    const bar = draw('progress', spell('progress', ELEMENTS.progress('value={s.v}')), { v: 0 });
    assert.equal(bar.element.position, 0, `${spelling}: at 0`);
    bar.again({ v: null });
    assert.equal(bar.element.position, -1, `${spelling}: null makes it indeterminate again`);
    bar.again({ v: 1 });
    assert.equal(bar.element.position, 0.25, `${spelling}: and a number a bar again`);
  }
});

test('a value written as text is the attribute, the empty one and the bare one too', () => {
  for (const attribute of ['value=""', 'value="x"', 'value']) {
    const host = holder();
    renderInto(viewOf('option', ELEMENTS.option(attribute))({ label: 'Label' }), host);
    assert.equal(host.querySelector('option').getAttribute('value'), attribute === 'value="x"' ? 'x' : '', attribute);
  }
});

const CONTROLS = {
  input: '<p><input value={s.v} /></p>',
  textarea: '<p><textarea value={s.v} /></p>',
  select: '<p><select value={s.v}><option value="">none</option><option value="b">b</option><option value="c">c</option></select></p>',
};
test('the Vite plugin and the compiler the page loads write the same binding', async () => {
  const { veraJsx } = await load('jsx');
  const plugin = veraJsx({ inject: false });
  const transform = typeof plugin.transform === 'function' ? plugin.transform : plugin.transform.handler;
  const source = 'const view = (s) => <p><progress value={s.v} /><input value={s.v} readOnly /></p>;';
  const out = await transform.call({ warn() {} }, source, 'case.jsx');
  for (const code of [typeof out === 'string' ? out : out.code, transformJsx(source, 'case.jsx', { inject: false })]) {
    assert.match(code, /<progress value=\$\{/);
    assert.match(code, /<input !value=\$\{/);
  }
});

test('CONTROL: input, textarea and select keep the comparison with what is live: what a person changed is put back', () => {
  for (const [name, source] of Object.entries(CONTROLS))
    for (const [spelling, spell] of Object.entries(SPELLINGS)) {
      const host = holder();
      const view = viewOf(name, spell(name, source));
      renderInto(view({ v: 'b' }), host);
      const control = host.querySelector(name);
      assert.equal(control.value, 'b', `${name}, ${spelling}`);
      control.value = 'c';
      renderInto(view({ v: 'b' }), host);
      assert.equal(control.value, 'b', `${name}, ${spelling}: put back`);
      if (name === 'input') assert.equal(control.hasAttribute('value'), false, 'and an input gets no attribute');
    }
});

test('CONTROL: an output has no value attribute, so its value is still the property: it shows what it is given', () => {
  for (const [spelling, spell] of Object.entries(SPELLINGS)) {
    const host = holder();
    const view = viewOf('output', spell('output', '<p><output value={s.v}></output></p>'));
    for (const value of [3, 0]) {
      renderInto(view({ v: value }), host);
      assert.equal(host.querySelector('output').textContent, String(value), spelling);
    }
  }
});
