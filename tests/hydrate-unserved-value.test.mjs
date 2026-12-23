/**
 * **A `.value` the server cannot serve is written when the page is adopted.** Adoption records a control's state and never
 * writes it, since a person may have typed before the script arrived. That is true of an `input`, a `textarea`, a `select`
 * and an `option`, whose value the server serves. On an `output`, a `progress`, a `meter`, a `li`, a `data` or a `button`
 * nobody types, and the server serves no property: recorded there, the value was never on the page, and a later draw with
 * the same value found nothing to change.
 *
 * Every row starts from what `@verajs/ssr` serves, written as a binding and as a spread's key, and is compared with a
 * client render. The server runs in a child: it installs globals of its own.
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

const ELEMENTS = {
  output: ['<p><output ', '></output></p>'],
  progress: ['<p><progress max="9" ', '></progress></p>'],
  meter: ['<p><meter max="9" ', '></meter></p>'],
  li: ['<ol><li ', '>x</li></ol>'],
  data: ['<p><data ', '>x</data></p>'],
  button: ['<p><button ', '>x</button></p>'],
  input: ['<p><input ', '></p>'],
  textarea: ['<p><textarea ', '></textarea></p>'],
  select: ['<p><select ', '><option value="5">5</option><option value="7">7</option></select></p>'],
  option: ['<select><option ', '>x</option></select>'],
};
const SPELLINGS = {
  '.value': '.value=${v}',
  '!value': '!value=${v}',
  "a spread's .value": "${spread({ '.value': v })}",
  "a spread's !value": "${spread({ '!value': v })}",
};
const UNSERVED = ['output', 'progress', 'meter', 'li', 'data', 'button'];
const CASES = Object.entries(ELEMENTS).flatMap(([name, [before, after]]) =>
  Object.entries(SPELLINGS).map(([spelling, binding]) => ({ name, spelling, source: `(v) => html\`${before}${binding}${after}\`` })));

/** Without `NODE_TEST_CONTEXT`, which would start the test harness in the child. */
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;
const served = JSON.parse(execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-'], {
  env,
  encoding: 'utf8',
  input: `const { serializeTemplate } = await import('@verajs/ssr');
const { html } = await import(${JSON.stringify(distUrl('core'))});
const { spread } = await import(${JSON.stringify(distUrl('renderer/spread'))});
process.stdout.write(JSON.stringify([${CASES.map(({ source }) => `serializeTemplate((${source})(5))`).join(',\n')}]));`,
}));

/** A page as served, not yet adopted: its element, and `draw`, whose first call adopts. */
const page = (i) => {
  const { name, spelling, source } = CASES[i];
  const host = document.createElement('div');
  host.innerHTML = served[i];
  const view = new Function('html', 'spread', `return ${source};`)(html, spread);
  const element = host.querySelector(name);
  const label = `${name}, ${spelling}`;
  assert.ok(element, `CONTROL: ${label} was served: ${served[i]}`);
  const draw = (v) => {
    renderInto(view(v), host);
    assert.equal(host.querySelector(name), element, `${label}: the served element is kept`);
    return element.value;
  };
  return { label, element, draw, view };
};
const indexes = (names) => CASES.flatMap(({ name }, i) => (names.includes(name) ? [i] : []));

test('adopted, the value is what a client render gives, and stays so on a later draw of the same value', () => {
  const wrong = [];
  for (const i of indexes(UNSERVED)) {
    const { label, draw, view } = page(i);
    const client = document.createElement('div');
    renderInto(view(5), client);
    const right = client.querySelector(CASES[i].name).value;
    assert.equal(String(right), '5', `CONTROL: ${label}, a client render`);
    const reads = [draw(5), draw(5), draw(3), draw(5)].map(String);
    if (reads.join() !== '5,5,3,5') wrong.push(`${label}: ${JSON.stringify(reads)}`);
  }
  assert.deepEqual(wrong, []);
});

test('CONTROL: what a person changed before the script arrived stands, in an input, a textarea, a select and an option', () => {
  const rows = indexes(['input', 'textarea', 'select', 'option']);
  assert.equal(rows.length, 16, 'four elements, four spellings');
  for (const i of rows) {
    const { label, element, draw } = page(i);
    assert.equal(element.value, '5', `${label}: served`);
    element.value = '7';
    assert.equal(draw(5), '7', `${label}: what was there is kept`);
  }
});

test("CONTROL: a component's `.value` is delivered to it, as before", () => {
  const got = [];
  dom.window.customElements.define('x-holds-value', class extends dom.window.HTMLElement {
    set value(v) { got.push(v); }
    get value() { return got.at(-1); }
  });
  const view = (v) => html`<p><x-holds-value .value=${v}></x-holds-value></p>`;
  const host = document.createElement('div');
  document.body.append(host);
  host.innerHTML = '<p><x-holds-value></x-holds-value></p>';
  const element = host.querySelector('x-holds-value');
  renderInto(view(5), host);
  assert.equal(host.querySelector('x-holds-value'), element, 'adopted');
  assert.deepEqual(got, [5], 'delivered, once');
  host.remove();
});
