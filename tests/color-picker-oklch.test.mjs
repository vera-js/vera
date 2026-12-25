/**
 * **<vera-color-picker space="oklch">, through the built `./oklch` bundle in jsdom, both builds**: the sliders' numbers for known colors, a color sRGB has
 * not held at the edge, the chroma that comes back, every hex through and back, and an element that does not ask for it. The painted area is
 * the browser's row: jsdom has no canvas.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

const warned = [];
/** But for the line that the tag goes away, which `color-picker-swatches.test.mjs` holds. */
console.warn = (...args) => String(args[0]).trim().endsWith('(color-picker-tag-goes)') || warned.push(String(args[0]));
/** jsdom says on its own console that it has no canvas; that is the net's limit. */
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

const { flush } = await load('core');
await load('vera-components/color-picker/oklch');
let host;
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const field = () => host.querySelector('input:not([type="range"])');
const sliders = () => ['saturation', 'brightness', 'hue'].map((name) => Number(part(name).value));
const mount = async (value, attributes = 'space="oklch"') => {
  document.body.innerHTML = `<vera-color-picker ${attributes}><label>Color <input value="${value}"></label></vera-color-picker>`;
  host = document.body.firstElementChild;
  flush();
  await new Promise((resolve) => setTimeout(resolve, 5));
};
const type = (text) => {
  field().value = text;
  for (const kind of ['input', 'change']) field().dispatchEvent(new win.Event(kind, { bubbles: true }));
};
const slide = (name, value) => {
  part(name).value = value;
  for (const kind of ['input', 'change']) part(name).dispatchEvent(new win.Event(kind, { bubbles: true }));
};

test('chroma across, lightness up, and the hue, by known colors; without space="oklch" the element is the plain one', async () => {
  await mount('#3366ff');
  assert.deepEqual(['saturation', 'brightness', 'hue'].map((name) => part(name).getAttribute('aria-label')), ['Chroma', 'Lightness', 'Hue']);
  assert.equal(field().value, '#3366ff', 'the served text is left alone');
  for (const [hex, ...numbers] of [['#3366ff', 71, 57, 265], ['#ff0000', 78, 63, 29], ['#00ffff', 47, 91, 195], ['#ff00ff', 98, 70, 328], ['#ffffff', 0, 100, 328], ['#808080', 0, 60, 328]]) {
    type(hex);
    assert.deepEqual(sliders(), numbers, `${hex}, a gray with the hue there was`);
  }
  await mount('#3366ff', 'space="oklch" saturation-text="Strength"');
  assert.equal(part('saturation').getAttribute('aria-label'), 'Strength');
  await mount('#3366ff', '');
  assert.deepEqual([part('saturation').getAttribute('aria-label'), ...sliders(), host.querySelector('canvas')], ['Saturation', 80, 100, 225, null], 'CONTROL');
  assert.deepEqual(warned, []);
});

test('more chroma than there is stands at the edge, and what is written is what is shown', async () => {
  await mount('#3366ff', 'space="oklch" format="oklch"');
  slide('brightness', '50');
  assert.equal(field().value, 'oklch(0.5 0.2338 265.28)', 'CONTROL: there is room at this lightness');
  slide('saturation', '100');
  assert.deepEqual([field().value, ...sliders()], ['oklch(0.5 0.2808 265.28)', 85, 50, 265]);
  assert.equal(host.style.getPropertyValue('--vera-color-picker-color'), '#163dff');
  assert.match(part('saturation').getAttribute('aria-valuetext'), /^85%, #163dff$/);
});

test('the chroma that was chosen is back after a hue or a lightness with less (CONTROL: chosen again there, the lesser one stays)', async () => {
  await mount('#3366ff');
  slide('hue', '142');
  assert.deepEqual([field().value, ...sliders()], ['#0f9200', 58, 57, 142]);
  slide('hue', '265');
  assert.deepEqual([field().value, ...sliders()], ['#3166ff', 71, 57, 265]);
  slide('brightness', '100');
  assert.deepEqual([field().value, sliders()[0]], ['#ffffff', 0]);
  slide('brightness', '57');
  assert.equal(sliders()[0], 71);
  slide('hue', '142');
  slide('saturation', '58');
  slide('hue', '265');
  assert.equal(sliders()[0], 58, 'CONTROL');
});

test('black is black at any chroma', async () => {
  await mount('#3366ff', 'space="oklch" format="oklch"');
  slide('brightness', '0');
  assert.equal(field().value, 'oklch(0 0 0)');
});

test('every color of sRGB is in it: a hex goes through the channels and back unchanged (every 17th step of each)', async () => {
  await mount('#000000', 'space="oklch" alpha');
  let checked = 0;
  for (let r = 0; r < 256; r += 17)
    for (let g = 0; g < 256; g += 17)
      for (let b = 0; b < 256; b += 17) {
        const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
        /** Upper case, so the text that comes back is one the element wrote. */
        type(hex.toUpperCase());
        assert.equal(field().value, hex);
        checked++;
      }
  assert.equal(checked, 16 ** 3);
  type('#3366FF80');
  assert.equal(field().value, '#3366ff80', 'with its opacity');
});
