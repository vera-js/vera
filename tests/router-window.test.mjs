/**
 * **The router lives in its element's window**: a router in an iframe or a popped-out window reads and writes that window's
 * URL, hears that window's Back button, and leaves the window its module was loaded in alone. `opener` below is that window.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const open = (url) => new JSDOM('<!doctype html><body></body>', { url, pretendToBeVisual: true }).window;
const opener = open('http://localhost/opener');
for (const key of ['HTMLElement', 'CustomEvent', 'Event', 'requestAnimationFrame']) globalThis[key] = opener[key];
globalThis.window = opener;
globalThis.document = opener.document;

const { go, initRouter, navigate } = await load('router');
const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

/** A router on a new element of `win`, with the paths it routed. */
const routerIn = (win, options = {}) => {
  const element = win.document.body.appendChild(win.document.createElement('div'));
  const view = element.appendChild(win.document.createElement('main'));
  const seen = [];
  const router = initRouter(element, { view, focusView: false, handleInitial: false, ...options });
  router.addRoutes(['/', '/a', '/b', '/child'].map((path) => ({ path, action: () => void seen.push(path) })));
  return { element, router, seen, close: () => (router.deleteRouter(), element.remove()) };
};

test('a router in another window writes that window\'s URL and hears its Back, and the opener is left alone', async () => {
  const child = open('http://localhost/child');
  const { seen, close } = routerIn(child);
  await navigate('/a');
  await navigate('/b');
  assert.equal(child.location.pathname, '/b');
  assert.equal(opener.location.pathname, '/opener');
  child.history.back();
  await settle();
  assert.equal(child.location.pathname, '/a');
  assert.deepEqual(seen, ['/a', '/b', '/a'], 'Back in its own window routed it');
  opener.dispatchEvent(new opener.PopStateEvent('popstate', { state: null }));
  await settle();
  assert.deepEqual(seen, ['/a', '/b', '/a'], "the opener's Back is not this router's");
  close();
});

test('the first route is the one its own window was opened at, base included', async () => {
  const child = open('http://localhost/app/child');
  child.document.head.innerHTML = '<base href="/app/">';
  const { seen, close } = routerIn(child, { handleInitial: true });
  await settle();
  assert.deepEqual(seen, ['/child']);
  await navigate('/a');
  assert.equal(child.location.pathname, '/app/a');
  close();
});

test('the router moves to the next window when its elements have left the last one', async () => {
  const first = open('http://localhost/');
  const second = open('http://localhost/');
  const one = routerIn(first);
  await navigate('/a');
  one.close();
  const two = routerIn(second);
  await navigate('/a');
  assert.deepEqual([first.location.pathname, second.location.pathname], ['/a', '/a'], 'the same path is a new one in the new window');
  assert.deepEqual(two.seen, ['/a']);
  first.dispatchEvent(new first.PopStateEvent('popstate', { state: null }));
  await settle();
  assert.deepEqual(two.seen, ['/a'], 'the window left behind says nothing');
  two.close();
});

/** `before`: what the page calls between the move and the navigation. No router is made after the move. */
for (const [how, before] of [['', () => {}], [', though go() settled the window first', () => go(0)]])
  test(`an element moved to another window is followed by the next navigation, and its Back is heard there${how}`, async () => {
    const first = open('http://localhost/first');
    const second = open('http://localhost/second');
    first.history.go = second.history.go = () => {};
    const { element, seen, close } = routerIn(first);
    await navigate('/a');
    second.document.body.appendChild(element);
    before();
    await navigate('/a');
    await navigate('/b');
    assert.deepEqual([first.location.pathname, second.location.pathname], ['/a', '/b']);
    second.history.back();
    await settle();
    assert.equal(second.location.pathname, '/a');
    assert.deepEqual(seen, ['/a', '/a', '/b', '/a'], "the new window's Back routed it");
    first.dispatchEvent(new first.PopStateEvent('popstate', { state: null }));
    await settle();
    assert.deepEqual(seen, ['/a', '/a', '/b', '/a'], 'the window it left says nothing');
    close();
  });

test('a deleted router no longer answers for the window, though its element is still in it', async () => {
  const child = open('http://localhost/child');
  const inside = routerIn(child);
  await navigate('/a');
  inside.router.deleteRouter();
  assert.equal(inside.element.isConnected, true, 'CONTROL: the element stayed');
  const outside = routerIn(opener);
  await navigate('/b');
  assert.deepEqual([child.location.pathname, opener.location.pathname], ['/a', '/b']);
  inside.element.remove();
  outside.close();
});

test('an iframe removed whole is let go by the next navigation, though the element is still connected in it', async (t) => {
  const child = open('http://localhost/child');
  const inside = routerIn(child);
  t.after(inside.close);
  await navigate('/a');
  /** What a removed iframe's document answers in every engine. */
  Object.defineProperty(child.document, 'defaultView', { value: null });
  assert.equal(inside.element.isConnected, true, 'CONTROL: connected, with no window');
  const outside = routerIn(opener);
  t.after(outside.close);
  await navigate('/b');
  assert.deepEqual([child.location.pathname, opener.location.pathname], ['/a', '/b']);
});

test('deleting the last router of another window leaves the opener as it was', async () => {
  const child = open('http://localhost/child');
  const page = open('http://localhost/page');
  const { close } = routerIn(child);
  await navigate('/a');
  const heard = [];
  const before = globalThis.window;
  page.addEventListener = (type) => void heard.push(type);
  globalThis.window = page;
  try {
    close();
  } finally {
    globalThis.window = before;
  }
  assert.deepEqual(heard, [], 'nothing listens there');
});

