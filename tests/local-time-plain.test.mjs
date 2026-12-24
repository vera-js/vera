/** **The plain local-time in jsdom, both builds.** jsdom runs no animation, so how one added later is heard is the engines': `tests/browser/plain-text.test.js`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/local-time/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en-US"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const AT = 'datetime="2026-12-02T10:00:00Z" data-vera-local-time data-vera-time-zone="Europe/Paris"';

test('it is written as its own attributes ask, in its text node, and follows each change of it; a page that writes text there has it written over', async () => {
  const document = page(`<time ${AT} data-vera-date-style="long">December 2</time><time datetime="2026-12-02" data-vera-local-time>x</time>`);
  const [time, day] = document.querySelectorAll('time');
  const text = time.firstChild;
  assert.deepEqual([time.textContent, day.textContent], ['December 2, 2026', 'Dec 2, 2026']);
  time.setAttribute('data-vera-date-style', 'short');
  await task();
  assert.equal(time.textContent, '12/2/26');
  time.dateTime = '2026-12-03T23:30:00Z';
  await task();
  assert.equal(time.textContent, '12/4/26', 'in Paris it is the next day');
  time.lang = 'de';
  await task();
  assert.equal(time.textContent, '04.12.26');
  text.data = 'mine';
  await task();
  assert.deepEqual([time.textContent, time.firstChild === text], ['04.12.26', true]);
  assert.deepEqual(codes(), []);
});

test('with its mark taken off it is the page\'s own again (CONTROL: with it on, the same change is written)', async () => {
  const document = page(`<time ${AT}>a</time><time ${AT}>b</time>`);
  const [off, on] = document.querySelectorAll('time');
  off.removeAttribute('data-vera-local-time');
  for (const time of [off, on]) time.textContent = 'mine';
  await task();
  assert.deepEqual([off.textContent, on.textContent === 'mine'], ['mine', false]);
});

test('a time in the tag is the tag\'s, and one with no mark is nobody\'s (CONTROL: beside them a marked one is written)', () => {
  const document = page(`<vera-local-time><time ${AT}>a</time></vera-local-time><time datetime="2026-12-02">b</time><time ${AT}>c</time>`);
  assert.deepEqual([...document.querySelectorAll('time')].map((time) => time.textContent === 'a' || time.textContent === 'b'), [true, true, false]);
});

test('development names what is wrong, once, and the attribute by the name the page wrote; production says nothing', async () => {
  const document = page(`<time data-vera-local-time>a</time><time datetime="yesterday" data-vera-local-time>b</time><time datetime="2026-12-02T10:00" data-vera-local-time>c</time><time ${AT} data-vera-date-style="lnog">d</time><time ${AT}><b>e</b></time><span data-vera-local-time>f</span>`);
  await task();
  const lines = [...said];
  assert.deepEqual(codes(), isProduction ? [] : ['local-time-no-time', 'local-time-bad-datetime', 'local-time-no-offset', 'local-time-bad-option', 'local-time-markup', 'local-time-wrong-element']);
  if (!isProduction) assert.match(lines[3], /data-vera-date-style="lnog"/);
  document.querySelectorAll('time')[3].textContent = 'g';
  await task();
  await task();
  assert.deepEqual(codes(), []);
});
