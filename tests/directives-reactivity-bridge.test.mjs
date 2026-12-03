/**
 * **THE ENGINE LAYER ON THE KERNEL, AND HOW PACKS REACH IT: ONE VERB, ANY ORDER.** On a kernel page the engine's services
 * (state, the value grammar, reflections) arrive as `reactivity`, a kernel connector. A pack (`interactions`, `sensors`,
 * …) is engine-shaped, so its export is bridged: handed the kernel's seams, it gives its directives to the `reactivity`
 * registrar when that is wired, or leaves them on the list of waiting packs contributed under the same name, which
 * `reactivity` drains when it arrives (and re-points, so a pack wired after that reaches the registrar through the list). So `wireDirectives([reactivity, interactions])`, `wireDirectives([interactions, reactivity])` and a pack wired
 * in a later call all give the same page.
 *
 * A pack wired with no engine layer would sit on the list while its markup did nothing; development says so once, after
 * the scripts that run before the page is parsed (`pack-needs-reactivity`), and production carries none of it. A layer
 * wired after that still takes the pack off the list: the warning reports a page that was not ready, not a lost pack.
 *
 * Each case gets its own document and its own module copies (the kernel and the engine each hold module state, one per
 * copy, as two bundles on a page do), so no case's kernel ever sees another case's markup.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { packageFiles } from '../scripts/packages.mjs';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const GLOBALS = ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet', 'getComputedStyle'];

let copies = 0;
/** A fresh document holding `html`, made the global one, and fresh copies of the kernel, the engine and interactions. */
const page = async (html) => {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of GLOBALS) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  const q = `?bridge-${++copies}`;
  const kernel = await load('directives/kernel', q);
  const engine = await load('directives/standalone', q);
  const { interactions } = await load('directives/interactions', q);
  return { dom, kernel, engine, interactions, $: (sel) => dom.window.document.querySelector(sel) };
};

/** Delivery runs through MutationObserver and the engine's scheduler: wait past both. */
const settle = () => new Promise((r) => setTimeout(r, 40));

/** Every `console.warn` line said from now until `stop()`. */
const listen = () => {
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  return { said, stop: () => { console.warn = warn; } };
};

const MARKUP = `<div id="s" data-vd-state="{ greeting: 'Hello' }"><b id="t" data-vd-text="greeting"></b></div>`;

/**
 * The reading every order must give: `state` (the engine's own directive) carried its value, and `text` (the pack's)
 * reflected it. A pack that never reached the engine leaves `#t` empty; an engine that never reached the kernel leaves
 * `stateOf` without the value.
 */
const assertWired = (p, how) => {
  assert.equal(p.engine.stateOf(p.$('#s'))?.greeting, 'Hello', `${how}: the engine's state directive activated`);
  assert.equal(p.$('#t').textContent, 'Hello', `${how}: the pack's text directive reflected it`);
};

test('[reactivity, interactions]: the engine layer first, then the pack', async () => {
  const p = await page(MARKUP);
  const { said, stop } = listen();
  try {
    p.kernel.wireDirectives([p.engine.reactivity, p.interactions]);
    await settle();
  } finally {
    stop();
  }
  assertWired(p, 'engine first');
  assert.deepEqual(said.filter((l) => l.includes('pack-needs-reactivity')), [], 'no warning when the layer is wired');
});

test('[interactions, reactivity]: the pack first waits on the list, and the engine layer takes it', async () => {
  const p = await page(MARKUP);
  const { said, stop } = listen();
  try {
    p.kernel.wireDirectives([p.interactions, p.engine.reactivity]);
    await settle();
  } finally {
    stop();
  }
  assertWired(p, 'pack first');
  assert.deepEqual(said.filter((l) => l.includes('pack-needs-reactivity')), [],
    'no warning when the layer arrives in the same wiring');
});

