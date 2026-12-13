/**
 * **A value a watch wrote is not kept alive once the store holds another — measured by collection, in an isolated child
 * process.** `watch` tells its own cascade by a record of what its last write put in each key. A record whose value the
 * store no longer holds is dropped when a firing finds it; kept, it held the replaced value (a whole list) until the
 * next tagged write to that key.
 *
 * The instrument is gc, alone in its own process (`--expose-gc`), as `menu-retention` does. The list is made inside its
 * own function, so no local variable keeps it; the WeakRef is to it. Controls: a dropped plain object dies (gc ran); the
 * watch wrote the list (the store held it); and a list a watch wrote that the store still holds stays alive.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { isProduction } from './dist.mjs';

const child = () => JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--expose-gc', '--no-warnings', '--input-type=module', '-e', `
  import { JSDOM } from 'jsdom';
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet', 'location', 'history', 'requestAnimationFrame', 'cancelAnimationFrame'])
    globalThis[k] = dom.window[k];
  console.warn = () => {};
  console.error = () => {};
  const { load } = await import('./tests/dist.mjs');
  const { wireDirectives, expressions, interactions, settled, stateOf } = await load('directives');
  /** seen + 1 is arithmetic: the expressions tier, without which the watch on box refuses its body and never counts. */
  wireDirectives([expressions, interactions]);
  const doc = dom.window.document;
  /** Two carriers: in each, one watch copies src into box, and another watches box. */
  doc.body.innerHTML = [0, 1].map(() => '<div data-vd-state="{ src: null, t: 0, box: null, seen: 0 }">' +
    '<i data-vd-watch="{ t: { box: src } }"></i><b data-vd-watch="{ box: { seen: seen + 1 } }"></b></div>').join('');
  await settled();
  const [dropped, kept] = doc.querySelectorAll('[data-vd-state]');
  /** One list per carrier, written by the watch; nothing outside the store keeps it. */
  const write = async (carrier) => {
    const list = Array.from({ length: 1000 }, (_, i) => ({ i }));
    stateOf(carrier).src = list;
    stateOf(carrier).t = 1;
    await settled();
    const wrote = stateOf(carrier).box === list || stateOf(carrier).box?.length === 1000;
    return { ref: new WeakRef(list), wrote };
  };
  const a = await write(dropped);
  const b = await write(kept);
  /** The first carrier's list is replaced from outside, in both keys; the watch on box fires and finds the record stale. */
  stateOf(dropped).src = null;
  stateOf(dropped).box = [];
  await settled();
  stateOf(kept).src = null;
  await settled();
  const plain = new WeakRef({ plain: true });
  for (let i = 0; i < 6; i++) { global.gc(); await new Promise((r) => setImmediate(r)); }
  process.stdout.write(JSON.stringify({
    plainDied: plain.deref() === undefined,
    wrote: a.wrote && b.wrote,
    seen: stateOf(dropped).seen,
    droppedDied: a.ref.deref() === undefined,
    keptAlive: b.ref.deref() !== undefined,
  }));
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));

test('a list a watch wrote dies once the store holds another; one the store still holds lives', () => {
  const r = child();
  assert.equal(r.plainDied, true, 'CONTROL: gc ran (a dropped plain object died)');
  assert.equal(r.wrote, true, 'CONTROL: the watch wrote each list into box');
  assert.equal(r.seen, 2, 'CONTROL: the watch on box fired on the write and on the outside replacement');
  assert.equal(r.keptAlive, true, 'CONTROL: a written list the store still holds lives');
  assert.equal(r.droppedDied, true, 'the replaced list is not kept alive by the record of the write');
});
