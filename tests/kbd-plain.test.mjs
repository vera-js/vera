/** **The plain kbd in jsdom, both builds.** jsdom runs no animation, so how one added later is heard, and the look, are the engines': `tests/browser/plain-text.test.js` and `kbd-plain.test.js`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt, platformOf, spellKeys } = await load('vera-components/kbd/plain');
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
const COMBO = (keys, platform, text = 'x', more = '') => `<kbd data-vera-kbd data-vera-keys="${keys}" data-vera-platform="${platform}"${more}>${text}</kbd>`;
const words = (combo) => [...combo.children].map((key) => key.getAttribute('data-vera-word'));

test('it is spelled as the platform asks, each key a <kbd>, a symbol hidden from a screen reader beside its word, and follows each change', async () => {
  const combo = page(COMBO('Mod+Shift+K', 'apple')).querySelector('kbd');
  assert.deepEqual([combo.textContent, combo.dir, words(combo)], ['⇧⌘K', 'ltr', ['Shift', 'Command', null]]);
  assert.deepEqual([...combo.querySelectorAll('span')].map((symbol) => symbol.getAttribute('aria-hidden')), ['true', 'true']);
  combo.setAttribute('data-vera-platform', 'windows');
  await task();
  assert.deepEqual([combo.textContent, words(combo)], ['Ctrl+Shift+K', [null, null, null]]);
  combo.setAttribute('data-vera-keys', '<b>+/');
  await task();
  assert.deepEqual([combo.textContent, combo.querySelector('b'), words(combo)], ['<b>+/', null, [null, 'Slash']]);
  combo.textContent = 'mine';
  await task();
  assert.equal(combo.textContent, '<b>+/');
  assert.deepEqual(codes(), []);
});

test('with no platform said it is the reader\'s, by the same function the page can call', () => {
  const document = page('<kbd data-vera-kbd data-vera-keys="Mod+K">x</kbd>');
  const platform = platformOf(document.defaultView.navigator);
  assert.equal(document.querySelector('kbd').textContent, spellKeys('Mod+K', platform).map(({ text }) => text).join(platform === 'apple' ? '' : '+'));
});

test('keys a server wrote as the script does are left as they stand (CONTROL: others are written over), and so is a direction', () => {
  const KEY = (text) => `<kbd data-vera-part="key" data-vera-kbd="">${text}</kbd>`;
  const document = page(COMBO('Mod+K', 'other', `${KEY('Ctrl')}+${KEY('K')}`, ' dir="ltr"') + COMBO('Mod+K', 'other', KEY('Ctrl'), ' dir="auto"'));
  const [same, other] = document.querySelectorAll('[data-vera-keys]');
  assert.equal(same.textContent, 'Ctrl+K');
  assert.deepEqual([other.children.length, other.dir], [2, 'auto']);
  const { window } = new JSDOM(`<body>${COMBO('Mod+K', 'other', `${KEY('Ctrl')}+${KEY('K')}`, ' dir="ltr"')}</body>`, { pretendToBeVisual: true });
  const key = window.document.querySelector('[data-vera-part]');
  adopt(window.document);
  assert.equal(window.document.querySelector('[data-vera-part]') === key, true);
});

test('one key alone, a combination with no keys, and one with its mark taken off keep their own text', async () => {
  const document = page(`<kbd data-vera-kbd>Esc</kbd>${COMBO('', 'other', 'mine')}${COMBO('Mod+K', 'other')}`);
  const [alone, empty, off] = document.querySelectorAll('body > kbd');
  assert.deepEqual([alone.innerHTML, empty.innerHTML, off.textContent], ['Esc', 'mine', 'Ctrl+K']);
  off.removeAttribute('data-vera-kbd');
  off.textContent = 'off';
  await task();
  assert.equal(off.textContent, 'off');
  codes();
});

test('development names what is wrong, once, by the names the page wrote; production says nothing', async () => {
  page(`${COMBO('', 'other')}${COMBO('Mod+K', 'mac')}<span data-vera-kbd data-vera-keys="K">K</span><kbd data-vera-kbd>Esc</kbd>${COMBO('Mod+K', 'apple')}`);
  await task();
  await task();
  if (!isProduction) assert.match(said[1], /data-vera-platform="mac"/);
  assert.deepEqual(codes(), isProduction ? [] : ['kbd-no-keys', 'kbd-unknown-platform', 'kbd-wrong-element']);
});
