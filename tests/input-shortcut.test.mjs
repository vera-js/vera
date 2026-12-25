/**
 * **<vera-input shortcut>, in jsdom, through the built bundle, both builds**: the key moves focus, what it is never taken from (typing,
 * a composition, a listener that took it first, a disabled input), what is written and given back, and the warning for a text that
 * is no shortcut. jsdom lays nothing out and has no modal dialog or `inert`, so an input that is hidden, inert or behind a modal is
 * tests/browser/input-shortcut.test.js's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { ariaShortcut, shortcutPress } = await import(`../packages/components-utils/dist/${isProduction ? 'vera-components-utils.min.js' : 'development/vera-components-utils.js'}`);

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = dom.window[key];
const said = [];
/** But for the line that the tag goes away, which `input-element.test.mjs` holds. */
console.warn = (...args) => String(args[0]).trim().endsWith('(input-tag-goes)') || said.push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/input');

const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
const KBD = '<kbd data-vera-part="shortcut" hidden>/</kbd>';
const mount = async (written = '/', input = '<input>') => {
  said.length = 0;
  document.body.innerHTML = `<button>b</button><textarea></textarea><input id="other"><input id="box" type="checkbox"><select><option>a</select><p contenteditable><b>rich</b></p>
    <label>Search <vera-input shortcut="${written}">${input}${KBD}</vera-input></label>`;
  await settle();
  const host = document.querySelector('vera-input');
  return { host, input: host.querySelector('input'), hint: host.querySelector('kbd') };
};
/** Presses `key` on `on`, which has the focus first, as the node a real key goes to does; true where the key was taken. */
const press = (on, key, more = {}) => {
  on.focus();
  const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...more });
  on.dispatchEvent(event);
  return event.defaultPrevented;
};
const $ = (selector) => document.querySelector(selector);

test('the key moves focus to the input and is taken; another key, and the key with a modifier, are not (CONTROL)', async () => {
  const { input } = await mount();
  $('button').focus();
  assert.deepEqual([press($('button'), 'x'), press($('button'), '/', { ctrlKey: true }), document.activeElement === input], [false, false, false], 'CONTROL');
  assert.deepEqual([press($('button'), '/'), document.activeElement === input], [true, true]);
  assert.equal(press(input, '/'), false, 'in the input it is typed');
});

test('it is not taken from a field, a select or editable text; a checkbox takes no text (CONTROL)', async () => {
  const { input } = await mount();
  for (const at of ['textarea', '#other', 'select', '[contenteditable] b']) assert.deepEqual([press($(at), '/'), document.activeElement === input], [false, false], at);
  assert.deepEqual([press($('#box'), '/'), document.activeElement === input], [true, true], 'CONTROL');
});

test('a field in an open shadow root is typed in too (CONTROL: a button there is not)', async () => {
  const { input } = await mount();
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.innerHTML = '<input><button>b</button>';
  assert.equal(press(root.querySelector('input'), '/'), false);
  assert.deepEqual([press(root.querySelector('button'), '/'), document.activeElement === input], [true, true], 'CONTROL');
});

test('a key whose listener moved the focus to a field is left to that field, in an open shadow root too (CONTROL: moved to a button, it is taken)', async () => {
  const { input } = await mount();
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.innerHTML = '<input>';
  for (const [to, taken] of [[$('textarea'), false], [root.querySelector('input'), false], [$('#box'), true]]) {
    $('button').addEventListener('keydown', () => to.focus(), { once: true });
    assert.deepEqual([press($('button'), '/'), document.activeElement === input], [taken, taken], to.outerHTML);
  }
});

test('a composition, a key the page took, and a disabled input leave it alone (CONTROL: enabled again, it is taken)', async () => {
  const { input } = await mount();
  const button = $('button');
  assert.equal(press(button, '/', { isComposing: true }), false);
  assert.equal(press(button, '/', { keyCode: 229 }), false);
  button.addEventListener('keydown', (event) => event.preventDefault(), { once: true });
  press(button, '/');
  assert.equal(document.activeElement === input, false, 'the page took it');
  input.disabled = true;
  assert.deepEqual([press(button, '/'), document.activeElement === input], [false, false], 'disabled');
  input.disabled = false;
  assert.deepEqual([press(button, '/'), document.activeElement === input], [true, true], 'CONTROL');
});

test('held down, its repeats are not typed in the input; pressed anew it is (CONTROL)', async () => {
  const { input } = await mount();
  press($('button'), '/');
  assert.equal(press(input, '/', { repeat: true }), true);
  assert.deepEqual([press(input, '/'), press(input, '/', { repeat: true })], [false, false], 'CONTROL: typed, and held there');
});

