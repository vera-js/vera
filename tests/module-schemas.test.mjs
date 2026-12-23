/**
 * **What each package's `schema.json` says is what its calls do.** The names, the kinds and `required` are held to the
 * option types by the compiler (`tests/types/option-table.ts`), and the file to its table by `sync-schemas --check`.
 * Left for here: that the check can fail, that development's warning speaks from the table, that no other call keeps a
 * list of its own unnoticed, that every stated default is the behavior, and that production carries none of it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { distUrl, isProduction, load } from './dist.mjs';
import { packageFiles } from '../scripts/packages.mjs';
import { problemsIn, schemaOf, textOf, withTables } from '../scripts/sync-schemas.mjs';

/** A page of its own for each copy of a module, so an earlier copy's listeners hear nothing. */
let window;
let transitions = 0;
const openPage = () => {
  ({ window } = new JSDOM('<!doctype html><body><div><main></main></div></body>', { url: 'http://localhost/', pretendToBeVisual: true }));
  for (const k of ['window', 'document', 'location', 'history', 'HTMLElement', 'Node', 'Event', 'CustomEvent', 'PopStateEvent', 'MouseEvent', 'KeyboardEvent', 'Element', 'DocumentFragment', 'Text', 'Comment', 'MutationObserver', 'CSSStyleSheet', 'customElements']) globalThis[k] = window[k];
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false });
  window.document.startViewTransition = (update) => {
    transitions++;
    const updateCallbackDone = Promise.resolve(update());
    return { updateCallbackDone, finished: updateCallbackDone };
  };
};

/** The console's warnings while `run` runs. */
const said = async (run) => {
  const lines = [];
  const { warn } = console;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    await run();
  } finally {
    console.warn = warn;
  }
  return lines;
};

/** These modules keep page-wide settings and some never go back, so each case gets a page and a copy of the module. */
let copies = 0;
const freshRouter = async () => {
  openPage();
  const router = await load('router', `?copy=${copies++}`);
  router.setRouterRenderer((template, view) => { view.innerHTML = template; });
  return { ...router, element: window.document.body.firstChild, view: window.document.querySelector('main') };
};

const freshDirectives = async () => {
  openPage();
  const copy = `?copy=${copies++}`;
  const module = await load('directives', copy);
  const wireAll = async (packs, markup) => {
    module.wireDirectives([module.expressions, ...packs]);
    window.document.body.innerHTML = markup;
    await module.settled();
    return window.document.body;
  };
  return { ...module, wireAll };
};
/** A few turns, for what a stand-in's answer sets going. */
const turns = () => new Promise((r) => setTimeout(r, 20));

test('the check names a stale file and a missing one, and is content with the committed ones', async () => {
  assert.deepEqual(await problemsIn(), []);
  assert.ok(withTables().includes('packages/router'));
  const router = await schemaOf('packages/router');
  router.calls[0].keys[0].description += ' Edited.';
  const others = (path) => readFileSync(path, 'utf8');
  const isRouter = (path) => path.href.endsWith('/packages/router/schema.json');
  assert.deepEqual(await problemsIn((path) => (isRouter(path) ? textOf(router) : others(path))), ['packages/router/schema.json is stale']);
  assert.deepEqual(await problemsIn((path) => (isRouter(path) ? undefined : others(path))), ['packages/router/schema.json is missing']);
});

/**
 * Every unknown-option warning takes its list from a table, through `warnUnknownOptions`. A call still writing its own is
 * listed here until its package has a table, so a new list typed by hand is red, and so is an entry left behind.
 */
