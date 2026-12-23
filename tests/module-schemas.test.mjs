/**
 * **What each package's `schema.json` says is what its calls do.** The names, the kinds and `required` are held to the
 * option types by the compiler (`tests/types/option-table.ts`), and the file to its table by `sync-schemas --check`.
 * Left for here: that the check can fail, that development's warning speaks from the table, that no other call keeps a
 * list of its own unnoticed, that every stated default is the behavior, and that production carries none of it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { distUrl, isProduction, load } from './dist.mjs';
import { packageFiles } from '../scripts/packages.mjs';
import { problemsIn, schemaOf, textOf, withTables } from '../scripts/sync-schemas.mjs';

/** `@verajs/ssr` brings a DOM of its own: `tests/ssr-schema.test.mjs`. */
const inBrowser = () => withTables().filter((directory) => directory !== 'packages/ssr');

/** A page of its own for each copy of a module, so an earlier copy's listeners hear nothing. */
let window;
let transitions = 0;
const openPage = () => {
  ({ window } = new JSDOM('<!doctype html><body><div><main></main></div></body>', { url: 'http://localhost/', pretendToBeVisual: true }));
  for (const k of ['window', 'document', 'location', 'history', 'HTMLElement', 'Node', 'Event', 'CustomEvent', 'PopStateEvent', 'MouseEvent', 'KeyboardEvent', 'Element', 'DocumentFragment', 'Text', 'Comment', 'MutationObserver', 'CSSStyleSheet', 'ShadowRoot', 'customElements']) globalThis[k] = window[k];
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
/**
 * The renderer's defaults are its core's, so these cases share one page and one wiring: `wire` sets a default, and only a
 * later `wire` replaces it. Each case therefore asks for the key left out BEFORE anything has set it.
 */
let rendererPage;
const onRendererPage = async () => {
  if (!rendererPage) {
    openPage();
    const core = await load('core');
    rendererPage = { window, core, ...(await load('renderer')), ...(await load('renderer/slots')) };
    core.wire([rendererPage.renderer, rendererPage.slots]);
  }
  ({ window } = rendererPage);
  globalThis.document = window.document;
  let tags = 0;
  const mount = (options, draw) => {
    const tag = `x-schema-${copies++}-${tags++}`;
    window.customElements.define(tag, class extends window.HTMLElement { connectedCallback() { rendererPage.core.init({ host: this, ...options }, () => draw); } });
    const element = window.document.body.appendChild(window.document.createElement(tag));
    rendererPage.core.flush();
    return element;
  };
  return { ...rendererPage, mount };
};
/** One played element, served by the page's own host in the same call: the rules it was given. */
const rulesWith = async (host, options, keyframes) => {
  openPage();
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
  const { [host]: configure } = await motionHosts[host]();
  const { renderHostMotion } = await load('motion/host-ssr', `?copy=${copies++}`);
  const { intersection } = await load('motion/intersection', `?copy=${copies++}`);
  window.document.body.innerHTML = `<i data-vd-motion="{ play: 1, keyframes: { opacity: '0, 1', ${keyframes} } }"></i>`;
  /** The two bundles hold a play driver already, and a second one is refused by name. */
  const wire = [configure(options), ...(host === 'motionHost' ? [intersection] : [])];
  let report;
  await said(() => { report = renderHostMotion(window.document, { wire }); });
  assert.equal(report.rendered, 1, 'CONTROL: it was served');
  return window.document.head.textContent;
};
const motionHosts = {
  motion: () => load('motion', `?copy=${copies++}`),
  motionLite: () => load('motion/starter-lite', `?copy=${copies++}`),
  motionHost: () => load('motion/host', `?copy=${copies++}`),
};
/** Core and the renderer in the page there is now; `component` puts one on it whose `init` takes these options. */
const freshCore = async () => {
  const copy = `?copy=${copies++}`;
  /**
   * In development every copy of core writes its hook maker (`$s`) into the one registry they share. The page's own is put
   * back: a directives copy loaded later would else take its hooks from this core and its stores from the other, and hear no write.
   */
  const { inserts } = await import('@verajs/inserts');
  const { $s } = inserts;
  const { define, effect, init, signal, wire } = await load('core', copy);
  if ($s) inserts.$s = $s;
  wire([(await load('renderer', copy)).renderer]);
  return {
    effect,
    signal,
    /** The class `define` returned, and an element of it on the page where its tag is registered. */
    defined: (options, setup = () => () => 'a') => {
      const tag = `x-schema-${copies++}`;
      const made = define({ ...options, tag }, setup);
      return { made, element: customElements.get(tag) && window.document.body.appendChild(window.document.createElement(tag)) };
    },
    component: (options, setup = () => () => 'a') => {
      const tag = `x-schema-${copies++}`;
      customElements.define(tag, class extends HTMLElement { connectedCallback() { init({ ...options, host: this }, setup); } });
      return window.document.body.appendChild(window.document.createElement(tag));
    },
  };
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
 * Every unknown-option warning takes its list from a table, through `warnUnknownOptions`. Empty: every package that names
 * an unknown option has a table now. A new list typed by hand is red, and is named here only until its package has one.
 */
const TYPED_BY_HAND = [];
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
  const { renderer } = await load('renderer');
  const { slots } = await load('renderer/slots');
  const { motion } = await motionHosts.motion();
  const { motionLite } = await motionHosts.motionLite();
  const { motionHost } = await motionHosts.motionHost();
  const { kinetics } = await load('motion/kinetics');
  const { sequence } = await load('motion/sequence');
  const { tween } = await load('motion/tween');
  const { renderHostMotion, renderMotion } = await load('motion/ssr');
  const { component, defined, effect, signal } = await freshCore();
  return {
    renderer,
    slots,
    motion,
    motionLite,
    motionHost,
    kinetics,
    sequence,
    tween: (options) => tween(0, 1, options),
    renderMotion: (options) => renderMotion(window.document, options),
    renderHostMotion: (options) => renderHostMotion(window.document, options),
    init: (options) => component(options),
    /** In a setup, since a hook with no owner is refused outside one. */
    effect: (options) => component({}, () => { effect(() => {}, options); return () => 'a'; }),
    signal: (options) => signal(0, options),
    /** Registered whatever the case says: its options are read when an element of it connects. */
    define: (options) => defined({ ...options, register: true }),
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
const VALUE = { element: () => window.document.querySelector('main'), string: () => 'a', boolean: () => false, number: () => 1, function: () => () => {}, array: () => [], object: () => ({}), allowRefresh: () => gate, shadow: () => 'open', foreignNodes: () => 'drop', observeSlots: () => 'lazy', timing: () => 'layout', signal: () => new AbortController().signal, /** No time: there are no animations to ask here. */ duration: () => 0 };

test('each listed key is taken in silence, and a made-up one is named with exactly the list', { skip: isProduction }, async () => {
  const run = await callers();
  const calls = [];
  for (const directory of inBrowser()) calls.push(...(await schemaOf(directory)).calls);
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

test('what is not an object has no options to name: a string is not read letter by letter', { skip: isProduction }, async () => {
  const run = await callers();
  /** Motion's calls take no null: each reads its options at once. */
  const noNull = ['kinetics', 'motion', 'motionHost', 'motionLite', 'renderHostMotion', 'renderMotion', 'sequence'];
  const optional = ['autoloader', 'directiveLoader', 'effect', 'interactions', 'remote', 'renderer', 'router', 'sensors', 'signal', 'slots', ...noNull];
  /** Not the calls that must be given an object: `initRouter` throws without a view, a route is one, `tween` needs its `onUpdate`, and core's `define` and `init` a tag and a host. */
  assert.deepEqual([...optional, 'addRoutes', 'define', 'init', 'initRouter', 'tween'].sort(), Object.keys(run).sort());
  for (const call of optional) {
    const named = async (options) => (await said(() => run[call](options))).filter((line) => line.includes('(unknown-option)')).length;
    for (const given of ['deep', 5, undefined, ...(noNull.includes(call) ? [] : [null])]) assert.equal(await named(given), 0, `${call}(${JSON.stringify(given)})`);
    assert.equal(await named({ madeUp: 1 }), 1, `CONTROL: ${call}`);
  }
});

/** Whether a component removed and put back is a new one, and not the one that was paused. */
const setsUpAgain = async (how, options) => {
  openPage();
  const core = await freshCore();
  let setups = 0;
  const made = core[how](options, () => { setups++; return () => 'a'; });
  const element = made.element ?? made;
  await turns();
  assert.equal(setups, 1, 'CONTROL: it was set up');
  element.remove();
  await turns();
  window.document.body.append(element);
  await turns();
  return setups === 2;
};
/** What each default does, asked with the key left out, with it, and with its opposite. */
const allowsUrls = (host) => async (options) => (await rulesWith(host, options, "'background-image': 'url(a.png), url(b.png)'")).includes('url(');
const allowsPositioning = (host) => async (options) => /z-index: 9/i.test(await rulesWith(host, options, "'z-index': '9, 9'"));
const DEFAULTS = {
  'motion.allowUrls': allowsUrls('motion'),
  'motion.allowPositioning': allowsPositioning('motion'),
  'motionLite.allowUrls': allowsUrls('motionLite'),
  'motionLite.allowPositioning': allowsPositioning('motionLite'),
  'motionHost.allowUrls': allowsUrls('motionHost'),
  'motionHost.allowPositioning': allowsPositioning('motionHost'),
  'tween.duration': async (options) => {
    openPage();
    globalThis.matchMedia = window.matchMedia;
    /** What it asks the engine for: a server's DOM has no animations. */
    let asked;
    globalThis.KeyframeEffect = class { constructor(target, frames, timing) { asked = timing.duration; } getComputedTiming() { return { progress: 0 }; } };
    globalThis.Animation = class {};
    const { tween } = await load('motion/tween', `?copy=${copies++}`);
    const stop = new AbortController();
    const done = tween(0, 1, { onUpdate() {}, signal: stop.signal, ...options });
    stop.abort();
    assert.equal(await done, false, 'CONTROL: it had begun, and was stopped');
    return asked;
  },
  'renderMotion.inline': async (options) => {
    openPage();
    const { renderMotion } = await load('motion/ssr', `?copy=${copies++}`);
    window.document.body.innerHTML = `<i data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, scroll: '100%, 0%' }"></i>`;
    assert.equal(renderMotion(window.document, { diagnostics: false, ...options }).rendered, 1, 'CONTROL: it was served');
    return window.document.querySelector('i > style') !== null;
  },
  'signal.deep': async (options) => {
    const held = { n: 1 };
    return (await freshCore()).signal(held, options).value === held;
  },
  'define.formAssociated': async (options) => (openPage(), (await freshCore()).defined(options).made.formAssociated === true),
  'define.ownsChildren': async (options) => (openPage(), (await freshCore()).defined(options).made.ownsChildren === true),
  'define.register': async (options) => (openPage(), (await freshCore()).defined(options).element !== undefined),
  'define.persist': (options) => setsUpAgain('defined', options),
  'init.persist': (options) => setsUpAgain('component', options),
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
    return autoloader(import.meta.url, 'components', options).url('x-a').endsWith('/x-a.js');
  },
  'directiveLoader.extension': async (options) => {
    const { directiveLoader } = await load('autoloader');
    return directiveLoader(import.meta.url, 'directives', options).url('glow').endsWith('/glow.js');
  },
  'renderer.shadow': async (options) => {
    const { core, renderer, mount } = await onRendererPage();
    core.wire([renderer(options)]);
    return mount({}, () => core.html`<p></p>`).shadowRoot !== null;
  },
  'renderer.foreignNodes': async (options) => {
    const { core, renderer, mount } = await onRendererPage();
    core.wire([renderer(options)]);
    const other = core.signal(false);
    const { shadowRoot } = mount({ shadow: 'open' }, () => (other.value ? core.html`<b></b>` : core.html`<p></p>`));
    shadowRoot.append(window.document.createElement('i'));
    await said(() => { other.value = true; core.flush(); });
    assert.ok(shadowRoot.querySelector('b'), 'CONTROL: the template changed');
    return shadowRoot.querySelector('i') !== null;
  },
  'slots.observeSlots': async (options) => {
    const { core, slots, mount } = await onRendererPage();
    core.wire([slots(options)]);
    const element = mount({ shadow: false }, () => core.html`<main></main>`);
    await turns();
    const child = element.appendChild(window.document.createElement('b'));
    core.flush();
    await turns();
    return child.parentNode === element;
  },
  'interactions.allowUrls': async (options) => {
    const { interactions, wireAll } = await freshDirectives();
    let body;
    await said(async () => { body = await wireAll([interactions(options)], `<p data-vd-state="{ to: 'url(/a.png)' }" data-vd-style="{ color: 'red', '--x': to }"></p>`); });
    assert.equal(body.firstChild.style.color, 'red', 'CONTROL: the directive ran');
    return body.firstChild.style.getPropertyValue('--x') !== '';
  },
  'remote.allowAutoSend': async (options) => {
    const asked = [];
    globalThis.fetch = async (url, init) => {
      asked.push(init.method);
      return Object.defineProperty(new Response('{}', { headers: { 'content-type': 'application/json' } }), 'url', { value: String(url) });
    };
    const { interactions, remote, wireAll } = await freshDirectives();
    await said(async () => {
      await wireAll([interactions, remote(options)], `<div data-vd-state="{ a: 1 }"><i data-vd-fetch="{ url: '/a', on: 'load' }"></i><b data-vd-fetch="{ url: '/a', on: 'load', method: 'POST' }"></b></div>`);
      await turns();
    });
    assert.ok(asked.includes('GET'), 'CONTROL: what reads is asked for');
    return asked.includes('POST');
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
    const made = [];
    globalThis.WebSocket = class { readyState = 1; constructor() { made.push(this); } send() {} close() {} };
    const { interactions, remote, wireAll } = await freshDirectives();
    const body = await wireAll([interactions, remote(options)], `<div data-vd-state="{ a: 1 }"><b data-vd-text="a"></b><p id="zone" data-vd-stream="{ url: 'ws://localhost/live', into: '#zone' }"></p></div>`);
    const [socket] = made;
    socket.onopen?.();
    await said(async () => { socket.onmessage({ data: '{"a": 2}' }); socket.onmessage({ data: '<i>new</i>' }); await turns(); });
    assert.equal(body.querySelector('b').textContent, '2', 'CONTROL: the socket delivers');
    return body.querySelector('#zone i') !== null;
  },
  'remote.socketSend': async (options) => {
    const made = [];
    globalThis.WebSocket = class { readyState = 1; sent = 0; constructor() { made.push(this); } send() { this.sent++; } close() {} };
    const { interactions, remote, wireAll } = await freshDirectives();
    let body;
    await said(async () => {
      body = await wireAll([interactions, remote(options)], `<div data-vd-state="{ a: 1, out: 0 }"><b data-vd-text="a"></b><button data-vd-on-click="{ out: 1 }"></button><p data-vd-stream="{ url: 'ws://localhost/live', send: 'out' }"></p></div>`);
      const [socket] = made;
      socket.onopen?.();
      socket.onmessage({ data: '{"a": 2}' });
      body.querySelector('button').click();
      await turns();
    });
    assert.equal(body.querySelector('b').textContent, '2', 'CONTROL: the socket delivers');
    return made[0].sent > 0;
  },
};
test('every stated default is what leaving the key out does, and has its case here', async () => {
  const stated = [];
  for (const directory of inBrowser())
    for (const { call, keys } of (await schemaOf(directory)).calls)
      for (const { name, values, default: value } of keys)
        if (value !== undefined) stated.push([`${call}.${name}`, name, value, values?.find((word) => word !== value) ?? (typeof value === 'boolean' ? !value : typeof value === 'number' ? value + 1 : `${value}x`)]);
  assert.deepEqual(stated.map(([id]) => id).sort(), Object.keys(DEFAULTS).sort());
  for (const [id, name, value, opposite] of stated) {
    const run = DEFAULTS[id];
    const left = await run({});
    assert.equal(left, await run({ [name]: value }), `${id}: left out, it does what ${value} does`);
    assert.notEqual(left, await run({ [name]: opposite }), `${id}: and not what ${opposite} does`);
  }
});

test('production carries no table', { skip: !isProduction }, async () => {
  for (const directory of inBrowser()) {
    const name = directory.slice('packages/'.length);
    /** Every bundle the package ships, its other entries included. */
    const folder = new URL('.', distUrl(name));
    const text = readdirSync(folder).filter((file) => /\.m?js$/.test(file)).map((file) => readFileSync(new URL(file, folder), 'utf8')).join('\n');
    const keys = (await schemaOf(directory)).calls.flatMap((call) => call.keys);
    assert.deepEqual(keys.filter(({ description }) => text.includes(description)), [], name);
    assert.ok(keys.some((key) => text.includes(key.name)), `CONTROL: ${name}'s bundle was read`);
  }
});