test('with modifiers, by the reader\'s system, and followed when the attribute changes', async () => {
  const { host, input } = await mount('Mod+K');
  assert.equal(input.getAttribute('aria-keyshortcuts'), 'Control+K', 'no Apple platform here');
  assert.deepEqual([press($('button'), 'k'), press($('textarea'), 'k', { ctrlKey: true }), press($('button'), 'k', { ctrlKey: true })], [false, false, true]);
  host.setAttribute('shortcut', 'Alt+S');
  await settle();
  assert.deepEqual([input.getAttribute('aria-keyshortcuts'), press($('button'), 'k', { ctrlKey: true }), press($('button'), 's', { altKey: true })], ['Alt+S', false, true]);
});

test('what it writes is given back, with its listener, when the attribute goes and when the element does; the author\'s own aria-keyshortcuts stays', async () => {
  const { host, input, hint } = await mount();
  const state = () => [input.getAttribute('aria-keyshortcuts'), hint.hidden, hint.getAttribute('aria-hidden'), press($('button'), '/')];
  assert.deepEqual(state(), ['/', false, 'true', true], 'CONTROL');
  host.removeAttribute('shortcut');
  await settle();
  assert.deepEqual(state(), [null, true, null, false]);
  host.setAttribute('shortcut', '/');
  await settle();
  assert.equal(state()[0], '/', 'CONTROL: and again');
  host.remove();
  await settle();
  assert.deepEqual(state(), [null, true, null, false]);
  const own = await mount('/', '<input aria-keyshortcuts="Slash">');
  assert.deepEqual([own.input.getAttribute('aria-keyshortcuts'), press($('button'), '/')], ['Slash', true]);
});

test('without the attribute nothing is heard and the hint stays as it was written', async () => {
  document.body.innerHTML = `<button>b</button><vera-input><input aria-label="q">${KBD}</vera-input>`;
  await settle();
  assert.deepEqual([press($('button'), '/'), $('kbd').hidden, $('input').hasAttribute('aria-keyshortcuts')], [false, true, false]);
});

test('a text that is no shortcut is named once in development, and nothing is heard or promised', async () => {
  const { input, hint } = await mount('Hyper+K');
  assert.deepEqual([input.hasAttribute('aria-keyshortcuts'), hint.hidden, press($('button'), 'k')], [false, true, false]);
  assert.equal(said.filter((line) => line.includes('input-bad-shortcut')).length, isProduction ? 0 : 1, said.join(' | '));
  await mount('/');
  assert.deepEqual(said.filter((line) => line.includes('input-bad-shortcut')), [], 'CONTROL');
});

test('ariaShortcut and shortcutPress: a key alone only where it is asked for', () => {
  const event = (key, more = {}) => ({ key, code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  assert.deepEqual(['/', 'mod + k', 'Cmd+Shift+P', 'F2', 'ArrowDown', '⌘K', 'hyper+k', '', 'enter'].map((text) => ariaShortcut(text, true)), ['/', 'Meta+K', 'Meta+Shift+P', 'F2', 'ArrowDown', null, null, null, null]);
  assert.equal(shortcutPress('/', false), null);
  assert.equal(shortcutPress('/', false, true)(event('/')), true);
  assert.equal(shortcutPress('/', false, true)(event('/', { shiftKey: true })), true, 'where the sign needs Shift');
  assert.equal(shortcutPress('S', false, true)(event('S', { shiftKey: true })), false);
});

test('a hint that comes after the input, in a wrapper too, is shown and given back as one drawn with it; one the page hides again stays hidden', async () => {
  const { host, input, hint } = await mount();
  const drawn = hint.outerHTML;
  hint.remove();
  await settle();
  const wrapper = host.appendChild(document.createElement('span'));
  await settle();
  wrapper.innerHTML = KBD;
  await settle();
  const late = host.querySelector('kbd');
  assert.deepEqual([hint.hidden, late.outerHTML], [false, drawn]);
  late.hidden = true;
  input.after(document.createElement('i'));
  await settle();
  assert.equal(late.hidden, true, 'the page has hidden it');
  late.hidden = false;
  host.removeAttribute('shortcut');
  await settle();
  assert.deepEqual([late.hidden, late.hasAttribute('aria-hidden')], [true, false], 'given back');
  host.insertAdjacentHTML('beforeend', KBD);
  await settle();
  assert.equal(host.lastElementChild.hidden, true, 'CONTROL: without a shortcut none is shown');
});
