/**
 * **The plain progress's script in jsdom, both builds**: bars that stand there when a document is adopted, their values followed, the text, the word at the end and
 * development's lines. jsdom runs no animation, so how one added later is heard is the engines': `tests/browser/progress-plain.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/progress/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
/** A document of its own: `announce` keeps one record for each. */
const page = (markup, lang = 'en') => {
  const { window } = new JSDOM(`<!doctype html><html lang="${lang}"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  const { document } = window;
  return { document, bar: document.querySelector('progress'), text: () => document.querySelector('#v')?.textContent, heard: () => [...document.querySelectorAll('[data-vera-announce="polite"] > *')].map((line) => line.textContent) };
};
const at = (bar) => bar.style.getPropertyValue('--_vera-progress-at');

test('a ring has its angle, a buffer its share of max, and the text its whole percent, now and after each write; busy, the text is empty and there is no buffer', async () => {
  const { bar, text } = page('<span id="v"></span><progress aria-label="Up" value="50" max="200" data-vera-progress data-vera-shape="circle" data-vera-buffer="100" data-vera-value-in="v"></progress>');
  const buffered = () => bar.style.getPropertyValue('--_vera-progress-buffer');
  assert.deepEqual([at(bar), buffered(), text()], ['0.25', '0.5', '25%']);
  bar.value = 199.4;
  await task();
  assert.deepEqual([at(bar), text()], ['0.997', '99%']);
  bar.removeAttribute('value');
  await task();
  assert.deepEqual([at(bar), buffered(), text()], ['0', '', '']);
  assert.deepEqual(said, []);
});

test('a unit is written in the language around the text; a value text named later is written then', async () => {
  const { bar, document } = page('<span id="v" lang="de"></span><span id="w"></span><progress aria-label="Up" value="512.5" max="1200" data-vera-progress data-vera-unit="megabyte" data-vera-value-in="v"></progress>');
  assert.equal(document.querySelector('#v').textContent, '512,5 MB');
  bar.setAttribute('data-vera-value-in', 'w');
  await task();
  assert.equal(document.querySelector('#w').textContent, '512.5 MB');
});

test('its done words are said once when one seen incomplete ends, taken out in that task too; one that was full says nothing', async () => {
  const { bar, heard } = page('<progress aria-label="Up" value="90" max="100" data-vera-progress data-vera-done="Upload complete"></progress><progress aria-label="Full" value="1" data-vera-progress data-vera-done="Never"></progress>');
  bar.value = 100;
  await task(400);
  assert.deepEqual(heard(), ['Upload complete']);
  bar.value = 10;
  await task();
  bar.value = 100;
  await task(400);
  assert.deepEqual(heard(), ['Upload complete']);
  const gone = page('<progress aria-label="Up" value="90" max="100" data-vera-progress data-vera-done="Gone and done"></progress>');
  gone.bar.value = 100;
  gone.bar.remove();
  await task(400);
  assert.deepEqual(gone.heard(), ['Gone and done']);
});

test('with its mark taken off a bar is left as it stands (CONTROL: marked again, it is followed)', async () => {
  const { bar } = page('<progress aria-label="Up" value="0.5" data-vera-progress data-vera-shape="circle"></progress>');
  bar.removeAttribute('data-vera-progress');
  bar.value = 0.75;
  await task();
  assert.equal(at(bar), '0.5');
  bar.setAttribute('data-vera-progress', '');
  bar.value = 0.8;
  await task();
  assert.equal(at(bar), '0.8');
});

test('a bar that asks for nothing is left alone (CONTROL: with a shape it is not)', () => {
  const { document } = page('<progress aria-label="a" value="0.5" data-vera-progress></progress><progress aria-label="b" value="0.5" data-vera-progress data-vera-shape="circle"></progress>');
  assert.deepEqual([...document.querySelectorAll('progress')].map((bar) => bar.hasAttribute('style')), [false, true]);
});

test('development names each wrong bar once; production says nothing', async () => {
  said.length = 0;
  page('<progress data-vera-progress></progress><div data-vera-progress></div><progress aria-label="a" data-vera-progress data-vera-value-in="none"></progress><p role="status"><i id="l"></i></p><progress aria-label="b" data-vera-progress data-vera-value-in="l"></progress><u id="m"><b></b></u><progress aria-label="c" data-vera-progress data-vera-value-in="m"></progress><progress aria-label="good" data-vera-progress></progress>');
  await task(20);
  assert.deepEqual(said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]), isProduction ? [] : ['progress-no-name', 'progress-wrong-element', 'progress-no-value', 'progress-live-value', 'progress-value-markup']);
});
