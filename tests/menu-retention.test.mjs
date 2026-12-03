/**
 * **A menu the page renders anew at each opening keeps none of its old items alive — measured by collection, in an
 * isolated child process.** The element lends what it writes on each item (its role, a shown shortcut's
 * `aria-hidden`, `aria-keyshortcuts`) and keeps a record of each until it gives it back, so an item that left the menu
 * must be given back at the next opening, not held until the element is removed.
 *
 * The instrument is gc, alone in its own process (`--expose-gc`), as `motion-host-retention` does. Each generation of
 * items is made, dressed by an opening and replaced inside its own function, so no local variable keeps it; the
 * WeakRef is to its first item. Controls: a dropped plain object dies (gc ran); every generation was dressed (its item
 * had our role while it was in the menu); and the generation still in the menu is alive and dressed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { isProduction } from './dist.mjs';

const child = () => JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--expose-gc', '--no-warnings', '--input-type=module', '-e', `
  import { JSDOM } from 'jsdom';
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle'])
    globalThis[k] = dom.window[k];
  console.warn = () => {};
  console.error = () => {};
  const { load } = await import('./tests/dist.mjs');
  const { flush } = await load('core');
  await load('vera-components/menu');
  const settle = async () => { for (let i = 0; i < 3; i++) { flush(); await new Promise((r) => setTimeout(r, 0)); } };
  const doc = dom.window.document;
  doc.body.innerHTML = '<vera-menu><button slot="trigger">Recent</button><div slot="menu"></div></vera-menu>';
  await settle();
  const menu = doc.querySelector('[slot="menu"]');
  const opening = () => menu.dispatchEvent(Object.assign(new dom.window.Event('toggle'), { newState: 'open' }));
  const refs = [];
  let dressed = 0;
  /** One generation: rendered, dressed by an opening, and read; nothing outside keeps its items. */
  const render = async (n) => {
    menu.innerHTML = '<button>File ' + n + ' <kbd>Ctrl+' + n + '</kbd></button><hr><button>Other ' + n + '</button>';
    await settle();
    opening();
    const first = menu.querySelector('button');
    if (first.getAttribute('role') === 'menuitem' && first.querySelector('kbd').getAttribute('aria-hidden') === 'true') dressed++;
    refs.push(new WeakRef(first));
  };
  for (let n = 1; n <= 4; n++) await render(n);
  await settle();
  const dropped = new WeakRef({ plain: true });
  for (let i = 0; i < 6; i++) { global.gc(); await new Promise((r) => setImmediate(r)); }
  const last = refs.pop();
  process.stdout.write(JSON.stringify({
    dressed,
    droppedDied: dropped.deref() === undefined,
    keptDressed: last.deref()?.isConnected === true && last.deref().getAttribute('role') === 'menuitem',
    oldAlive: refs.filter((r) => r.deref() !== undefined).length,
  }));
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));

test('items the page replaced are collected; the items in the menu stay dressed', () => {
  const r = child();
  assert.equal(r.droppedDied, true, 'CONTROL: gc ran (a dropped plain object died)');
  assert.equal(r.dressed, 4, 'CONTROL: every generation was dressed, so the element lent on its items');
  assert.equal(r.keptDressed, true, 'CONTROL: the items in the menu are alive and keep their role');
  assert.equal(r.oldAlive, 0, `the menu kept ${r.oldAlive} replaced generation(s) alive`);
});
