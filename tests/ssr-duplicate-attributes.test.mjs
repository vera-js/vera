/**
 * **A repeated attribute is its FIRST occurrence, as every parser keeps it** (2026-11-23). HTML's tokenizer drops a
 * repeated name, so `<a href="javascript:…" href="/safe">` is a `javascript:` link in a browser. The server's DOM kept
 * the last — `getAttribute('href')` answered `/safe` while the bytes it served navigated to the first — and a nested
 * component rebuilt from `<x title="first" TITLE="second">` read and served `second`. Each row is compared with jsdom's
 * parser (parse5), which the engines agree with on this rule.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const real = new JSDOM('<!doctype html><body></body>').window.document;
const { renderToString } = await import('@verajs/ssr');
const shim = globalThis.document;

const read = (doc, markup, selector, name) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  return host.querySelector(selector)?.getAttribute(name);
};

test('the DOM reads the first of a repeated attribute, as the parser does', () => {
  const ROWS = [
    ['<a href="javascript:alert(1)" href="/safe">x</a>', 'a', 'href'],
    ['<p title="first" TITLE="second">x</p>', 'p', 'title'],
    ["<p data-k='1' data-k=2 data-K=\"3\">x</p>", 'p', 'data-k'],
    ['<svg><g viewBox="0 0 1 1" viewbox="9 9 9 9"></g></svg>', 'g', 'viewBox'],
  ];
  for (const [markup, selector, name] of ROWS) {
    const theirs = read(real, markup, selector, name);
    assert.ok(theirs !== undefined && theirs !== null, `CONTROL: the parser read ${name} in ${markup}`);
    assert.equal(read(shim, markup, selector, name), theirs, markup);
  }
});

test('a nested component reads and serves the first of a repeated attribute', async () => {
  const dir = new URL('./fixtures/ssr/generated-dup-attrs/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  try {
    writeFileSync(new URL('child.js', dir), `
import { init, html } from '@verajs/core';
customElements.define('dup-kid', class extends HTMLElement {
  connectedCallback() { init(this, () => () => html\`<i>\${this.getAttribute('title')}</i>\`); }
});
`);
    writeFileSync(new URL('parent.js', dir), `
import { init, html } from '@verajs/core';
import './child.js';
export default class P extends HTMLElement {
  connectedCallback() { init(this, () => () => html\`<div><dup-kid title="first" TITLE="second"></dup-kid></div>\`); }
}
customElements.define('dup-parent', P);
`);
    const { html: markup } = await renderToString(new URL('parent.js', dir));
    assert.ok(markup.includes('<i>first</i>'), `the child read the first (${markup})`);
    const holder = real.createElement('div');
    holder.innerHTML = markup;
    assert.equal(holder.querySelector('dup-kid')?.getAttribute('title'), 'first', `served: ${markup}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/**
 * **The first attribute of a name wins, a binding's included** (Brian, 2026-12-10): each row of
 * `duplicate-attribute-rows.mjs`, served and parsed back, holds what core's renderer renders on the client
 * (`duplicate-attribute.test.mjs`), and every attribute the server drops is named (`duplicate-attribute`, in every
 * build: a server's warning is its log). A warning is said once per tag and name, so the names are compared as a set.
 */
