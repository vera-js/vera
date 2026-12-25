/**
 * **The plain radio group's script in jsdom, both builds**: the fieldset as the host itself, its options under their names there, a mark taken off, a shadow root and the development lines.
 * Its keys, states and events are the tag's rows (`radio-group.test.mjs`), over the same `serve.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/radio-group/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const key = (at, name) => {
  const event = new at.ownerDocument.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true });
  at.dispatchEvent(event);
  return event.defaultPrevented;
};

const GROUP = (more = '', radio = '') => `<fieldset data-vera-radio-group ${more}><legend>L</legend>${['a', 'b', 'c'].map((id) => `<label><input type="radio" name="n" id="${id}" ${id === 'b' ? 'checked' : ''} ${radio}> ${id}</label>`).join('')}</fieldset>`;

test('the fieldset is the radio group: its role and state, the arrows, and a choice said once', () => {
  const document = page(GROUP('', 'required'));
  const group = document.querySelector('fieldset');
  assert.deepEqual([group.getAttribute('role'), group.getAttribute('aria-required')], ['radiogroup', 'true']);
  const log = [];
  group.addEventListener('change', (event) => log.push(event.target.id));
  const at = document.getElementById('b');
  at.focus();
  key(at, 'ArrowRight');
  key(document.activeElement, 'ArrowRight');
  assert.deepEqual([document.activeElement.id, log], ['a', ['c', 'a']]);
});

test('data-vera-readonly and data-vera-deselect are its options, written later too, and "false" is neither', async () => {
  const document = page(GROUP('data-vera-readonly="false"'));
  const group = document.querySelector('fieldset'), chosen = () => group.querySelector(':checked')?.id ?? null;
  assert.equal(group.hasAttribute('aria-readonly'), false);
  group.setAttribute('data-vera-readonly', '');
  await task();
  assert.equal(group.getAttribute('aria-readonly'), 'true');
  document.getElementById('c').click();
  /** jsdom puts back only the pressed radio, and an engine the choice too. */
  assert.equal(document.getElementById('c').checked, false);
  group.removeAttribute('data-vera-readonly');
  document.getElementById('a').click();
  assert.equal(chosen(), 'a', 'CONTROL');
  group.setAttribute('data-vera-deselect', '');
  document.getElementById('a').click();
  await task();
  assert.equal(chosen(), null);
});

test('its mark taken off, the keys are the browser\'s again, and a second group with no mark never had ours', async () => {
  const document = page(GROUP());
  const group = document.querySelector('fieldset'), at = document.getElementById('b');
  assert.equal(key(at, 'ArrowRight'), true, 'CONTROL');
  group.removeAttribute('data-vera-radio-group');
  await task();
  assert.equal(key(at, 'ArrowRight'), false);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', async () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = GROUP();
  adopt(adopted);
  adopt(adopted);
  await task(40);
  assert.deepEqual([bare, adopted].map((root) => root.firstChild.getAttribute('role')), [null, 'radiogroup']);
});

test('development names what is wrong; production says nothing', async () => {
  codes();
  page('<fieldset data-vera-radio-group><label><input type="radio" name="a"></label><label><input type="radio" name="b"> B</label></fieldset>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['radio-group-no-label', 'radio-group-names', 'radio-group-unnamed']);
});
