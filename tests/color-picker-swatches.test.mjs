/**
 * **<vera-color-picker>'s swatches, through its built bundle in jsdom, both builds**: which one is checked, a chosen one's text and events,
 * opacity, a field that is off, one added later, what is given back, and what development says. Hexes alone: jsdom has no canvas to
 * read another color with. Real presses and arrow keys are the browser's rows.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const warned = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(color-picker-tag-goes)') ? goes : warned).push(String(args[0]));
/** jsdom says on its own console that it has no canvas; that is the net's limit. */
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

const { flush } = await load('core');
await load('vera-components/color-picker');
const settle = async () => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
};
const radio = (name, value, more = '') => `<label><input type="radio" name="s" value="${value}"${more}> ${name}</label>`;
const SWATCHES = radio('Rose', '#e11d48') + radio('Sea', '#0D9488');
const MIST = SWATCHES + radio('Mist', '#0d948880');
let host;
let events;
const field = () => host.querySelector('input:not([type="range"],[type="radio"])');
const one = (value) => host.querySelector(`input[type="radio"][value="${value}"]`);
const checked = () => host.querySelector('input[type="radio"]:checked')?.value ?? null;
const mount = async (value = '#e11d48', attributes = '', swatches = SWATCHES) => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  document.body.innerHTML = `<form><vera-color-picker ${attributes}><label>Color <input value="${value}"></label><fieldset data-vera-part="swatches"><legend>Brand</legend>${swatches}</fieldset></vera-color-picker></form>`;
  host = document.querySelector('vera-color-picker');
  await settle();
  events = [];
  for (const type of ['input', 'change']) host.addEventListener(type, (event) => event.target === field() && events.push(`${type} ${field().value}`));
};
const slide = (name, value) => {
  const input = host.querySelector(`[data-vera-part="${name}"]`);
  input.value = value;
  input.dispatchEvent(new win.Event('input', { bubbles: true }));
  input.dispatchEvent(new win.Event('change', { bubbles: true }));
};

test('the swatch of the served color is checked, and one that is chosen writes its color, input before change', async () => {
  await mount();
  assert.equal(checked(), '#e11d48');
  one('#0D9488').click();
  assert.deepEqual([field().value, checked(), events], ['#0d9488', '#0D9488', ['input #0d9488', 'change #0d9488']]);
  host.setAttribute('format', 'rgb');
  one('#e11d48').click();
  assert.equal(field().value, 'rgb(225 29 72)', 'in the format there is');
});

test('a color from elsewhere takes the mark along: a slider, typed text, an emptied field, a reset', async () => {
  await mount();
  slide('hue', '120');
  assert.equal(checked(), null, 'no swatch is of it');
  const type = (text) => {
    field().value = text;
    field().dispatchEvent(new win.Event('input', { bubbles: true }));
    field().dispatchEvent(new win.Event('change', { bubbles: true }));
  };
  type('#0d9488');
  assert.equal(checked(), '#0D9488');
  type('');
  assert.equal(checked(), null);
  document.querySelector('form').reset();
  await settle();
  assert.equal(checked(), '#e11d48');
});

test('a served check that is not of the field gives way to the field (CONTROL: with its own color it stays)', async () => {
  await mount('#e11d48', '', radio('Rose', '#e11d48') + radio('Sea', '#0d9488', ' checked'));
  assert.deepEqual([field().value, checked()], ['#e11d48', '#e11d48']);
  await mount('#0d9488', '', radio('Rose', '#e11d48') + radio('Sea', '#0d9488', ' checked'));
  assert.deepEqual([field().value, checked()], ['#0d9488', '#0d9488'], 'CONTROL');
});

test('with alpha a swatch has its opacity; without it, it is dropped', async () => {
  await mount('#e11d48', 'alpha', MIST);
  one('#0d948880').click();
  assert.deepEqual([field().value, checked()], ['#0d948880', '#0d948880']);
  /** Sea and Mist are one color then: the one that was pressed is checked. */
  await mount('#e11d48', '', MIST);
  for (const value of ['#0d948880', '#0D9488']) {
    one(value).click();
    assert.deepEqual([field().value, checked()], ['#0d9488', value]);
  }
});

test('a disabled field turns them off, and one the page disabled stays so', async () => {
  await mount('#e11d48', '', radio('Rose', '#e11d48') + radio('Sea', '#0d9488', ' disabled'));
  assert.deepEqual([one('#e11d48').disabled, one('#0d9488').disabled], [false, true], 'CONTROL');
  field().disabled = true;
  await settle();
  assert.deepEqual([one('#e11d48').disabled, one('#0d9488').disabled], [true, true]);
  field().disabled = false;
  await settle();
  assert.deepEqual([one('#e11d48').disabled, one('#0d9488').disabled], [false, true]);
});

test('one that is added later is served, and a group that comes later too', async () => {
  await mount();
  host.querySelector('fieldset').insertAdjacentHTML('beforeend', radio('Ink', '#1e293b'));
  one('#1e293b').click();
  assert.deepEqual([field().value, checked()], ['#1e293b', '#1e293b']);
  const group = host.querySelector('fieldset');
  group.replaceWith(group.cloneNode(true));
  await settle();
  assert.equal(checked(), '#1e293b', 'the new group is marked');
  one('#e11d48').click();
  assert.equal(field().value, '#e11d48');
});

test('taken out while it is off, the radio buttons are as the page wrote them, and write nothing more', async () => {
  await mount();
  field().disabled = true;
  await settle();
  const gone = host;
  assert.equal(one('#e11d48').disabled, true, 'CONTROL');
  gone.remove();
  await settle();
  assert.equal(one('#e11d48').hasAttribute('disabled'), false);
  field().disabled = false;
  one('#0D9488').click();
  assert.equal(field().value, '#e11d48');
});

test('development names a swatch with no color and one with no name (CONTROL: of good ones nothing is said)', async () => {
  await mount();
  assert.deepEqual(warned, [], 'CONTROL');
  await mount('#e11d48', '', '<input type="radio" name="s" value="#e11d48">' + radio('Nothing', ''));
  assert.deepEqual(['color-picker-swatch-name', 'color-picker-swatch-color'].map((code) => warned.filter((line) => line.includes(code)).length), isProduction ? [0, 0] : [1, 1]);
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<div data-vera-color-picker>/);
});
