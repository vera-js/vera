/**
 * **<vera-image-cropper>'s turn, through its built bundle in jsdom, both builds**: the buttons, the typed field, the events and their order,
 * what is said, a reset, a field that is off, and what is given back. The picture's size is planted, since jsdom loads none; what is seen and
 * what `toFile` draws are the browser's rows (`tests/browser/image-cropper-turn.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const warned = [];
console.warn = (...args) => warned.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

const { flush } = await load('core');
await load('vera-components/image-cropper');

const settle = async () => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
};
const SIDES = ['left', 'top', 'width', 'height'];
const FIELD = '<input type="number" data-vera-part="turn" min="0" max="270" step="90" value="TURN">';
const BUTTONS = '<button data-vera-part="turn-left" hidden>L</button><button data-vera-part="turn-right" hidden>R</button><p role="status" data-vera-part="turned"></p>';
let host;
let events;
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const values = () => SIDES.map((side) => Number(part(side).value));
/** 400 by 200 pixels. */
const mount = async (attributes = '', crop = [10, 20, 30, 40], more = FIELD.replace('TURN', '0') + BUTTONS) => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  /** Outside the page until the picture has its size: the element is served as it comes in. */
  const holder = document.createElement('div');
  holder.innerHTML = `<form><vera-image-cropper ${attributes}><div data-vera-part="picture"><img alt=""></div>${SIDES.map((side, i) => `<input type="number" step="any" data-vera-part="${side}" value="${crop[i]}">`).join('')}${more}</vera-image-cropper></form>`;
  host = holder.querySelector('vera-image-cropper');
  const image = host.querySelector('img');
  Object.defineProperty(image, 'naturalWidth', { value: 400 });
  Object.defineProperty(image, 'naturalHeight', { value: 200 });
  document.body.replaceChildren(...holder.childNodes);
  events = [];
  document.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    events.push('submit');
  });
  await settle();
  for (const type of ['input', 'change']) host.addEventListener(type, (event) => events.push(`${type} ${event.target.getAttribute('data-vera-part')} ${event.target.value}`));
};
const type = (name, value, kinds = ['input', 'change']) => {
  part(name).value = value;
  for (const kind of kinds) part(name).dispatchEvent(new win.Event(kind, { bubbles: true }));
};

test('a button turns by a quarter each press: the numbers are of the picture as it is seen, and four presses put them back', async () => {
  await mount();
  assert.deepEqual([part('turn-left').hidden, part('turn-right').hidden], [false, false], 'shown once they work');
  assert.equal(host.getAttribute('data-vera-image-cropper'), '', 'CONTROL: upright');
  const seen = [];
  for (let i = 0; i < 4; i++) {
    part('turn-right').click();
    seen.push([part('turn').value, ...values()]);
  }
  assert.deepEqual(seen, [['90', 40, 10, 40, 30], ['180', 60, 40, 30, 40], ['270', 20, 60, 40, 30], ['0', 10, 20, 30, 40]]);
  part('turn-left').click();
  assert.deepEqual([part('turn').value, ...values()], ['270', 20, 60, 40, 30], 'the other way');
  assert.equal(host.getAttribute('data-vera-image-cropper'), '270');
  assert.equal(host.style.getPropertyValue('--vera-image-cropper-turn'), '270');
  /** 40% of 200 pixels over 30% of 400. */
  assert.equal(Number(host.style.getPropertyValue('--vera-image-cropper-ratio')).toFixed(4), (80 / 120).toFixed(4));
});

test('one press: every input before every change, each field as it will be sent, no submit, and it is said', async () => {
  await mount('', [0, 0, 100, 50]);
  part('turn-right').click();
  /** Turned to 50 0 50 100: the top is as it was, so nothing is said of it. */
  assert.deepEqual(events, ['input left 50', 'input width 50', 'input height 100', 'input turn 90', 'change left 50', 'change width 50', 'change height 100', 'change turn 90']);
  assert.equal(part('turned').textContent, 'Turned to 90 degrees');
  host.setAttribute('turned-text', '{degrees} now');
  part('turn-right').click();
  assert.equal(part('turned').textContent, '180 now');
});

