/**
 * **What the directives hold on a page is counted per document, not per copy of the pack**: `scroll-lock` and `doc-class`
 * keep their counts on the document, so two copies on one page (a CDN bundle beside a bundled one) share them, and a
 * popped-out window has its own. Counted per copy, the last holder's copy put back the `hidden` the other had written, and
 * the page never scrolled again. And `focus-trap`, which needs no record: a trap leaves alone a Tab the trap inside it took.
 *
 * Each case has a document and copies of its own. Two copies on one page serve the same markup, each with its own state.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

let made = 0;
const page = async (copies, html = '') => {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'Event',
    'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet', 'location', 'history']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  const packs = [];
  const warn = console.warn;
  /** Development says a second copy is on the page: that is these cases' subject. */
  console.warn = () => {};
  try {
    for (let i = 0; i < copies; i++) {
      const pack = await load('directives', `?page-record-${++made}`);
      pack.wireDirectives([pack.expressions, pack.interactions]);
      packs.push(pack);
    }
  } finally {
    console.warn = warn;
  }
  const settled = async () => {
    for (const pack of packs) await pack.settled();
  };
  await settled();
  const doc = dom.window.document;
  return { dom, doc, root: doc.documentElement, packs, settled, $: (sel) => doc.querySelector(sel) };
};

const HOLDS = `<div id="s" data-vd-state="{ open: false }"><i data-vd-scroll-lock="open"></i><u data-vd-doc-class="{ no-scroll: open }"></u></div>`;

for (const [order, last] of [['the first to take it lets go first', 0], ['the last to take it lets go first', 1]])
  test(`two copies hold the scroll and a class; ${order}`, async () => {
    const p = await page(2, HOLDS);
    p.root.style.overflow = 'clip';
    const open = async (copy, value) => {
      p.packs[copy].stateOf(p.$('#s')).open = value;
      await p.settled();
      return [p.root.style.overflow, p.root.className];
    };
    assert.deepEqual(await open(0, true), ['hidden', 'no-scroll'], 'CONTROL: one copy holds both');
    assert.deepEqual(await open(1, true), ['hidden', 'no-scroll']);
    assert.deepEqual(await open(last, false), ['hidden', 'no-scroll'], 'one copy still holds both');
    assert.deepEqual(await open(1 - last, false), ['clip', ''], "the page's own overflow is back, and the class is gone");
  });

test('one copy, two documents: each counts its own holders', async () => {
  const p = await page(1, HOLDS);
  const [pack] = p.packs;
  const other = p.doc.implementation.createHTMLDocument('popped out');
  other.body.innerHTML = HOLDS;
  pack.activate(other.body);
  await p.settled();
  const read = () => [p.root.style.overflow, p.root.className, other.documentElement.style.overflow, other.documentElement.className];
  const here = pack.stateOf(p.$('#s'));
  const there = pack.stateOf(other.querySelector('#s'));
  here.open = true;
  await p.settled();
  there.open = true;
  await p.settled();
  assert.deepEqual(read(), ['hidden', 'no-scroll', 'hidden', 'no-scroll'], 'the second document is locked too');
  here.open = false;
  await p.settled();
  assert.deepEqual(read(), ['', '', 'hidden', 'no-scroll'], 'the first lets go, though the second holds');
  there.open = false;
  await p.settled();
  assert.deepEqual(read(), ['', '', '', '']);
});

test('a record a newer copy made keeps the fields this one does not know', async () => {
  const p = await page(1, HOLDS);
  const KEY = Symbol.for('vera.page');
  assert.equal(p.doc[KEY], undefined, 'CONTROL: a page that holds nothing has no record');
  const record = { locks: 1, saved: { overflow: 'clip', padding: '3px' }, classes: new Map([['no-scroll', 1]]), later: { kept: true } };
  p.doc[KEY] = record;
  p.root.style.overflow = 'hidden';
  p.root.className = 'no-scroll';
  const state = p.packs[0].stateOf(p.$('#s'));
  state.open = true;
  await p.settled();
  assert.deepEqual([record.locks, record.classes.get('no-scroll')], [2, 2], 'it joins the count that is there');
  state.open = false;
  await p.settled();
  assert.equal(p.doc[KEY], record);
  assert.deepEqual(record, { locks: 1, saved: { overflow: 'clip', padding: '3px' }, classes: new Map([['no-scroll', 1]]), later: { kept: true } });
  assert.deepEqual([p.root.style.overflow, p.root.className], ['hidden', 'no-scroll'], 'and what the other copy holds stays held');
});

test('an overflow the page writes while it is locked stays after the lock', async () => {
  const p = await page(1, HOLDS);
  p.root.style.overflow = 'clip';
  const state = p.packs[0].stateOf(p.$('#s'));
  state.open = true;
  await p.settled();
  p.root.style.overflow = 'scroll';
  state.open = false;
  await p.settled();
  assert.equal(p.root.style.overflow, 'scroll');
});

