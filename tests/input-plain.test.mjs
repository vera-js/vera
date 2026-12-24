/**
 * **The plain input's script in jsdom, both builds**: clear, Escape, reveal, Caps Lock, the key that goes to the field, a shadow root and the development lines. When a clear button shows is
 * `input.css`'s, and that, the look and undo are `tests/browser/input-plain.test.js`'s. jsdom has no `execCommand`, so a clear here is the setter's way.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/input/plain');
const { adopt: adoptSteppers } = await load('vera-components/input/plain-stepper');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  adoptSteppers(window.document);
  return window.document;
};
const key = (at, name, { caps = false, type = 'keydown', ...init } = {}) => {
  const event = new at.ownerDocument.defaultView.KeyboardEvent(type, { key: name, bubbles: true, cancelable: true, composed: true, modifierCapsLock: caps, ...init });
  at.dispatchEvent(event);
  return event;
};
const CLEAR = '<button type="button" data-vera-part="clear" aria-label="Clear" tabindex="-1"></button>';
const REVEAL = '<button type="button" data-vera-part="reveal" aria-label="Show password" aria-pressed="false"></button>';
const BOX = (attributes, parts) => `<span data-vera-input-box><input aria-label="Q" placeholder=" " data-vera-input ${attributes}>${parts}</span>`;

test('its clear button empties it by an event, with the focus in it, and leaves a read-only one, a disabled one and a press the page refused alone', () => {
  const document = page(BOX('value="abc"', CLEAR) + BOX('value="abc" readonly', CLEAR) + BOX('value="abc" disabled', CLEAR) + BOX('value="abc" id="refused"', CLEAR));
  const inputs = [...document.querySelectorAll('input')];
  const heard = [];
  document.addEventListener('input', (event) => heard.push(event.inputType));
  inputs[3].nextSibling.addEventListener('click', (event) => event.preventDefault());
  const down = new document.defaultView.MouseEvent('mousedown', { bubbles: true, cancelable: true });
  inputs[0].nextSibling.dispatchEvent(down);
  assert.equal(down.defaultPrevented, true, 'the press takes no focus');
  for (const input of inputs) input.nextSibling.click();
  assert.deepEqual([inputs.map((input) => input.value), heard, document.activeElement === inputs[0]], [['', 'abc', 'abc', 'abc'], ['deleteContentBackward'], true]);
});

test('Escape clears a search with a clear button, and no other, nor one whose list is open', () => {
  const document = page(BOX('type="search" value="a"', CLEAR) + BOX('type="search" value="a"', '') + BOX('type="text" value="a"', CLEAR) + BOX('type="search" value="a" aria-expanded="true"', CLEAR));
  const inputs = [...document.querySelectorAll('input')];
  assert.deepEqual(inputs.map((input) => [key(input, 'Escape').defaultPrevented, input.value]), [[true, ''], [false, 'a'], [false, 'a'], [false, 'a']]);
});

test('reveal shows the password and says so, with nothing sent out to be checked, and it is hidden again as the form is sent and as the page goes', () => {
  const document = page(`<form>${BOX('type="password" value="p" spellcheck="true"', REVEAL)}</form>${BOX('type="text"', REVEAL)}`);
  const [input, text] = document.querySelectorAll('input');
  const state = () => [input.type, input.getAttribute('spellcheck'), input.nextSibling.getAttribute('aria-pressed')];
  const window = document.defaultView;
  input.nextSibling.click();
  assert.deepEqual([state(), document.activeElement === input], [['text', 'false', 'true'], true]);
  input.nextSibling.click();
  assert.deepEqual(state(), ['password', 'true', 'false']);
  for (const [at, name] of [[document.querySelector('form'), 'submit'], [window, 'pagehide']]) {
    input.nextSibling.click();
    assert.equal(input.type, 'text', 'CONTROL');
    at.dispatchEvent(new window.Event(name, { cancelable: true }));
    assert.deepEqual(state(), ['password', 'true', 'false'], name);
  }
  text.nextSibling.click();
  assert.equal(text.type, 'text');
});

test('the caps-lock hint shows while it is on, is said once in a focus, and goes with the focus', async () => {
  const document = page(BOX('', '<span data-vera-part="caps-lock" hidden>Caps Lock is on</span>'));
  const input = document.querySelector('input'), hint = input.nextSibling;
  const lines = () => [...document.querySelectorAll('[data-vera-announce] > *')].map((line) => line.textContent).filter(Boolean);
  key(input, 'a');
  assert.equal(hint.hidden, true, 'CONTROL');
  key(input, 'A', { caps: true });
  key(input, 'B', { caps: true });
  assert.equal(hint.hidden, false);
  await task(400);
  assert.deepEqual(lines(), ['Caps Lock is on']);
  key(input, 'CapsLock', { caps: true });
  assert.equal(hint.hidden, false, 'the key going down may still say that it is on');
  key(input, 'CapsLock', { type: 'keyup' });
  assert.equal(hint.hidden, true);
  key(input, 'A', { caps: true });
  input.dispatchEvent(new document.defaultView.FocusEvent('focusout', { bubbles: true }));
  assert.equal(hint.hidden, true);
});

test('its key focuses the first that can be reached, says itself, and is left to who types and to the page; changed or taken off, it is followed', async () => {
  const KBD = '<kbd data-vera-part="shortcut" hidden>/</kbd>';
  const document = page(BOX('data-vera-shortcut="/" disabled', KBD) + BOX('data-vera-shortcut="/"', KBD) + BOX('data-vera-shortcut="Ctrl+J" aria-keyshortcuts="mine"', '') + '<textarea></textarea>');
  const [off, input, own] = document.querySelectorAll('input');
  assert.deepEqual([off, input, own].map((node) => node.getAttribute('aria-keyshortcuts')), ['/', '/', 'mine']);
  assert.deepEqual([input.nextSibling.hidden, input.nextSibling.getAttribute('aria-hidden')], [false, 'true']);
  document.querySelector('textarea').focus();
  assert.equal(key(document.activeElement, '/').defaultPrevented, false);
  document.activeElement.blur();
  assert.deepEqual([key(document.body, '/').defaultPrevented, document.activeElement === input], [true, true]);
  assert.equal(key(input, '/', { repeat: true }).defaultPrevented, true, 'a held key is not typed in it');
  assert.equal(key(input, '/').defaultPrevented, false, 'pressed again, it is typed');
  input.blur();
  input.setAttribute('data-vera-shortcut', 'Ctrl+K');
  await task();
  assert.equal(input.getAttribute('aria-keyshortcuts'), 'Control+K');
  assert.equal(key(document.body, '/').defaultPrevented, false);
  assert.deepEqual([key(document.body, 'k', { ctrlKey: true }).defaultPrevented, document.activeElement === input], [true, true]);
  input.removeAttribute('data-vera-shortcut');
  await task();
  assert.deepEqual([input.hasAttribute('aria-keyshortcuts'), input.nextSibling.hidden], [false, true]);
});

test('one in the tag is the tag\'s; a shadow root is served by adopt(root), its key from anywhere (CONTROL: with no adopt, not)', () => {
  const document = page('<vera-input><input data-vera-input value="a"><button type="button" data-vera-part="clear"></button></vera-input><p></p><p></p>');
  document.querySelector('button').click();
  assert.equal(document.querySelector('input').value, 'a');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = BOX('value="a" data-vera-shortcut="/"', CLEAR);
  adopt(adopted);
  adopt(adopted);
  for (const root of [bare, adopted]) root.querySelector('button').click();
  assert.deepEqual([bare, adopted].map((root) => root.querySelector('input').value), ['a', '']);
  adopted.activeElement.blur();
  key(document.body, '/');
  assert.equal(adopted.activeElement?.localName, 'input');
});

const STEPPER = '<span data-vera-part="stepper" aria-hidden="true"><span data-vera-part="step-down"></span><span data-vera-part="step-up"><i></i></span></span>';
test('the page\'s own stepper steps its number input, says input at once and change as the press ends, marks a limit, and steps nothing that is off, unmarked or swapped away', () => {
  const document = page(BOX('type="number" value="8" max="10"', STEPPER));
  const { Event, KeyboardEvent } = document.defaultView;
  const box = document.querySelector('[data-vera-input-box]'), input = box.firstChild, [down, up] = box.lastChild.children;
  const log = [];
  for (const type of ['input', 'change']) box.addEventListener(type, (event) => log.push(`${type} ${event.target.value}`));
  const press = (on, end = 'pointerup') => {
    for (const type of ['pointerover', 'pointerdown', end]) on.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { pointerId: 1, button: 0 }));
  };
  press(up.firstChild);
  assert.deepEqual([input.value, log.splice(0), up.hasAttribute('data-limit')], ['9', ['input 9', 'change 9'], false]);
  press(up);
  press(up);
  assert.deepEqual([input.value, log.splice(0), up.hasAttribute('data-limit')], ['10', ['input 10', 'change 10'], true]);
  input.focus();
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true, cancelable: true }));
  assert.equal(input.value, '0');
  input.disabled = true;
  press(up);
  assert.equal(input.value, '0', 'off');
  input.disabled = false;
  input.removeAttribute('data-vera-input');
  press(up);
  assert.equal(input.value, '0', 'no mark');
  input.outerHTML = '<input type="number" value="1" aria-label="Q" data-vera-input>';
  press(down);
  assert.deepEqual([box.firstChild.value, input.value], ['0', '0'], 'the one there now');
});

test('development names what is wrong, once; production says nothing', async () => {
  codes();
  page(`<input data-vera-input>${'<span data-vera-input-box><input aria-label="Q" data-vera-input>'}${CLEAR}</span>${BOX('type="email"', REVEAL)}${BOX('', '<button data-vera-part="clear"></button>')}${BOX('data-vera-shortcut="⌘K"', '')}<div data-vera-input></div>${BOX('type="search"', CLEAR)}<span data-vera-input-box><input type="date" aria-label="D" data-vera-input>${CLEAR}</span>`);
  await task();
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['input-no-name', 'input-no-placeholder', 'input-reveal-not-password', 'input-bare-button', 'input-bad-shortcut', 'input-wrong-element']);
});
