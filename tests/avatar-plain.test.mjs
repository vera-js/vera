/**
 * **The plain avatar in jsdom, both builds.** jsdom loads no picture and runs no animation, so its events are dispatched here; how one added later is heard, a picture that really
 * loads and the look are `tests/browser/avatar-plain.test.js`'s. A name's initials and hue are `avatar.test.mjs`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/avatar/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  adopt(window.document);
  return window.document;
};
const fallbackOf = (avatar) => avatar.querySelector('[data-vera-avatar-fallback]');
const told = (avatar) => { const node = fallbackOf(avatar); return node && [node.textContent, node.getAttribute('role'), node.getAttribute('aria-label'), node.getAttribute('aria-hidden')]; };
const fire = (img, type) => img.dispatchEvent(new img.ownerDocument.defaultView.Event(type));

test('with no picture its name is drawn and said, follows a new one, and with none a person stands in', async () => {
  const document = page('<span data-vera-avatar data-vera-name="Grace Hopper"></span><span data-vera-avatar aria-hidden="true"></span>');
  const [avatar, nobody] = document.querySelectorAll('[data-vera-avatar]');
  assert.deepEqual(told(avatar), ['GH', 'img', 'Grace Hopper', null]);
  assert.deepEqual([told(nobody), fallbackOf(nobody).firstChild.localName], [['', null, null, 'true'], 'svg']);
  const hue = fallbackOf(avatar).getAttribute('data-vera-avatar-fallback');
  avatar.setAttribute('data-vera-name', 'Alan Turing');
  await task();
  assert.deepEqual(told(avatar), ['AT', 'img', 'Alan Turing', null]);
  assert.notEqual(fallbackOf(avatar).getAttribute('data-vera-avatar-fallback'), hue);
  assert.deepEqual(codes(), []);
});

test('a picture has its state as its mark; one that fails has its alt\'s initials over it, unsaid, and one that loads after it has none', async () => {
  const avatar = page('<span data-vera-avatar><img src="/a.jpg" alt="Ada Lovelace"></span>').querySelector('span');
  const img = avatar.querySelector('img');
  fire(img, 'load');
  assert.deepEqual([img.getAttribute('data-vera-avatar'), told(avatar)], ['loaded', null]);
  fire(img, 'error');
  assert.deepEqual([img.getAttribute('data-vera-avatar'), told(avatar)], ['failed', ['AL', null, null, 'true']]);
  const fallback = fallbackOf(avatar);
  await task();
  assert.equal(fallbackOf(avatar) === fallback, true, 'our own part coming is no news');
  fire(img, 'load');
  assert.equal(told(avatar), null);
  img.remove();
  await task();
  assert.deepEqual([img.hasAttribute('data-vera-avatar'), told(avatar)?.[0]], [false, '']);
  /** Said a task later, which on a busy machine is after the row: waited for, so it is not heard in the next. */
  for (let i = 0; !isProduction && said.length === 0 && i < 400; i++) await task();
  assert.deepEqual(codes(), isProduction ? [] : ['avatar-no-name'], 'it has neither a picture nor a name');
});

test('with its mark taken off nothing of ours is left in it, and it is followed no more (CONTROL: before, both were there)', async () => {
  const avatar = page('<span data-vera-avatar><img src="/a.jpg" alt="Ada Lovelace"></span>').querySelector('span');
  const img = avatar.querySelector('img');
  fire(img, 'error');
  await task();
  assert.deepEqual([img.getAttribute('data-vera-avatar'), avatar.children.length], ['failed', 2], 'CONTROL');
  avatar.removeAttribute('data-vera-avatar');
  await task();
  assert.equal(avatar.innerHTML, '<img src="/a.jpg" alt="Ada Lovelace">');
  fire(img, 'error');
  await task();
  assert.equal(avatar.children.length, 1);
});

test('development names what it lacks, once, and a mark on the picture; production says nothing', async () => {
  const document = page('<span data-vera-avatar></span><span data-vera-avatar><img src="/a.jpg"></span><span data-vera-avatar data-vera-name="A"><i data-vera-part="status" data-vera-status="away"></i></span><img data-vera-avatar src="/b.jpg" alt="B"><span data-vera-avatar><img src="/c.jpg" alt=""></span>');
  await task();
  if (!isProduction) assert.match(said[0], /data-vera-name="Ada Lovelace"/);
  assert.deepEqual(codes(), isProduction ? [] : ['avatar-no-name', 'avatar-no-alt', 'avatar-status-silent', 'avatar-wrong-element']);
  fire(document.querySelector('span > img'), 'error');
  await task();
  await task();
  assert.deepEqual(codes(), []);
});
