/**
 * **The page's own fieldset with the mark, as a tag field in jsdom, both builds**: the options and words under `data-vera-` names, `"false"`, a mark taken off, one that left the page, a shadow
 * root and the development lines. What it does is the tag's rows (`tag-input.test.mjs`), over the same `serve.ts`; the look and real keys are the engines' (`tests/browser/tag-input-plain.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/tag-input/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const box = (value) => `<li><label><input type="checkbox" name="t" value="${value}" checked> ${value}</label></li>`;
const FIELD = (more = '', input = '<label>Add <input id="entry" name="t"></label>') => `<fieldset data-vera-tag-input ${more}><legend>T</legend><ul data-vera-part="list">${box('css')}${box('html')}</ul>${input}</fieldset>`;
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body><form>${markup}</form></body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const enter = (document, text) => {
  const entry = document.getElementById('entry');
  entry.value = text;
  entry.dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  return entry;
};
/** The empty text field too sends nothing: that is the script's at `formdata`, which jsdom's constructor does not fire (`tag-input.test.mjs` sends it). */
const held = (document) => new document.defaultView.FormData(document.forms[0]).getAll('t').filter((value) => value !== '');
const buttons = (root) => [...root.querySelectorAll('[data-vera-part="remove"]:not([hidden])')].map((node) => node.getAttribute('aria-label'));

test('Enter adds a checkbox of the form, a button removes one, and the events come from the fieldset', () => {
  const document = page(FIELD());
  const host = document.querySelector('fieldset');
  const heard = [];
  host.addEventListener('taginputchange', ({ target, detail }) => heard.push([target === host, detail.reason, detail.tags]));
  enter(document, 'js');
  assert.deepEqual([held(document), buttons(host)], [['css', 'html', 'js'], ['Remove css', 'Remove html', 'Remove js']]);
  host.querySelector('[data-vera-part="remove"]').click();
  assert.deepEqual(held(document), ['html', 'js']);
  assert.deepEqual(heard, [[true, 'enter', ['css', 'html', 'js']], [true, 'button', ['html', 'js']]]);
});

test('the options and the words are read under data-vera- names (CONTROL: the tag\'s own names are not)', () => {
  const document = page(FIELD('data-vera-max="3" max="1" data-vera-remove-label="Quitar {tag}" data-vera-max-message="{max} como mucho" data-vera-separators=";"'));
  assert.deepEqual(buttons(document), ['Quitar css', 'Quitar html']);
  enter(document, 'a,b');
  assert.deepEqual(held(document), ['css', 'html', 'a,b'], 'a comma ends no tag, and the tag\'s own max is not read');
  assert.equal(enter(document, 'more').validationMessage, '3 como mucho');
});

test('data-vera-required holds the empty field invalid, also when written later; "false" does not', async () => {
  const document = page(FIELD('data-vera-required').replaceAll(' checked', ''));
  const entry = document.getElementById('entry');
  assert.equal(entry.validationMessage, 'Add at least one');
  const host = document.querySelector('fieldset');
  host.setAttribute('data-vera-required', 'false');
  await task();
  assert.equal(entry.validationMessage, '');
  host.setAttribute('data-vera-required', '');
  await task();
  assert.equal(entry.validationMessage, 'Add at least one');
  const tags = ['data-vera-duplicates="false"', 'data-vera-duplicates'].map((more) => {
    const other = page(FIELD(more));
    enter(other, 'css');
    return buttons(other).length;
  });
  assert.deepEqual(tags, [2, 3], 'the same tag twice');
});

test('its mark taken off, it is as the page wrote it, with a tag that was added as a checkbox of its own', async () => {
  const document = page(FIELD());
  const host = document.querySelector('fieldset');
  const written = page('').createElement('div');
  written.innerHTML = FIELD().replace(' data-vera-tag-input ', '');
  host.removeAttribute('data-vera-tag-input');
  await task();
  assert.equal(host.outerHTML, written.innerHTML);
  host.setAttribute('data-vera-tag-input', '');
  document.getElementById('entry').focus();
  enter(document, 'js');
  host.removeAttribute('data-vera-tag-input');
  await task();
  assert.deepEqual([held(document).slice(0, 3), host.querySelectorAll('[data-vera-tag-input-part],[data-vera-part="remove"]').length], [['css', 'html', 'js'], 0]);
});

test('one that left the page lets the page go at the next thing it hears, and is served anew if it comes back', async () => {
  const document = page(FIELD());
  const host = document.querySelector('fieldset');
  const win = document.defaultView;
  host.remove();
  assert.equal(buttons(host).length, 2, 'CONTROL: nothing said so');
  win.dispatchEvent(new win.Event('pageshow'));
  assert.equal(buttons(host).length, 0);
  document.forms[0].append(host);
  document.getElementById('entry').focus();
  assert.equal(buttons(host).length, 2);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = FIELD();
  adopt(adopted);
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => buttons(root).length), [0, 2]);
});

test('development says a field with no input, and nothing of the tag\'s going; production says nothing', async () => {
  codes();
  page(FIELD());
  page(FIELD('', ''));
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['tag-input-no-input']);
});
