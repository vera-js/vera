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
  for (const k of ['window', 'document', 'location', 'history', 'HTMLElement', 'Node', 'Event', 'CustomEvent', 'PopStateEvent', 'MouseEvent']) globalThis[k] = window[k];
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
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
const callNamed = (schema, name) => schema.calls.find(({ call }) => call === name);
const names = (call) => call.keys.map(({ name }) => name);

/** The router's settings are page-wide and some never go back, so each case gets a copy of the module. */
let copies = 0;
const freshRouter = async () => {
  openPage();
  const router = await load('router', `?copy=${copies++}`);
  router.setRouterRenderer((template, view) => { view.innerHTML = template; });
  return { ...router, element: window.document.body.firstChild, view: window.document.querySelector('main') };
};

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
 * Every unknown-option warning takes its list from a table. A call still typing its own is listed here until its package
 * has one, so a new list typed by hand is red, and so is an entry left behind when its call is converted.
 */
const TYPED_BY_HAND = [
  'packages/autoloader/src/entry.ts',
  'packages/core/src/modules/init.ts',
  'packages/directives/src/remote.ts',
  'packages/directives/src/sensors.ts',
  'packages/motion/src/host/kinetics.ts',
  'packages/renderer/src/renderer.ts',
  'packages/renderer/src/slots.ts',
];
const typedByHand = (source) => /SHARED\.unknownOption\(/.test(source) && !/Object\.keys\([A-Z_]+\.keys\)/.test(source);
test('no unknown-option warning keeps a list of its own, but for the calls named here', () => {
  assert.equal(typedByHand("warn(SHARED.unknownOption(key, 'animate, base'))"), true, 'the scan sees a typed list');
  assert.equal(typedByHand("const known = Object.keys(ROUTER.keys);\nwarn(SHARED.unknownOption(key, known.join(', ')))"), false);
  const files = packageFiles('src/**/*.ts').filter((file) => typedByHand(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')));
  assert.deepEqual(files, TYPED_BY_HAND);
});

test('router: each listed key is taken in silence, and a made-up one is named with exactly the list', { skip: isProduction }, async () => {
  const schema = await schemaOf('packages/router');
  const value = { element: () => window.document.querySelector('main'), string: () => '/a', boolean: () => false, function: () => () => {}, array: () => [], object: () => ({}) };
  const allOf = (call) => Object.fromEntries(call.keys.map(({ name, kind }) => [name, value[kind[0]]()]));
  const { initRouter, router, element } = await freshRouter();
  const [init, module, routes] = ['initRouter', 'router', 'addRoutes'].map((name) => callNamed(schema, name));
  let methods;
  const calls = [
    [init, (options) => { methods = initRouter(element, options); }],
    [module, (options) => router(options)],
    [routes, (options) => methods.addRoutes([options])],
  ];
  for (const [call, run] of calls) {
    assert.deepEqual(await said(() => run(allOf(call))), [], call.call);
    const lines = await said(() => run({ ...allOf(call), name: undefined, madeUp: 1 }));
    const about = lines.filter((line) => line.includes('madeUp'));
    assert.equal(about.length, 1, `${call.call}: ${lines}`);
    assert.ok(about[0].includes(names(call).join(', ')), about[0]);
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
    assert.notEqual(left, await run({ [name]: !value }), `${id}: and not what ${!value} does`);
  }
});

test('production carries no table', { skip: !isProduction }, async () => {
  const text = readFileSync(new URL(distUrl('router')), 'utf8');
  const { calls } = await schemaOf('packages/router');
  const found = calls.flatMap(({ keys }) => keys).filter(({ description }) => text.includes(description));
  assert.deepEqual(found, []);
  assert.ok(text.includes('handleInitial'), 'CONTROL: the bundle was read');
});