test('a repeated attribute name serves what the client renders', async () => {
  const { ROWS, attributesOf, drawn, valuesOf } = await import('./duplicate-attribute-rows.mjs');
  const { serializeTemplate } = await import('@verajs/ssr');
  const { html } = await import('@verajs/core');
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(String(args[0]));
  const expected = new Set();
  const words = new Set();
  try {
    let compared = 0;
    for (const [name, source, values, renders, , names, extra = {}] of ROWS) {
      const markup = serializeTemplate(drawn(source)(html, valuesOf(values, { calls: 0 })));
      for (const n of names) expected.add(n.replace(/[A-Z]/g, (c) => c.toLowerCase()));
      if (extra.words !== undefined) words.add(extra.words);
      if (extra.server === false) continue;
      const host = real.createElement('div');
      host.innerHTML = markup;
      const element = host.querySelector('p, input');
      assert.ok(element, `CONTROL: ${name} served an element (${markup})`);
      assert.equal(attributesOf(element), renders, `${name}: ${markup}`);
      if (extra.text !== undefined) assert.equal(element.textContent, extra.text, name);
      compared++;
    }
    assert.ok(compared >= 18, `${compared} rows compared`);
  } finally {
    console.warn = warn;
  }
  const named = new Set(said.filter((s) => /duplicate-(attribute|binding)/.test(s)).map((s) => /writes `([^`]+)`/.exec(s)?.[1].replace(/[A-Z]/g, (c) => c.toLowerCase())));
  assert.ok(expected.size >= 3, 'CONTROL: some rows drop');
  assert.deepEqual([...named].sort(), [...expected].sort(), 'every dropped name is named, and nothing else');
  /** Said once per tag and name, so a phrase is looked for among every warning, not per row. */
  assert.ok(words.size >= 1, 'CONTROL: a row asks for a phrase');
  for (const phrase of words) assert.ok(said.some((s) => s.includes(phrase)), `a warning says "${phrase}"`);
});

/**
 * **A word inside a quoted value is never an earlier write of its name** (2026-12-10, found by the suites): the server
 * reads the tag's statics before a binding as the tokenizer reads them, so `title="see href docs"` holds no `href` and a
 * bound `href` after it is written. Read by a word scan instead, the binding was dropped as a repeat.
 */
test('a bound name after a static value holding that word is written', async () => {
  const { serializeTemplate } = await import('@verajs/ssr');
  const { html } = await import('@verajs/core');
  const tpl = (strings, ...values) => html(Object.assign([...strings], { raw: [...strings] }), ...values);
  for (const [label, template, name, value] of [
    ['double quotes', tpl(['<a title="see href docs" href=', '>x</a>'], '/x'), 'href', '/x'],
    ['single quotes', tpl(["<a title='see href docs' href=", '>x</a>'], '/x'), 'href', '/x'],
    ['after another binding', tpl(['<a id=', ' title="an href" href=', '>x</a>'], 'i', '/x'), 'href', '/x'],
  ]) {
    const host = real.createElement('div');
    host.innerHTML = serializeTemplate(template);
    assert.equal(host.firstElementChild?.getAttribute(name), value, `${label}: ${host.innerHTML}`);
  }
});

/**
 * **A `?x` binding's cut of a static of its name is not named, on any bound name** (2026-12-10): `?hidden=${v} hidden`
 * serves the binding and cuts the static as the client does, without a warning (the old behavior of a sigil, outside the
 * first-wins rule). The server marks such a binding by one bit per bound name up to 31 and keeps the rest in a list, so
 * the case runs at the first bound name and at the 32nd. Each case has its own tag: a warning is said once per tag and
 * name. The control, a plain binding before the same static, must be named, or the capture saw nothing.
 */
test('a ?x binding cuts a static of its name without naming it, past 31 bound names too', async () => {
  const { serializeTemplate } = await import('@verajs/ssr');
  const { html } = await import('@verajs/core');
  const tpl = (strings, ...values) => html(Object.assign([...strings], { raw: [...strings] }), ...values);
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(String(args[0]));
  const before = Array.from({ length: 31 }, (_, k) => ` a${k}=`);
  const served = {};
  try {
    served.first = serializeTemplate(tpl(['<b ?hidden=', ' hidden>x</b>'], true));
    served.past = serializeTemplate(tpl([`<i${before[0]}`, ...before.slice(1), ' ?hidden=', ' hidden>x</i>'], ...before.map((_, k) => `${k}`), true));
    served.control = serializeTemplate(tpl(['<s hidden=', ' hidden>x</s>'], 'a'));
  } finally {
    console.warn = warn;
  }
  const named = (tag) => said.filter((s) => s.includes(`<${tag}>`) && /duplicate-(attribute|binding)/.test(s));
  assert.equal(named('s').length, 1, `CONTROL: a plain binding's cut is named (${said.join(' | ')})`);
  for (const [key, tag] of [['first', 'b'], ['past', 'i']]) {
    const host = real.createElement('div');
    host.innerHTML = served[key];
    assert.equal(host.firstElementChild?.getAttribute('hidden'), '', `${key}: ${served[key]}`);
    assert.deepEqual(named(tag), [], `${key}: the ?x cut is not named`);
  }
  const past = real.createElement('div');
  past.innerHTML = served.past;
  assert.equal(past.firstElementChild?.attributes.length, 32, `CONTROL: the ?hidden is the 32nd bound name (${served.past})`);
});