test('a window closed while it holds the scroll: letting go throws nothing, and this page is not touched', async () => {
  const p = await page(1, `${HOLDS}<iframe></iframe>`);
  const [pack] = p.packs;
  const frame = p.$('iframe');
  const inner = frame.contentDocument;
  inner.body.innerHTML = HOLDS;
  pack.activate(inner.body);
  await p.settled();
  const held = inner.querySelector('#s');
  pack.stateOf(held).open = true;
  await p.settled();
  assert.equal(inner.documentElement.style.overflow, 'hidden', 'CONTROL: the inner window is locked');
  const state = pack.stateOf(held);
  frame.remove();
  state.open = false;
  await p.settled();
  assert.deepEqual(pack.rejections().filter((r) => r.code === 'directive-threw'), []);
  pack.stateOf(p.$('#s')).open = true;
  await p.settled();
  assert.equal(p.root.style.overflow, 'hidden', 'this page locks as before');
  pack.stateOf(p.$('#s')).open = false;
  await p.settled();
  assert.equal(p.root.style.overflow, '');
});

/** Presses Tab on the focused element, and names where the focus is then. */
const tab = (p, shiftKey = false, tree = p.doc) => {
  tree.activeElement.dispatchEvent(new p.dom.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true, composed: true }));
  return tree.activeElement?.id;
};
const NESTED = `<div id="outer" data-vd-focus-trap><button id="o"></button><div id="inner" data-vd-focus-trap><button id="a"></button><button id="b"></button><button id="c"></button></div></div>`;

for (const copies of [1, 2])
  test(`a trap inside a trap moves the focus once a Tab, and keeps it (${copies === 1 ? 'one copy' : 'two copies'})`, async () => {
    const p = await page(copies, NESTED);
    p.$('#a').focus();
    assert.deepEqual([tab(p), tab(p), tab(p)], ['b', 'c', 'a'], 'forward');
    assert.deepEqual([tab(p, true), tab(p, true), tab(p, true)], ['c', 'b', 'a'], 'and back');
    p.$('#o').focus();
    assert.equal(tab(p), 'a', 'CONTROL: from outside the inner trap the outer one handles it');
    p.$('#inner').removeAttribute('data-vd-focus-trap');
    await p.settled();
    p.$('#c').focus();
    assert.equal(tab(p), 'o', 'the inner trap gone, the outer one goes round all four');
  });

test('a trap elsewhere on the page, opened from inside another, keeps the focus and gives it back', async () => {
  const p = await page(1, `<div data-vd-focus-trap><button id="o"></button><button id="opener"></button></div><div id="layer"></div>`);
  p.$('#opener').focus();
  p.$('#layer').innerHTML = `<div data-vd-focus-trap><button id="a"></button><button id="b"></button></div>`;
  await p.settled();
  p.$('#a').focus();
  assert.deepEqual([tab(p), tab(p), tab(p, true)], ['b', 'a', 'b']);
  p.$('#layer').innerHTML = '';
  await p.settled();
  assert.equal(p.doc.activeElement.id, 'opener');
  assert.equal(tab(p), 'o', 'and the first trap goes on');
});

test('a trap inside a shadow root, in a trap of the page: the focus goes round the inner one, and back to its opener', async () => {
  const p = await page(1, `<div data-vd-focus-trap><button id="o"></button><div id="host" tabindex="0"></div></div>`);
  const shadow = p.$('#host').attachShadow({ mode: 'open' });
  shadow.innerHTML = `<button id="opener"></button><div id="box"></div>`;
  p.packs[0].activate(shadow);
  shadow.querySelector('#opener').focus();
  shadow.querySelector('#box').innerHTML = `<div data-vd-focus-trap><button id="a"></button><button id="b"></button><button id="c"></button></div>`;
  await p.settled();
  shadow.querySelector('#a').focus();
  assert.deepEqual([tab(p, false, shadow), tab(p, false, shadow), tab(p, false, shadow), tab(p, true, shadow)], ['b', 'c', 'a', 'c']);
  shadow.querySelector('#box').innerHTML = '';
  await p.settled();
  assert.equal(shadow.activeElement?.id, 'opener');
});

test('Tab with the focus on the trap itself goes to its first item, and Shift+Tab to its last', async () => {
  const p = await page(1, `<div id="t" tabindex="-1" data-vd-focus-trap><button id="a"></button><button id="b"></button><button id="c"></button></div>`);
  p.$('#t').focus();
  assert.equal(tab(p), 'a');
  p.$('#t').focus();
  assert.equal(tab(p, true), 'c');
});
