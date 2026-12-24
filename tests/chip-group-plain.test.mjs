/**
 * **The plain row of chips' script in jsdom, both builds**: its role and one tab stop, the focus when a chip goes, a mark taken off, a shadow root and the development line. Its keys are the
 * tag's rows (`chip-group.test.mjs`), over the same `serve.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/chip-group/plain');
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

const ROW = (more = 'aria-label="Tags"') => `<div data-vera-chip-group ${more}><ul role="list">${['a', 'b', 'c'].map((id) => `<li data-vera-chip>${id} <button type="button" id="${id}" aria-label="Remove ${id}"></button></li>`).join('')}</ul></div>`;

test('it is a toolbar with one tab stop, Delete presses the button, and the focus of a chip that went goes to the next', async () => {
  const document = page(ROW());
  const row = document.querySelector('div');
  row.addEventListener('click', (event) => event.target.closest('[data-vera-chip]')?.remove());
  assert.deepEqual([row.getAttribute('role'), [...row.querySelectorAll('button')].map((node) => node.getAttribute('tabindex'))], ['toolbar', ['0', '-1', '-1']]);
  document.getElementById('a').focus();
  key(document.activeElement, 'ArrowRight');
  key(document.activeElement, 'Delete');
  await task();
  assert.deepEqual([document.getElementById('b'), document.activeElement.id], [null, 'c']);
});

test('its mark taken off, it is as the page wrote it; put back, it is served as the focus comes', async () => {
  const document = page(ROW());
  const row = document.querySelector('div');
  row.removeAttribute('data-vera-chip-group');
  await task();
  assert.deepEqual([row.hasAttribute('role'), row.querySelectorAll('[tabindex]').length], [false, 0]);
  row.setAttribute('data-vera-chip-group', '');
  document.getElementById('b').focus();
  assert.equal(row.getAttribute('role'), 'toolbar');
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', async () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = ROW();
  adopt(adopted);
  adopt(adopted);
  await task(40);
  assert.deepEqual([bare, adopted].map((root) => root.firstChild.getAttribute('role')), [null, 'toolbar']);
});

test('development says a row with no name; production says nothing', async () => {
  codes();
  page(ROW(''));
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['chip-group-no-label']);
});