test('a window whose routers are gone is let go: the page is the router\'s again', async () => {
  const child = open('http://localhost/child');
  const inside = routerIn(child);
  await navigate('/a');
  assert.equal(child.location.pathname, '/a');
  /** Removed as an iframe is: with no `deleteRouter`. */
  inside.element.remove();
  const went = [];
  const real = opener.history.go;
  opener.history.go = (delta) => void went.push(delta);
  try {
    go(-1);
  } finally {
    opener.history.go = real;
  }
  assert.deepEqual(went, [-1]);
  const outside = routerIn(opener);
  await navigate('/a');
  assert.deepEqual([opener.location.pathname, child.location.pathname], ['/a', '/a']);
  assert.deepEqual([outside.seen, inside.seen], [['/a'], ['/a']], 'the same path is a new one on the page');
  inside.router.deleteRouter();
  outside.close();
});

/** `window.open('', 'panel')` and an iframe with no address: `location` is `about:blank` and the base is the opener's. */
test('a window with no URL of its own keeps the opener\'s: navigate and a link both route', async (t) => {
  const frame = opener.document.body.appendChild(opener.document.createElement('iframe'));
  const blank = frame.contentWindow;
  const { element, seen, close } = routerIn(opener);
  t.after(() => (close(), frame.remove()));
  await navigate('/');
  blank.document.body.appendChild(element);
  assert.equal(element.ownerDocument.defaultView.location.href, 'about:blank', 'CONTROL: it moved, and that window has no URL');
  assert.equal(await navigate('/b'), true);
  const link = element.appendChild(blank.document.createElement('a'));
  link.setAttribute('route', '');
  link.setAttribute('href', '/child');
  const click = new blank.MouseEvent('click', { bubbles: true, cancelable: true });
  link.dispatchEvent(click);
  await settle();
  assert.equal(click.defaultPrevented, true, 'the router took the click');
  assert.deepEqual(seen, ['/', '/b', '/child']);
  assert.equal(opener.location.pathname, '/child');
});

/** Each way the routers' window changes under a navigation, and the route's own wait it changes under. */
const deleted = ['its last router is deleted', ({ router }) => router.deleteRouter()];
const removed = ['its element is removed and a router starts on the page', ({ element }) => (element.remove(), routerIn(opener).close)];
for (const [wait, how, leave] of [['load', ...deleted], ['component', ...deleted], ['load', ...removed], ['component', ...removed]])
  test(`a navigation waiting for its ${wait} when ${how} is dropped, and the opener's history does not move`, async (t) => {
    const child = open('http://localhost/child');
    const inside = routerIn(child);
    t.after(inside.close);
    let loaded;
    inside.router.addRoutes([{ path: '/slow', [wait]: () => new Promise((resolve) => (loaded = resolve)) }]);
    await navigate('/a');
    const was = [opener.location.href, opener.history.length];
    const pending = navigate('/slow');
    await settle();
    assert.equal(typeof loaded, 'function', 'CONTROL: the route is waiting');
    t.after(leave(inside) ?? (() => {}));
    loaded();
    assert.equal(await pending, false);
    assert.deepEqual([opener.location.href, opener.history.length], was);
    assert.equal(child.location.pathname, '/a');
  });

test('CONTROL: a router in the window the module was loaded in works as it did', async () => {
  const { seen, close } = routerIn(opener);
  await navigate('/b');
  assert.equal(opener.location.pathname, '/b');
  assert.deepEqual(seen, ['/b']);
  close();
});

test('routers in two windows at once are said once in development, and follow the first', async () => {
  const child = open('http://localhost/child');
  const warnings = [];
  const warn = console.warn;
  console.warn = (...parts) => warnings.push(parts.join(' '));
  try {
    const one = routerIn(opener);
    const two = routerIn(child);
    await navigate('/a');
    assert.deepEqual([opener.location.pathname, child.location.pathname], ['/a', '/child']);
    one.close();
    two.close();
  } finally {
    console.warn = warn;
  }
  assert.equal(warnings.filter((line) => line.includes('router-two-windows')).length, isProduction ? 0 : 1, warnings.join('\n'));
});

/** A module of its own, because the warning is said once a page. */
test('a router moved to a second window is said by the next navigation, with nothing else called', async (t) => {
  const { initRouter, navigate } = await load('router', '?moved');
  const child = open('http://localhost/child');
  const warn = t.mock.method(console, 'warn', () => {});
  const said = () => warn.mock.calls.filter(({ arguments: parts }) => parts.join(' ').includes('router-two-windows')).length;
  const [one, two] = [0, 1].map(() => {
    const element = opener.document.body.appendChild(opener.document.createElement('div'));
    const router = initRouter(element, { view: element, focusView: false, handleInitial: false });
    router.addRoutes([{ path: '/a', action: () => {} }, { path: '/b', action: () => {} }]);
    return { element, router };
  });
  t.after(() => [one, two].forEach(({ element, router }) => (router.deleteRouter(), element.remove())));
  await navigate('/a');
  child.document.body.appendChild(two.element);
  assert.equal(said(), 0, 'CONTROL: nothing was said before');
  await navigate('/b');
  assert.equal(said(), isProduction ? 0 : 1);
});

test('with routers in two windows the settled one keeps the window while connected, though an earlier one comes back', async (t) => {
  const first = open('http://localhost/first');
  const second = open('http://localhost/second');
  first.history.go = second.history.go = () => {};
  const one = routerIn(first);
  const two = routerIn(second);
  t.after(() => (one.close(), two.close()));
  one.element.remove();
  /** Settles on the second, and routes nothing: a navigation would drop the removed router. */
  go(0);
  first.document.body.appendChild(one.element);
  await navigate('/a');
  assert.deepEqual([first.location.pathname, second.location.pathname], ['/first', '/a']);
});
