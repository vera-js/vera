/**
 * **The plain code input's script in jsdom, both builds**: that nothing is on an input until somebody is in it, a paste, `otpcomplete`, autosubmit, the lit box, a masked code and its button,
 * a mark taken off, a shadow root and the development lines. What it shares with the tag (`code.ts`) has its cases in `otp-input.test.mjs`; the boxes and undo are the engines'
 * (`tests/browser/otp-input-plain.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/otp-input/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const CODE = 'aria-label="C" autocomplete="one-time-code" inputmode="numeric" maxlength="6" data-vera-otp-input';
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const codes = (at) => {
  const log = [];
  at.addEventListener('otpcomplete', (event) => log.push([event.target.localName, event.detail.value]));
  return log;
};
const send = (input, type, inputType, data = null) => {
  const event = new input.ownerDocument.defaultView.InputEvent(type, { bubbles: true, composed: true, cancelable: true, inputType, data });
  input.dispatchEvent(event);
  return event.defaultPrevented;
};
const edit = (input, value) => {
  send(input, 'beforeinput', 'insertText');
  input.value = value;
  send(input, 'input', 'insertText');
};
const lit = (input) => input.style.getPropertyValue('--_vera-otp-lit');

test('nothing is on the input until somebody is in it, the caret\'s box is lit while they are, and nothing is left after', async () => {
  const document = page(`<input ${CODE} value="12">`);
  const input = document.querySelector('input');
  const written = input.outerHTML;
  await task();
  assert.equal(input.outerHTML, written);
  input.focus();
  input.setSelectionRange(1, 1);
  document.dispatchEvent(new document.defaultView.Event('selectionchange'));
  assert.equal(lit(input), '1');
  input.value = '123456';
  input.setSelectionRange(6, 6);
  document.dispatchEvent(new document.defaultView.Event('selectionchange'));
  assert.equal(lit(input), '5', 'full: the last');
  input.setAttribute('style', 'color: red');
  await task();
  assert.equal(lit(input), '5', 'the page rewrote its style');
  input.removeAttribute('style');
  await task();
  input.blur();
  assert.equal(input.outerHTML, written);
});

test('a paste is cleaned, and otpcomplete comes from the input, once; a fill nobody announced is told too (CONTROL: the value the page wrote is not)', () => {
  const document = page(`<input ${CODE}><input ${CODE} value="111111">`);
  const [input, filled] = document.querySelectorAll('input');
  const log = codes(document);
  input.focus();
  assert.equal(send(input, 'beforeinput', 'insertFromPaste', '123-456'), true);
  assert.deepEqual([input.value, log.splice(0)], ['123456', [['input', '123456']]]);
  assert.equal(send(input, 'beforeinput', 'insertFromPaste', '123456'), true, 'a whole code over a full one');
  assert.deepEqual(log.splice(0), []);
  send(filled, 'input', '');
  assert.deepEqual(log.splice(0), [], 'CONTROL');
  filled.value = '222222';
  send(filled, 'input', '');
  assert.deepEqual(log, [['input', '222222']]);
});

test('data-vera-autosubmit sends the form a task later, not when canceled, busy or reset, nor as "false" (CONTROL: with no mark, not)', async () => {
  for (const [mark, plan, sent] of [['data-vera-autosubmit', '', 1], ['', '', 0], ['data-vera-autosubmit="false"', '', 0], ['data-vera-autosubmit', 'cancel', 0], ['data-vera-autosubmit', 'busy', 0], ['data-vera-autosubmit', 'reset', 0]]) {
    const document = page(`<form><input ${CODE} ${mark}><button>Go</button></form>`);
    const form = document.querySelector('form'), input = document.querySelector('input');
    let submits = 0;
    form.addEventListener('submit', (event) => (event.preventDefault(), submits++));
    if (plan === 'cancel') form.addEventListener('otpcomplete', (event) => event.preventDefault());
    if (plan === 'busy') form.setAttribute('aria-busy', 'true');
    input.focus();
    edit(input, '123456');
    assert.equal(submits, 0, 'not in the edit');
    if (plan === 'reset') form.reset();
    await task();
    assert.equal(submits, sent, `${mark} ${plan}`);
  }
});

test('its button shows a masked code and hides it, sends nothing, and says so; not another\'s, nor one the page refused (CONTROL)', async () => {
  const BUTTON = '<button data-vera-part="reveal" aria-controls="c" aria-pressed="false">Show</button>';
  const document = page(`<form>${BUTTON}<input id="c" ${CODE} data-vera-masked><input id="d" ${CODE} data-vera-masked></form>`);
  const button = document.querySelector('button');
  const [input, other] = document.querySelectorAll('input');
  let submits = 0;
  document.addEventListener('submit', (event) => (event.preventDefault(), submits++));
  const state = () => [button.getAttribute('aria-pressed'), input.hasAttribute('data-vera-otp-shown'), other.hasAttribute('data-vera-otp-shown')];
  const seen = [];
  for (let at = 0; at < 3; at++) {
    button.click();
    seen.push(state());
  }
  assert.deepEqual([seen, submits], [[['true', true, false], ['false', false, false], ['true', true, false]], 0]);
  input.removeAttribute('data-vera-masked');
  await task();
  assert.deepEqual(state(), ['false', false, false], 'no longer masked');
  button.click();
  assert.deepEqual([state(), submits], [['false', false, false], 1], 'CONTROL: the page\'s own button again');
  input.setAttribute('data-vera-masked', '');
  button.addEventListener('click', (event) => event.preventDefault(), { once: true });
  button.click();
  assert.deepEqual(state(), ['false', false, false], 'refused');
});

test('a mark taken off is the end of it, with nothing of ours left; put back, it is served again', async () => {
  const document = page(`<input ${CODE}>`);
  const input = document.querySelector('input');
  const log = codes(document);
  input.focus();
  assert.equal(lit(input), '0', 'CONTROL');
  input.removeAttribute('data-vera-otp-input');
  await task();
  assert.equal(input.hasAttribute('style'), false);
  assert.equal(send(input, 'beforeinput', 'insertFromPaste', '123-456'), false);
  edit(input, '123456');
  assert.deepEqual(log, []);
  input.setAttribute('data-vera-otp-input', '');
  await task();
  assert.equal(lit(input), '5');
  edit(input, '1');
  edit(input, '123456');
  assert.equal(log.length, 1);
});

test('one that has the focus already is served, one in the tag is the tag\'s, and a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page(`<div data-vera-otp-input-host><input ${CODE}></div><p></p><p></p>`);
  const paste = (input) => send(input, 'beforeinput', 'insertFromPaste', '123-456');
  assert.equal(paste(document.querySelector('input')), false);
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = `<input ${CODE}>`;
  const input = adopted.querySelector('input');
  input.focus();
  adopt(adopted);
  adopt(adopted);
  assert.equal(lit(input), '0');
  assert.deepEqual([paste(bare.querySelector('input')), paste(input), input.value], [false, true, '123456']);
});

test('development names what is wrong, once; production says nothing', async () => {
  said.length = 0;
  const OTC = 'autocomplete="one-time-code"';
  page(`<div data-vera-otp-input></div><input data-vera-otp-input type="number" aria-label="C" ${OTC} maxlength="6"><input data-vera-otp-input aria-label="C" ${OTC}><input data-vera-otp-input aria-label="C" maxlength="6"><input data-vera-otp-input ${OTC} maxlength="6"><input data-vera-otp-input aria-label="C" ${OTC} maxlength="20"><input ${CODE}>`);
  await task();
  await task();
  assert.deepEqual(said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]), isProduction ? [] : ['otp-input-wrong-element', 'otp-input-number', 'otp-input-no-maxlength', 'otp-input-no-autocomplete', 'otp-input-unnamed', 'otp-input-long']);
});
