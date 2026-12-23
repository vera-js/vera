/**
 * **The router keeps at most one removed element alive, and lets it go** — measured by collection, in a child process. It holds
 * the element it read its window from (`state.settledBy`), so an element removed with no `deleteRouter` stays until the next
 * navigation asks again. Controls: an element still in the page lives and a dropped object dies.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { isProduction } from './dist.mjs';

/** Every case, each on routers of its own: how many of the elements it removed are alive after gc. */
const child = () => JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--expose-gc', '--no-warnings', '--input-type=module', '-e', `
  import { JSDOM } from 'jsdom';
  const { window } = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['HTMLElement', 'CustomEvent', 'Event', 'requestAnimationFrame']) globalThis[key] = window[key];
  window.scrollTo = () => {};
  /** jsdom's own keeps the element it was last asked on alive, with no router at all. The router asks it for links; there are none. */
  window.Element.prototype.querySelectorAll = () => [];
  globalThis.window = window;
  globalThis.document = window.document;
  const { load } = await import('./tests/dist.mjs');
  const { initRouter, navigate } = await load('router');
  let routed = 0;
  let paths = 0;
  /** A router on a new element, navigated once so its element is the one asked, then removed. Only a WeakRef leaves. */
  const removed = async (withDelete) => {
    const element = document.body.appendChild(document.createElement('div'));
    const view = element.appendChild(document.createElement('main'));
    const router = initRouter(element, { view, focusView: false, handleInitial: false });
    router.addRoutes([{ path: '/:any', action: () => void routed++ }]);
    await navigate('/p' + ++paths);
    if (withDelete) router.deleteRouter();
    element.remove();
    return new WeakRef(element);
  };
  const alive = async (refs) => {
    for (let i = 0; i < 6; i++) { await new Promise((resolve) => setTimeout(resolve)); global.gc(); }
    return refs.filter((ref) => ref.deref() !== undefined).length;
  };
  const deleted = await alive([await removed(true)]);
  const refs = [await removed(false), await removed(false), await removed(false)];
  const waiting = await alive(refs);
  await navigate('/p' + ++paths);
  const navigated = await alive(refs);
  const kept = document.body.appendChild(document.createElement('div'));
  initRouter(kept, { view: kept, handleInitial: false });
  const dropped = new WeakRef({ plain: true });
  const living = await alive([new WeakRef(kept)]);
  process.stdout.write(JSON.stringify({ routed, deleted, waiting, navigated, living, connected: kept.isConnected, dropped: await alive([dropped]) }));
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));

test('a removed router element is collected after deleteRouter or the next navigation, and at most one waits', () => {
  const { routed, deleted, waiting, navigated, living, connected, dropped } = child();
  assert.equal(routed, 4, 'CONTROL: each router routed');
  assert.deepEqual([living, connected, dropped], [1, true, 0], 'CONTROL: a connected element lives, and gc ran');
  assert.equal(deleted, 0, 'deleteRouter lets it go at once');
  assert.ok(waiting <= 1, `${waiting} removed elements were alive before a navigation`);
  assert.equal(navigated, 0, 'and none after it');
});
