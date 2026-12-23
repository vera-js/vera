/**
 * **`.open` on a `<details>` and a `<dialog>` is served as the attribute.** The property reflects, so the two are one
 * state. Adoption records `open` and never writes it, since a person may have opened or closed the panel before the script
 * arrived: a server that dropped the binding served the panel closed, and it stayed closed. Every other reflected boolean
 * written as a property is still the client's to write, and adoption writes it.
 *
 * Served by `@verajs/ssr` in a child, which installs globals of its own, and read against what a client render gives.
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

const { html } = await load('core');
const { spread } = await load('renderer/spread');
const renderInto = await hydrating();

const VALUES = [['true', true], ['false', false], ['0', 0], ["''", ''], ["'x'", 'x'], ['null', null], ['undefined', undefined]];
/**
 * What is written in the tag: the binding alone, and beside an `open` of the author's. A spread BEFORE an attribute written
 * after it is not asked: the server keeps that attribute for every key a spread takes away, not for `open` alone.
 */
const BINDINGS = {
  '.open': '.open=${v}',
  '!open': '!open=${v}',
  "a spread's .open": "${spread({ '.open': v })}",
  "a spread's !open": "${spread({ '!open': v })}",
};
const BESIDE = {
  alone: (binding) => binding,
  'after a written open': (binding) => `open ${binding}`,
  'after a written open=""': (binding) => `open="" ${binding}`,
  'before a written open': (binding) => `${binding} open`,
};
const PANELS = { details: '<summary>s</summary>text', dialog: 'text' };
const CASES = Object.entries(PANELS).flatMap(([name, content]) =>
  Object.entries(BINDINGS).flatMap(([spelling, binding]) =>
    Object.entries(BESIDE).filter(([where]) => !(binding.includes('spread') && where === 'before a written open')).flatMap(([where, put]) =>
      VALUES.map(([what, value]) => ({ name, value, what, label: `${name}, ${spelling}, ${where}, ${what}`, source: `(v) => html\`<p>a</p><${name} ${put(binding)}>${content}</${name}>\`` })))));
const text = (value) => (value === undefined ? 'undefined' : JSON.stringify(value));

const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;
/** The markup of each source, called with its value's source text. */
const serve = (calls) => JSON.parse(execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-'], {
  env,
  encoding: 'utf8',
  input: `const { serializeTemplate } = await import('@verajs/ssr');
const { html } = await import(${JSON.stringify(distUrl('core'))});
const { spread } = await import(${JSON.stringify(distUrl('renderer/spread'))});
process.stdout.write(JSON.stringify([${calls.map(({ source, value }) => `serializeTemplate((${source})(${text(value)}))`).join(',\n')}]));`,
}));
const served = serve(CASES);

const views = new Map();
const viewOf = (source) => {
  if (!views.has(source)) views.set(source, new Function('html', 'spread', `return ${source};`)(html, spread));
  return views.get(source);
};
const page = (markup) => {
  const host = document.createElement('div');
  host.innerHTML = markup;
  return host;
};

test('served: open exactly when a client render has it open, with one attribute at most', () => {
  const wrong = [];
  let open = 0;
  CASES.forEach(({ name, value, label, source }, i) => {
    const client = document.createElement('div');
    renderInto(viewOf(source)(value), client);
    const right = client.querySelector(name).hasAttribute('open');
    assert.equal(right, !!value, `CONTROL: ${label}, a client render`);
    if (right) open++;
    const element = page(served[i]).querySelector(name);
    assert.ok(element, `CONTROL: ${label} was served: ${served[i]}`);
    if (element.hasAttribute('open') !== right || (served[i].match(/\sopen\b/g) ?? []).length > 1) wrong.push(`${label}: ${served[i]}`);
  });
  assert.equal(open, (CASES.length / VALUES.length) * 2, 'CONTROL: true and a text open it');
  assert.deepEqual(wrong, []);
});

test('adopted: the element is kept, it is as a client render has it, and nothing is written to it', () => {
  CASES.forEach(({ name, value, label, source }, i) => {
    const host = page(served[i]);
    const element = host.querySelector(name);
    const seen = new dom.window.MutationObserver(() => {});
    seen.observe(element, { attributes: true });
    renderInto(viewOf(source)(value), host);
    assert.equal(host.querySelector(name), element, `${label}: kept`);
    assert.equal(element.open, !!value, label);
    assert.equal(seen.takeRecords().length, 0, `${label}: no write`);
    seen.disconnect();
  });
});

test('what a person did before the script arrived stands: a panel they closed stays closed, one they opened stays open', () => {
  CASES.forEach(({ name, value, label, source }, i) => {
    const host = page(served[i]);
    const element = host.querySelector(name);
    assert.equal(element.open, !!value, `CONTROL: ${label}, as served`);
    element.open = !value;
    renderInto(viewOf(source)(value), host);
    assert.equal(host.querySelector(name), element, `${label}: kept`);
    assert.equal(element.open, !value, label);
  });
});

test('CONTROL: `.open` elsewhere, and every other boolean written as a property, is served as nothing', () => {
  const calls = [
    ...['<div .open=${v}></div>', '<div !open=${v}></div>', "<div ${spread({ '.open': v })}></div>", '<x-none .open=${v}></x-none>', "<x-none ${spread({ '.open': v })}></x-none>",
      '<div .hidden=${v}></div>', '<button .disabled=${v}></button>', '<input .open=${v}>', "<input ${spread({ '.open': v })}>", '<details .hidden=${v}></details>', "<details ${spread({ '.hidden': v })}></details>"],
  ].map((markup) => ({ markup, source: `(v) => html\`${markup}\``, value: true }));
  serve(calls).forEach((got, i) => assert.doesNotMatch(got, /open|hidden|disabled/, calls[i].markup));
  const [asked] = serve([{ source: '(v) => html`<div ?hidden=${v}></div>`', value: true }]);
  assert.match(asked, /hidden=""/, 'and `?hidden` is served');
});
