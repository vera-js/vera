/**
 * **The page's own box around a color field, in jsdom, both builds**: the options and the words under `data-vera-` names, the OKLCH entry in place of the plain one, a mark taken off, a form's
 * reset, a shadow root and the development lines. What the sliders and the swatches do is the tag's rows (`color-picker-swatches.test.mjs`, `color-picker-oklch.test.mjs`), over the same `serve.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/color-picker/plain');
const { adopt: adoptOklch } = await load('vera-components/color-picker/plain-oklch');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
/** jsdom says on its own console that it has no canvas; that is the net's limit. */
const page = (markup, serve = adopt) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  globalThis.MutationObserver = window.MutationObserver;
  serve(window.document);
  return window.document;
};
const part = (host, name) => host.querySelector(`[data-vera-part="${name}"]`);
/** A control of ours, moved as a user moves it. */
const slide = (host, name, value) => {
  const control = part(host, name);
  const { Event } = host.ownerDocument.defaultView;
  control.value = value;
  for (const type of ['input', 'change']) control.dispatchEvent(new Event(type, { bubbles: true }));
};

const BOX = (more = '', value = '#3366ff', inner = '') => `<form><div data-vera-color-picker ${more}><label>Color <input name="c" value="${value}"></label>${inner}</div></form>`;

test('the box writes its field: a slider moved is the field\'s own input and change, and no other event leaves', () => {
  const document = page(BOX());
  const host = document.querySelector('div'), field = document.querySelector('[name="c"]');
  const heard = [];
  for (const type of ['input', 'change']) document.addEventListener(type, ({ target }) => heard.push([type, target === field]));
  assert.equal(part(host, 'hue').value, '225');
  slide(host, 'hue', '0');
  assert.deepEqual([field.value, heard], ['#ff3333', [['input', true], ['change', true]]]);
});

test('the options and the words are read under data-vera- names (CONTROL: the tag\'s own names are not), and "false" is off', () => {
  const host = page(BOX('data-vera-format="rgb" format="oklch" data-vera-alpha hue-text="No" data-vera-hue-text="Tono"')).querySelector('div');
  assert.deepEqual([part(host, 'alpha') !== null, part(host, 'hue').getAttribute('aria-label')], [true, 'Tono']);
  slide(host, 'hue', '0');
  assert.match(host.querySelector('[name="c"]').value, /^rgb\(/);
  for (const more of ['alpha', 'data-vera-alpha="false"']) assert.equal(part(page(BOX(more)).querySelector('div'), 'alpha'), null, more);
});

test('data-vera-space="oklch" with ./plain-oklch, in a shadow root by its adopt too; without it, and with ./plain, saturation and brightness', async () => {
  const across = (host) => part(host, 'saturation').getAttribute('aria-label');
  const ask = BOX('data-vera-space="oklch"');
  codes();
  const document = page(ask + BOX(), adoptOklch);
  assert.deepEqual([...document.querySelectorAll('[data-vera-color-picker]')].map(across), ['Chroma', 'Saturation']);
  const root = document.body.appendChild(document.createElement('p')).attachShadow({ mode: 'open' });
  root.innerHTML = ask;
  adoptOklch(root);
  assert.equal(across(root), 'Chroma');
  assert.ok(root.querySelector('canvas') !== null && document.querySelectorAll('canvas').length === 1, 'the ground is drawn');
  await task();
  assert.deepEqual(codes(), [], 'CONTROL: nothing is said');
  assert.equal(across(page(ask)), 'Saturation');
  await task();
  assert.equal(said.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(said[0], /data-vera-space="oklch".*color-picker\/plain-oklch' in place of '@vera-components\/color-picker\/plain'/s);
});

test('its mark taken off, the markup is as it was; put back, it is served as the focus comes', async () => {
  const swatches = '<fieldset data-vera-part="swatches"><legend>B</legend><label><input type="radio" name="s" value="#3366ff"> Blue</label></fieldset>';
  const document = page(BOX('', '#3366ff', swatches));
  const host = document.querySelector('div');
  assert.equal(host.querySelector('[type="radio"]').checked, true, 'CONTROL: served');
  const before = document.createElement('div');
  before.innerHTML = BOX('', '#3366ff', swatches);
  host.removeAttribute('data-vera-color-picker');
  before.querySelector('div').removeAttribute('data-vera-color-picker');
  await task();
  assert.equal(host.outerHTML, before.querySelector('div').outerHTML);
  host.setAttribute('data-vera-color-picker', '');
  host.querySelector('[name="c"]').focus();
  assert.notEqual(part(host, 'panel'), null);
});

test('a reset of its form is followed', async () => {
  const document = page(BOX());
  const host = document.querySelector('div');
  slide(host, 'hue', '0');
  assert.equal(part(host, 'hue').value, '0', 'CONTROL');
  document.querySelector('form').reset();
  await task();
  assert.deepEqual([host.querySelector('[name="c"]').value, part(host, 'hue').value], ['#3366ff', '225']);
});

test('development says a box with no text field, and nothing of the tag\'s going; production says nothing', async () => {
  codes();
  page(BOX());
  page('<div data-vera-color-picker></div>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['color-picker-no-field']);
});
