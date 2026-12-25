/** **The plain relative-time in jsdom, both builds.** jsdom runs no animation, so how one added later is heard is the engines': `tests/browser/plain-text.test.js`. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt, update } = await load('vera-components/relative-time/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
/** The clock's timer of each window would keep this file running. */
const windows = [];
after(() => windows.forEach((window) => window.close()));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en-US"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  windows.push(window);
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const HOUR = 3_600_000;
const ago = (ms) => new Date(Date.now() - ms).toISOString();

test('it is in words, and follows its date, its threshold and its title; "false" is no title', async () => {
  const document = page(`<time datetime="${ago(3 * HOUR)}" data-vera-relative-time>x</time><time datetime="${ago(3 * HOUR)}" data-vera-relative-time data-vera-with-title="false">x</time>`);
  const [time, untitled] = document.querySelectorAll('time');
  assert.equal(time.textContent, '3 hours ago');
  time.dateTime = ago(-48 * HOUR);
  time.setAttribute('data-vera-with-title', '');
  await task();
  assert.equal(time.textContent, 'in 2 days');
  assert.equal(time.title.length > 10 && !untitled.hasAttribute('title'), true);
  time.setAttribute('data-vera-threshold', '1');
  time.removeAttribute('data-vera-with-title');
  await task();
  assert.match(time.textContent, /\d{4}$/);
  assert.equal(time.hasAttribute('title'), false);
  assert.deepEqual(codes(), []);
});

test('off the clock it is written when update() says so, by the time it gives', () => {
  const document = page('<time datetime="2026-12-02T10:00:00Z" data-vera-relative-time data-vera-clock="manual">x</time>');
  const time = document.querySelector('time');
  update(time, Date.UTC(2026, 11, 2, 12));
  assert.equal(time.textContent, '2 hours ago');
  update(time, Date.UTC(2026, 11, 2, 9));
  assert.equal(time.textContent, 'in 1 hour');
});

test('one that has left the page is off the clock when it is next due, and nothing is followed (CONTROL: it was)', () => {
  const clockOf = (document) => document[Symbol.for('vera.relative-time')];
  const document = page(`<time datetime="${ago(3 * HOUR)}" data-vera-relative-time>x</time>`);
  const clock = clockOf(document);
  assert.equal(clock.due.size, 1, 'CONTROL');
  document.querySelector('time').remove();
  /** The window in view again reads everything, due or not. */
  document.defaultView.dispatchEvent(new document.defaultView.Event('focus'));
  assert.deepEqual([clock.due.size, clock.seen], [0, undefined]);
});

test('with its mark taken off its words stand and it is off the clock (CONTROL: one still marked is on it)', () => {
  const document = page(`<time datetime="${ago(3 * HOUR)}" data-vera-relative-time>x</time><time datetime="${ago(3 * HOUR)}" data-vera-relative-time>x</time>`);
  const clock = document[Symbol.for('vera.relative-time')];
  const time = document.querySelector('time');
  assert.equal(clock.due.size, 2, 'CONTROL');
  time.removeAttribute('data-vera-relative-time');
  time.firstChild.data = 'mine';
  document.defaultView.dispatchEvent(new document.defaultView.Event('focus'));
  assert.deepEqual([clock.due.size, time.textContent], [1, 'mine']);
});

test('development names what is wrong, once; production says nothing', async () => {
  page(`<time data-vera-relative-time>a</time><time datetime="soon" data-vera-relative-time>b</time><time datetime="2026-12-02T10:00" data-vera-relative-time>c</time><time datetime="${ago(HOUR)}" data-vera-relative-time data-vera-threshold="week">d</time><time datetime="${ago(HOUR)}" data-vera-relative-time><b>e</b></time><p role="log"><time datetime="${ago(HOUR)}" data-vera-relative-time>f</time></p><p data-vera-relative-time>g</p>`);
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['relative-time-no-time', 'relative-time-bad-datetime', 'relative-time-no-offset', 'relative-time-bad-threshold', 'relative-time-markup', 'relative-time-live', 'relative-time-wrong-element']);
});