test('a pack wired in a later call, after the engine layer, reaches it directly', async () => {
  const p = await page(MARKUP);
  p.kernel.wireDirectives(p.engine.reactivity);
  await settle();
  assert.equal(p.$('#t').textContent, '', 'CONTROL: with no pack, text does nothing yet');
  p.kernel.wireDirectives(p.interactions);
  await settle();
  assertWired(p, 'pack later');
});

test('a pack with no engine layer: development warns once and the markup waits; a layer wired later still takes it', async () => {
  const p = await page(MARKUP);
  const { said, stop } = listen();
  try {
    p.kernel.wireDirectives(p.interactions);
    await settle();
  } finally {
    stop();
  }
  const warned = said.filter((l) => l.includes('pack-needs-reactivity'));
  assert.equal(warned.length, isProduction ? 0 : 1, `development names it once: ${said.join(' | ')}`);
  if (!isProduction) assert.match(warned[0], /interactions/, 'the warning names the pack');
  assert.equal(p.$('#t').textContent, '', 'the pack is inert with no engine layer');
  p.kernel.wireDirectives(p.engine.reactivity);
  await settle();
  assertWired(p, 'layer after the warning');
});

/**
 * **A pack wired after the list was drained reaches the registrar through the list.** The first pack contributed the
 * list under `'reactivity'`, so that name stays the list for the page's life (one holder); `reactivity` points the
 * list's `push` at its registrar. A pack wired after that calls the same `push`, and must not sit on a list no one
 * drains again.
 */
test('a pack waits, the layer drains the list, and a pack wired after that still reaches the layer', async () => {
  const p = await page(MARKUP);
  p.kernel.wireDirectives(p.interactions);
  p.kernel.wireDirectives(p.engine.reactivity);
  await settle();
  assertWired(p, 'the waiting pack');
  const { sensors } = await load('directives/sensors', `?bridge-${copies}`);
  assert.equal(p.engine.describeDirectives().some((d) => d.name === 'in-view'), false,
    'CONTROL: no sensor is registered before the sensors pack is wired');
  p.kernel.wireDirectives(sensors);
  await settle();
  assert.equal(p.engine.describeDirectives().some((d) => d.name === 'in-view'), true,
    'the pack wired after the drain registered with the engine layer');
});

/**
 * **The engine layer wired twice keeps the first.** Either the registrar or the list the first layer re-pointed holds
 * the name; a second claim (the same layer again, or a second engine copy on the page) is refused by name and must
 * neither throw nor re-point the list, so packs wired later still reach the first layer.
 */
for (const [order, first] of [['the layer first', (p) => [p.engine.reactivity, p.interactions]],
  ['a pack first', (p) => [p.interactions, p.engine.reactivity]]]) {
  test(`the engine layer wired twice (${order}): the second is refused by name, nothing throws, the page works`, async () => {
    const p = await page(MARKUP);
    const { said, stop } = listen();
    try {
      p.kernel.wireDirectives(first(p));
      p.kernel.wireDirectives(p.engine.reactivity);
      await settle();
    } finally {
      stop();
    }
    assertWired(p, `wired twice, ${order}`);
    /** The kernel's reporter prints in development only; production refuses the same way, silently. */
    if (!isProduction) {
      assert.equal(said.some((l) => l.includes('kernel-seam-taken') && l.includes('"reactivity"')), true,
        `the second claim on "reactivity" is refused by name: ${said.join(' | ')}`);
    }
  });
}

/**
 * **Every seams object answers `seam`.** A bridged pack calls `seams.seam('reactivity')` whichever host wired it, so a
 * host that builds seams without `seam` throws in every pack. Each host marks its seams `_$seams$: true`; every source
 * that builds one must also define `seam`. A floor on the corpus: the engine, the kernel and motion's server seams.
 */