const TYPED_BY_HAND = [
  'packages/core/src/modules/init.ts',
  'packages/motion/src/host/kinetics.ts',
  'packages/renderer/src/renderer.ts',
  'packages/renderer/src/slots.ts',
];
test('no unknown-option warning keeps a list of its own, but for the calls named here', () => {
  const files = packageFiles('src/**/*.ts').filter((file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').includes('SHARED.unknownOption('));
  assert.deepEqual(files, [...TYPED_BY_HAND, 'packages/shared-utils/src/unknown-options.ts']);
});

/** Every call with a schema, as a function of its options. */
const callers = async () => {
  const { initRouter, router, element } = await freshRouter();
  let methods;
  const { autoloader, directiveLoader } = await load('autoloader');
  const { interactions, remote, sensors } = await load('directives');
  return {
    initRouter: (options) => { methods = initRouter(element, options); },
    addRoutes: (options) => methods.addRoutes([options]),
    router,
    autoloader: (options) => autoloader(import.meta.url, 'components', options),
    directiveLoader: (options) => directiveLoader(import.meta.url, 'directives', options),
    interactions,
    /** These two read their options when they are connected. */
    remote: (options) => connect(remote(options)),
    sensors: (options) => connect(sensors(options)),
  };
};
/** A host that takes each pack's connector and connects it at once. */
const connect = (pack) => pack({ seam: () => ({ push: (connector) => connector({ directive() {}, reject() {} }) }) });
/** A value of each kind, and of the one option that takes a function only its own module makes. */
const { allowRefresh } = await load('directives/allow-refresh');
const gate = allowRefresh(true);
const VALUE = { element: () => window.document.querySelector('main'), string: () => 'a', boolean: () => false, function: () => () => {}, array: () => [], object: () => ({}), allowRefresh: () => gate };

test('each listed key is taken in silence, and a made-up one is named with exactly the list', { skip: isProduction }, async () => {
  const run = await callers();
  const calls = [];
  for (const directory of withTables()) calls.push(...(await schemaOf(directory)).calls);
  /** `addRoutes` is a method of what `initRouter` returns, so a call that is `on` another comes after it. */
  calls.sort((a, b) => Number(a.on !== undefined) - Number(b.on !== undefined));
  assert.deepEqual(calls.map(({ call }) => call).sort(), Object.keys(run).sort());
  for (const { call, keys } of calls) {
    const options = Object.fromEntries(keys.map(({ name, kind }) => [name, (VALUE[name] ?? VALUE[kind[0]])()]));
    assert.deepEqual(await said(() => run[call](options)), [], call);
    /** The route's `name` twice would be a warning of its own. */
    const lines = await said(() => run[call]({ ...options, ...(call === 'addRoutes' ? { name: 'b' } : {}), madeUp: 1 }));
    assert.equal(lines.length, 1, `${call}: ${lines}`);
    assert.match(lines[0], /`?madeUp`?/);
    assert.ok(lines[0].includes(keys.map(({ name }) => name).join(', ')), lines[0]);
  }
});

/** What each default does, asked with the key left out, with it, and with its opposite. */
const DEFAULTS = {
  'initRouter.focusView': async (options) => {
    const { initRouter, element, view } = await freshRouter();
    initRouter(element, { view, handleInitial: false, ...options }).addRoutes([{ path: '/a', component: () => '<button>a</button>' }]);
    element.insertAdjacentHTML('beforeend', '<a route href="/a">a</a>');
    element.querySelector('a').click();
    for (let i = 0; i < 40 && view.innerHTML === ''; i++) await new Promise((r) => setTimeout(r, 5));
    await new Promise((r) => setTimeout(r, 20));
    assert.notEqual(view.innerHTML, '', 'the click routed');
    return window.document.activeElement === view.querySelector('button');
  },
  'initRouter.handleInitial': async (options) => {
    const { initRouter, element, view } = await freshRouter();
    initRouter(element, { view, ...options }).addRoutes([{ path: '/', component: () => 'home' }]);
    await new Promise((r) => setTimeout(r, 80));
    return view.innerHTML === 'home';
  },
  'initRouter.pushHash': async (options) => {
    const { initRouter, navigate, element, view } = await freshRouter();
    initRouter(element, { view, handleInitial: false, ...options }).addRoutes([{ path: '/a', component: () => 'a' }]);
    assert.equal(await navigate('/a#part'), true);
    return window.location.hash === '#part';
  },
  'router.animate': async (options) => {
    const { initRouter, navigate, router, element, view } = await freshRouter();
    router(options);
    initRouter(element, { view, handleInitial: false }).addRoutes([{ path: '/a', component: () => 'a' }]);
    const before = transitions;
    assert.equal(await navigate('/a'), true);
    return transitions > before;
  },
  'autoloader.extension': async (options) => {
    const { autoloader } = await load('autoloader');
    return new URL(autoloader(import.meta.url, 'components', options).url('x-a')).pathname.endsWith('/x-a.js');
  },
  'directiveLoader.extension': async (options) => {
    const { directiveLoader } = await load('autoloader');
    return new URL(directiveLoader(import.meta.url, 'directives', options).url('glow')).pathname.endsWith('/glow.js');
  },
  'interactions.allowUrls': async (options) => {
    const { interactions, wireAll } = await freshDirectives();
    let body;
    await said(async () => { body = await wireAll([interactions(options)], `<p data-vd-state="{ to: 'url(/a.png)' }" data-vd-style="{ color: 'red', '--x': to }"></p>`); });
    assert.equal(body.firstChild.style.color, 'red', 'CONTROL: the directive ran');
    return body.firstChild.style.getPropertyValue('--x') !== '';
  },
  'remote.redirects': async (options) => {
    const asked = [];
    /** With the address it answers from, which the pack judges and a Response made by hand leaves empty. */
    globalThis.fetch = async (url, init) => {
      asked.push(init.redirect);
      return Object.defineProperty(new Response('{}', { headers: { 'content-type': 'application/json' } }), 'url', { value: String(url) });
    };
    const { interactions, remote, wireAll } = await freshDirectives();
    const body = await wireAll([interactions, remote({ headers: { 'x-token': 't' }, ...options })], `<div data-vd-state="{ a: 1 }"><button data-vd-fetch="{ url: '/a', on: 'click' }">a</button></div>`);
    body.querySelector('button').click();
    await turns();
    assert.equal(asked.length, 1, 'CONTROL: it asked');
    return asked[0];
  },
  'remote.socketMarkup': async (options) => {
    let socket;
    globalThis.WebSocket = class { readyState = 1; constructor() { socket = this; } send() {} close() {} };
    const { interactions, remote, wireAll } = await freshDirectives();
    const body = await wireAll([interactions, remote(options)], `<div data-vd-state="{ a: 1 }"><b data-vd-text="a"></b><p id="zone" data-vd-stream="{ url: 'ws://localhost/live', into: '#zone' }"></p></div>`);
    socket.onopen?.();
    await said(async () => { socket.onmessage({ data: '{"a": 2}' }); socket.onmessage({ data: '<i>new</i>' }); await turns(); });
    assert.equal(body.querySelector('b').textContent, '2', 'CONTROL: the socket delivers');
    return body.querySelector('#zone i') !== null;
  },
};
test('every stated default is what leaving the key out does, and has its case here', async () => {
  const stated = [];
  for (const directory of withTables())
    for (const { call, keys } of (await schemaOf(directory)).calls)
      for (const { name, default: value } of keys) if (value !== undefined) stated.push([`${call}.${name}`, name, value]);
  assert.deepEqual(stated.map(([id]) => id).sort(), Object.keys(DEFAULTS).sort());
  for (const [id, name, value] of stated) {
    const run = DEFAULTS[id];
    const left = await run({});
    assert.equal(left, await run({ [name]: value }), `${id}: left out, it does what ${value} does`);
    const opposite = typeof value === 'boolean' ? !value : `${value}x`;
    assert.notEqual(left, await run({ [name]: opposite }), `${id}: and not what ${opposite} does`);
  }
});

test('production carries no table', { skip: !isProduction }, async () => {
  for (const directory of withTables()) {
    const name = directory.slice('packages/'.length);
    const text = readFileSync(new URL(distUrl(name)), 'utf8');
    const keys = (await schemaOf(directory)).calls.flatMap((call) => call.keys);
    assert.deepEqual(keys.filter(({ description }) => text.includes(description)), [], name);
    assert.ok(keys.some((key) => text.includes(key.name)), `CONTROL: ${name}'s bundle was read`);
  }
});