test('a typed turn is the nearest quarter once it is done, and the numbers follow while it is typed', async () => {
  await mount();
  type('turn', '9', ['input']);
  assert.deepEqual(values(), [10, 20, 30, 40], 'on the way to 90');
  type('turn', '90', ['input']);
  assert.deepEqual(values(), [40, 10, 40, 30]);
  type('turn', '100', ['input', 'change']);
  assert.deepEqual([part('turn').value, ...values()], ['90', 40, 10, 40, 30]);
  assert.deepEqual(events.filter((each) => each.startsWith('change') && !each.includes('turn')), ['change left 40', 'change top 10', 'change width 40', 'change height 30']);
  type('turn', '-90');
  assert.equal(part('turn').value, '270');
  type('turn', '');
  assert.deepEqual([part('turn').value, ...values()], ['0', 10, 20, 30, 40]);
});

test('a served turn leaves the numbers as they are: they are of that turn (CONTROL: a pressed one changes them); a reset goes back to both', async () => {
  await mount('', [40, 10, 40, 30], FIELD.replace('TURN', '90') + BUTTONS);
  assert.deepEqual([host.getAttribute('data-vera-image-cropper'), ...values()], ['90', 40, 10, 40, 30]);
  part('turn-left').click();
  assert.deepEqual([host.getAttribute('data-vera-image-cropper'), ...values()], ['', 10, 20, 30, 40], 'CONTROL');
  document.querySelector('form').reset();
  await settle();
  assert.deepEqual([host.getAttribute('data-vera-image-cropper'), ...values()], ['90', 40, 10, 40, 30]);
});

test('a ratio is of what is seen, before a turn and after', async () => {
  await mount('ratio="2"', [0, 0, 100, 100]);
  assert.deepEqual(values(), [0, 0, 100, 100], 'CONTROL: 400 by 200 pixels');
  part('turn-right').click();
  assert.deepEqual(values(), [0, 37.5, 100, 25], '200 by 100');
  part('turn-left').click();
  assert.deepEqual(values(), [0, 0, 100, 100]);
});

test('a turn field that is read-only, or any disabled one, stops the buttons (CONTROL: they work before)', async () => {
  await mount();
  part('turn-right').click();
  assert.equal(part('turn').value, '90', 'CONTROL');
  part('turn').readOnly = true;
  part('turn-right').click();
  assert.equal(part('turn').value, '90');
  part('turn').readOnly = false;
  part('left').disabled = true;
  part('turn-right').click();
  assert.equal(part('turn').value, '90');
});

test('taken out, the buttons, the status and the element are as they were written; the numbers and the turn stay', async () => {
  await mount();
  part('turn-right').click();
  const gone = host;
  assert.notEqual(part('turned').textContent, '', 'CONTROL');
  gone.remove();
  await settle();
  assert.deepEqual([part('turn-left').hidden, part('turn-right').hidden, part('turned').textContent], [true, true, '']);
  assert.deepEqual([gone.hasAttribute('data-vera-image-cropper'), gone.hasAttribute('style')], [false, false]);
  assert.deepEqual([part('turn').value, ...values()], ['90', 40, 10, 40, 30]);
});

test('a turn button with no turn field stays hidden, and development says why (CONTROL: with the field nothing is said)', async () => {
  await mount();
  assert.deepEqual(warned, [], 'CONTROL');
  await mount('', [10, 20, 30, 40], BUTTONS);
  assert.equal(part('turn-left').hidden, true);
  assert.equal(warned.filter((line) => line.includes('image-cropper-no-turn')).length, isProduction ? 0 : 1);
  assert.equal(warned.length, isProduction ? 0 : 1);
});
