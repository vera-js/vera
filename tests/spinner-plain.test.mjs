/**
 * **The plain spinner's words in jsdom, both builds**: one that stands there when a document is adopted, its done words, new words, its end by the attribute, and
 * development's line. jsdom runs no animation, so how one added later is heard is the engines': `tests/browser/spinner-plain.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/spinner/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** A document of its own: `announce` keeps one record for each. */
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><body>${markup}</body>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return { document: window.document, heard: () => [...window.document.querySelectorAll('[data-vera-announce="polite"] > *')].map((line) => line.textContent) };
};

test('its words are said past the settle window, and its done words when the attribute goes; new words are a new load', async () => {
  const { document, heard } = page('<span data-vera-spinner data-vera-wait="Loading results"></span>');
  const spinner = document.querySelector('span');
  await wait(50);
  assert.deepEqual(heard(), [], 'nothing inside the window');
  await wait(400);
  assert.deepEqual(heard(), ['Loading results']);
  spinner.setAttribute('data-vera-wait', 'Loading more');
  await wait(400);
  assert.deepEqual(heard(), ['Loading results', 'Loading more']);
  spinner.setAttribute('data-vera-done', 'All loaded');
  spinner.removeAttribute('data-vera-wait');
  await wait(400);
  assert.deepEqual(heard(), ['Loading results', 'Loading more', 'All loaded']);
});

test('empty and "true" say "Loading", once for both; "false" says nothing, nor does one in a busy owner, nor a part of the tag', async () => {
  const { heard } = page('<span data-vera-spinner data-vera-wait></span><i data-vera-spinner data-vera-wait="true"></i>');
  const silent = page('<span data-vera-spinner data-vera-wait="false"></span><p aria-busy="true"><i data-vera-spinner data-vera-wait="Rows"></i></p><i data-vera-part="arc" data-vera-spinner data-vera-wait="Part"></i>');
  await wait(450);
  assert.deepEqual([heard(), silent.heard()], [['Loading'], []]);
});

test('development names one with no words, once, unless its owner is busy or a button that waits; production says nothing', async () => {
  said.length = 0;
  page('<span data-vera-spinner></span><p aria-busy="true"><i data-vera-spinner></i></p><button data-vera-button data-vera-wait><i data-vera-spinner></i></button>');
  await wait(300);
  assert.deepEqual(said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]), isProduction ? [] : ['spinner-silent']);
});