test('every source that builds seams (`_$seams$: true`) answers seam(), so a bridged pack works on any host', () => {
  const hosts = [];
  for (const file of packageFiles('src/**/*.ts')) {
    if (file.endsWith('.d.ts')) continue;
    const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    if (/_\$seams\$: true,/.test(text)) hosts.push({ file, answers: /\bseam: \(/.test(text) });
  }
  assert.equal(hosts.length >= 3, true, `CONTROL: the engine, the kernel and motion's ssr seams were found: ${hosts.map((h) => h.file)}`);
  assert.deepEqual(hosts.filter((h) => !h.answers).map((h) => h.file), [], 'every seams host defines seam');
});

test('the engine path is unchanged: the engine\'s own wireDirectives still takes the bridged pack', async () => {
  const p = await page(MARKUP);
  p.engine.wireDirectives(p.interactions);
  await settle();
  assertWired(p, 'engine-hosted');
});

test('pack-needs-reactivity costs production nothing', () => {
  const dir = new URL('../packages/directives/dist/', import.meta.url);
  const min = readFileSync(new URL('vera-directives-interactions.min.js', dir), 'utf8');
  const dev = readFileSync(new URL('development/vera-directives-interactions.js', dir), 'utf8');
  assert.equal(dev.includes('pack-needs-reactivity'), true, 'CONTROL: the development build carries it');
  assert.equal(min.includes('pack-needs-reactivity'), false, 'no code in production');
  assert.equal(min.includes('.seam("reactivity")'), true, 'CONTROL: the bridge itself is in production');
});

test('families on the kernel: on-click delegates from the element\'s root, bind-* reflects, cloak comes off last', async () => {
  const p = await page(`<div id="s" data-vd-state="{ n: 1 }">
    <button id="b" data-vd-on-click="{ n: 5 }">set</button>
    <b id="t" data-vd-cloak data-vd-bind-title="n" data-vd-text="n"></b>
  </div>`);
  p.kernel.wireDirectives([p.engine.reactivity, p.interactions]);
  await settle();
  assert.equal(p.$('#t').getAttribute('title'), '1', 'bind-title (a family member) reflected the state');
  assert.equal(p.$('#t').hasAttribute('data-vd-cloak'), false, 'the cloak came off once the element started');
  p.$('#b').click();
  await settle();
  assert.equal(p.engine.stateOf(p.$('#s')).n, 5, 'on-click (a delegated family member) ran its assignments');
  assert.equal(p.$('#t').getAttribute('title'), '5', 'and the reflection followed');
  assert.equal(p.$('#t').textContent, '5', 'CONTROL: the exact-named text directive followed too');
});

test('a family member wired late is swept by strict mode like an exact name', async () => {
  const p = await page(`<div id="s" data-vd-state="{ n: 1 }"><b id="t" data-vd-bind-title="n"></b></div>`);
  p.kernel.wireDirectives([p.engine.reactivity, p.interactions]);
  await settle();
  assert.equal(p.$('#t').getAttribute('title'), '1', 'CONTROL: bind-title is live before strict mode');
  /** Held before the sweep: strict mode stops `state` too, and the store object outlives its directive. */
  const store = p.engine.stateOf(p.$('#s'));
  p.kernel.wireDirectives(p.kernel.strict);
  await settle();
  store.n = 9;
  await settle();
  assert.equal(p.$('#t').getAttribute('title'), '1', 'outside any trusted region, strict mode stopped the member');
});

test("on the kernel too, data is never a directive's attribute, the untrusted mark included", async () => {
  const p = await page(`<div data-vd-state="{ v: 'secret', secret: 'another key', on: true }">
    <b id="t" data-vd-bind-data-vd-text="v" data-vd-bind-title="v"></b>
    <b id="m" data-vd-bind-data-vd-untrusted="on" data-vd-bind-title="v"></b>
  </div>`);
  p.kernel.wireDirectives([p.engine.reactivity, p.interactions]);
  await settle();
  assert.deepEqual([p.$('#t').title, p.$('#m').title], ['secret', 'secret'], 'CONTROL: their neighbors are bound');
  assert.equal(p.$('#t').hasAttribute('data-vd-text'), false, 'the attribute is not written');
  assert.equal(p.$('#t').textContent, '', 'and what it names did not run');
  assert.equal(p.$('#m').hasAttribute('data-vd-untrusted'), false, 'the mark is not data');
});
