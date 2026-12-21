/**
 * **THE LEAN HOST ON A SERVER** (`@verajs/motion/host-ssr`): `renderHostMotion(document, { wire })` serves the play
 * elements with the host's own compile, names and driver rules, written into a text sheet per tree; the client then
 * ADOPTS that sheet by name and writes nothing twice. `scrollElements(wire)` is classic `renderMotion`'s `only`, so the
 * scroll elements are classic's and nothing is served twice or by neither pass.
 *
 * jsdom is the net, not the oracle: what is asserted is the host's decisions (names, marks, the rules' text, the
 * adoption), and the server output is re-parsed by jsdom as a page, the way a browser receives it. The wire holds the
 * CLIENT bundles' connectors (`motion/host`, `motion/intersection`), as a page's would: the server bundle inlines its
 * own copy of the host, and the page's settings must still reach it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';
import { toKinetics } from './motion-kinetics-route.mjs';

let count = 0;
/** Fresh bundles for one page (a query per URL): the host's settings and the driver's observer are module state. */
const bundles = async (dom) => {
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
  };
  const key = `?host-ssr-${++count}`;
  return {
    kernel: await load('directives/core', key),
    ...(await load('motion/host', key)),
    ...(await load('motion/intersection', key)),
    ...(await load('motion/presets', key)),
    ...(await load('motion/host-ssr', key)),
    ...(await load('motion/ssr', key)),
  };
};

const FADE = `{ keyframes: { opacity: '0% 0, 100% 1', 'translate-y': '0% 40px, 100% 0px' } }`;
const SCROLL = `{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll' }`;
const BODY = `<div id="a" data-vd-motion="${FADE}"></div><div id="b" data-vd-motion="${FADE}"></div>`
  + `<div id="s" data-vd-motion="${SCROLL}"></div><p id="plain">CONTROL</p>`;

const server = async (body = BODY, options = { play: 0.6 }) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  const b = await bundles(dom);
  const wire = [b.motion(options), b.intersection];
  const report = b.renderHostMotion(dom.window.document, { wire });
  return { dom, doc: dom.window.document, b, wire, report };
};

test('the play elements are named, marked and given rules in one host sheet; the scroll element is left to classic', async () => {
  const { doc, report } = await server();
  const a = doc.getElementById('a');
  const name = a.getAttribute('data-vm-motion');
  assert.match(name ?? '', /^vm[0-9a-z]{14}$/, 'a content-hashed name');
  assert.equal(doc.getElementById('b').getAttribute('data-vm-motion'), name, 'one motion text, one name');
  assert.equal(doc.getElementById('s').hasAttribute('data-vm-motion'), false, 'the scroll element is not this pass’s');
  assert.equal(a.hasAttribute('data-vm-armed'), false, 'marked, not armed: the client arms it');
  const sheets = doc.querySelectorAll('style[data-vm-sheet]');
  assert.equal(sheets.length, 1, 'one sheet for the tree');
  assert.equal(sheets[0].getAttribute('data-vm-sheet'), 'host', 'the host’s marker, never classic’s');
  assert.equal(sheets[0].parentNode, doc.head, 'in the head');
  const text = sheets[0].textContent;
  assert.match(text, new RegExp(`\\[data-vm-motion="${name}"\\] \\{`), `the resting rule: ${text}`);
  assert.match(text, /transition-duration: 0\.6s/, 'the page default play reached the server through the host’s seam');
  assert.match(text, /@media \(scripting: none\)/, 'the no-script rule, so a page with no script shows the played state');
  assert.deepEqual(report, { rendered: 2, skipped: 0, problems: [] });
});

test('the CLIENT names each element as the server did, and adopts the server sheet without writing a rule twice', async () => {
  const served = await server();
  const html = served.dom.serialize();
  const name = served.doc.getElementById('a').getAttribute('data-vm-motion');

  /** CONTROL: a client on the same markup the server never saw makes the same name on its own. */
  const fresh = new JSDOM(`<!doctype html><head></head><body>${BODY}</body>`, { url: 'http://localhost/' });
  const f = await bundles(fresh);
  f.kernel.wireDirectives([f.motion({ play: 0.6 }), f.intersection]);
  assert.equal(fresh.window.document.getElementById('a').getAttribute('data-vm-motion'), name, 'CONTROL: the client’s own name is the server’s');

  const page = new JSDOM(html, { url: 'http://localhost/' });
  const c = await bundles(page);
  const doc = page.window.document;
  const before = [...doc.querySelector('style[data-vm-sheet]').sheet.cssRules].map((r) => r.cssText);
  assert.ok(before.length > 2, `CONTROL: the server sheet parses as CSS (${before.length} rules)`);
  c.kernel.wireDirectives([c.motion({ play: 0.6 }), c.intersection]);
  assert.equal(doc.getElementById('a').getAttribute('data-vm-motion'), name, 'the same name on the client');
  assert.equal(doc.querySelectorAll('style[data-vm-sheet]').length, 1, 'no second sheet');
  const after = [...doc.querySelector('style[data-vm-sheet]').sheet.cssRules].map((r) => r.cssText);
  assert.deepEqual(after, before, 'adopted: not one rule written again');
});

test('a play element in an open shadow root gets its own sheet in that root', async () => {
  const dom = new JSDOM('<!doctype html><head></head><body><div id="h"></div></body>', { url: 'http://localhost/' });
  const b = await bundles(dom);
  const root = dom.window.document.getElementById('h').attachShadow({ mode: 'open' });
  root.innerHTML = `<div id="in" data-vd-motion="${FADE}"></div>`;
  const report = b.renderHostMotion(dom.window.document, { wire: [b.motion({ play: 0.6 }), b.intersection] });
  assert.equal(report.rendered, 1);
  const style = root.querySelector('style[data-vm-sheet="host"]');
  assert.ok(style, 'the shadow root holds its own sheet');
  assert.match(style.textContent, new RegExp(root.getElementById('in').getAttribute('data-vm-motion')));
  assert.equal(dom.window.document.head.querySelector('style[data-vm-sheet]'), null, 'and the head holds none');
});

test('scrollElements is kinetics\' renderMotion\'s only: the elements the host hands kinetics, by the host\'s rule', async () => {
  const { doc, b, wire } = await server();
  assert.equal(b.scrollElements(wire)(doc.getElementById('s')), false, 'kinetics not wired: no element is its');
  const k = await scrollBundles(new JSDOM('<!doctype html>', { url: 'http://localhost/' }));
  const { scroll } = await load('motion/scroll', `?host-ssr-${++count}`);
  const only = b.scrollElements([...wire, scroll, k.kinetics]);
  assert.equal(only(doc.getElementById('s')), false, 'a plain scrub is the CSS scroll driver\'s, so renderHostMotion\'s');
  const pinned = doc.createElement('div');
  pinned.setAttribute('data-vd-motion', `{ play: 'scroll', pin: '120', keyframes: { opacity: '0, 1' } }`);
  assert.equal(only(pinned), true, 'a scrub with a key the CSS driver cannot play is kinetics\'');
  assert.equal(only(doc.getElementById('a')), false, 'CONTROL: a play element');
  const refused = doc.createElement('div');
  refused.setAttribute('data-vd-motion', '{ keyframes: ');
  assert.equal(only(refused), false, 'a value the host refuses belongs to neither pass');
  assert.equal(b.scrollElements([...wire, k.kinetics])(pinned), false, 'kinetics with no scroll driver: nothing reaches it');
});

test('classic renderMotion with only serves what it is given and leaves every other element unmarked', async () => {
  const value = `{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 40px, 100% 0px' } }`;
  const body = `<div id="mine" data-vd-motion="${value}"></div><div id="theirs" data-vd-motion="${value}"></div>`;
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  const b = await bundles(dom);
  const doc = dom.window.document;
  const all = b.renderMotion(doc);
  assert.equal(all.rendered, 2, 'CONTROL: without only, both are served');
  for (const id of ['mine', 'theirs']) doc.getElementById(id).removeAttribute('data-vm-motion');
  const some = b.renderMotion(doc, { only: (el) => el.id === 'mine' });
  assert.equal(some.rendered, 1);
  assert.equal(doc.getElementById('mine').hasAttribute('data-vm-motion'), true, 'served');
  assert.equal(doc.getElementById('theirs').hasAttribute('data-vm-motion'), false, 'left to the other pass');
});

test('a stagger-only parent is a setting: with no driver wired it is skipped without a report, its child still reported', async () => {
  const dom = new JSDOM(`<!doctype html><head></head><body><div id="p" data-vd-motion="{ stagger: '20%' }"><div id="k" data-vd-motion="${FADE}"></div></div></body>`, { url: 'http://localhost/' });
  const b = await bundles(dom);
  const report = b.renderHostMotion(dom.window.document, { wire: [b.motion({ play: 0.6 })] });
  assert.equal(report.skipped, 2, 'CONTROL: both values were read, and neither served');
  assert.deepEqual(report.problems.map((p) => p.code), ['motion-no-driver'], 'one report, the keyframed child\'s: the parent waits for nothing');
});

test('refusals come back as problems: no host wired, no driver wired, a refused value', async () => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${BODY}</body>`, { url: 'http://localhost/' });
  const b = await bundles(dom);
  const doc = dom.window.document;
  const none = b.renderHostMotion(doc, { wire: [b.intersection] });
  assert.deepEqual(none.problems.map((p) => p.code), ['motion-ssr-no-host']);
  assert.equal(doc.getElementById('a').hasAttribute('data-vm-motion'), false, 'nothing served');
  const nodriver = b.renderHostMotion(doc, { wire: [b.motion({ play: 0.6 })] });
  assert.equal(nodriver.skipped, 2, 'both play elements wait for a driver');
  assert.deepEqual([...new Set(nodriver.problems.map((p) => p.code))], ['motion-no-driver']);
  /** No play in the value and no page default: the host's compile refuses it, as on the client. */
  const bad = await server(`<div id="x" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }"></div>`, {});
  assert.equal(bad.report.rendered, 0);
  /** The host's compile names a value's refusal in development only (its prose and checks fold out of production, as on
   *  the client); the pass's own refusals (no host, no driver) are named in both builds. */
  assert.deepEqual(bad.report.problems.map((p) => p.code), isProduction ? [] : ['motion-no-play'], 'a refused value is named by its code in development');
});

test('a value with < in it cannot end the style element', async () => {
  const { doc, report } = await server(`<div id="a" data-vd-motion="{ keyframes: { '--x': '0% a, 100% </style><b id=out>x</b>' }, play: 0.4 }"></div>`);
  assert.equal(report.rendered, 1, `CONTROL: the value was served, so the sheet holds it (${JSON.stringify(report.problems)})`);
  assert.match(doc.querySelector('style[data-vm-sheet]').textContent, /\\3c \/style/, 'the < is written as its CSS escape');
  const page = new JSDOM(doc.documentElement.outerHTML);
  assert.equal(page.window.document.getElementById('out'), null, 'no element out of the sheet');
});

/**
 * **The page's own wire on the server** (2026-12-07): the lean connectors contribute seams when wired, so a server pass
 * handed the page's array must answer them, and what each bundle holds in its own module state (a pack's rows, the
 * scroll driver's breakpoints, a preset table) must reach the server's parse through the kernel's seams.
 */
const scrollBundles = async (dom) => ({ ...(await bundles(dom)), ...(await load('motion/kinetics', `?host-ssr-${++count}`)), ...(await load('motion/paint', `?host-ssr-${count}`)) });

const serveBoth = async (body, wireOf) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  const b = await scrollBundles(dom);
  const wire = wireOf(b);
  const host = b.renderHostMotion(dom.window.document, { wire });
  const classic = b.renderMotion(dom.window.document, { wire, only: b.scrollElements(wire) });
  const text = [...dom.window.document.querySelectorAll('style')].map((s) => s.textContent).join('\n');
  return { doc: dom.window.document, host, classic, text };
};

test('renderMotion takes the page\'s lean wire: the README\'s server example runs, both passes serving their own', async () => {
  const { doc, host, classic } = await serveBoth(BODY, (b) => [b.motion({ play: 0.6 }), b.intersection, b.kinetics, toKinetics]);
  assert.equal(host.rendered, 2, 'the host served the play elements');
  assert.equal(classic.rendered, 1, 'classic served the scroll element');
  assert.match(doc.getElementById('s').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'with classic\'s name');
});

test('scroll({ breakpoints }) reaches the server\'s parse: a named band is the page\'s width', async () => {
  const banded = `<div id="s" data-vd-motion="{ keyframes: { translate-y: '0% 0px, 100% 40px; [phone]: 100% 10px' }, play: 'scroll' }"></div>`;
  const own = await serveBoth(banded, (b) => [b.motion({}), b.intersection, b.kinetics({ breakpoints: { phone: [0, 500] } }), toKinetics]);
  assert.match(own.text, /@media \(width < 501px\)/, `the page's phone band: ${own.text.slice(0, 400)}`);
  const bare = await serveBoth(banded, (b) => [b.motion({}), b.intersection, b.kinetics, toKinetics]);
  assert.doesNotMatch(bare.text, /500px/, 'CONTROL: with the default breakpoints there is no 500px band');
});

test('a scroll pack wired on the page reaches the server\'s parse (paint\'s color)', async () => {
  const painted = `<div id="s" data-vd-motion="{ keyframes: { color: '0% red, 100% blue' }, play: 'scroll' }"></div>`;
  const withPaint = await serveBoth(painted, (b) => [b.motion({}), b.intersection, b.kinetics, toKinetics, b.paint]);
  assert.equal(withPaint.classic.rendered, 1, `served: ${JSON.stringify(withPaint.classic.problems)}`);
  assert.match(withPaint.text, /color/, 'the paint row reached the sheet');
  const without = await serveBoth(painted, (b) => [b.motion({}), b.intersection, b.kinetics, toKinetics]);
  assert.ok(without.classic.problems.length > 0 || without.classic.rendered === 0, 'CONTROL: without paint, color is no key of the scroll runtime\'s');
});

test('a preset on a scroll element is served by renderMotion from the page\'s preset table', async () => {
  const preset = `<div id="s" data-vd-motion="{ preset: 'fade-up', play: 'scroll' }"></div>`;
  const withPresets = await serveBoth(preset, (b) => [b.motion({}), b.intersection, b.kinetics, toKinetics, b.presets]);
  assert.equal(withPresets.classic.rendered, 1, `served: ${JSON.stringify(withPresets.classic.problems)}`);
  assert.match(withPresets.text, /translate/, 'the preset\'s keyframes are in the served sheet');
  const without = await serveBoth(preset, (b) => [b.motion({}), b.intersection, b.kinetics, toKinetics]);
  assert.ok(without.classic.problems.some((p) => p.code === 'motion-presets-unwired'), `CONTROL: no presets wired: ${JSON.stringify(without.classic.problems)}`);
});

/**
 * **The server writes nothing that depends on a trigger line** (2026-12-07): the line is the client driver's (it picks the
 * observer), and neither a rule nor a name carries it. A preset named bare, the same as `{ preset }`, and that with a
 * written `scroll: '60%'` serve one name and one sheet. CONTROL: a different keyframe value serves a different name.
 */
test('a preset\'s trigger line changes nothing the server writes (bare, keyed, and with a line of its own)', async () => {
  const wire = (b) => [b.motion({ play: 0.6 }), b.intersection, b.presets];
  const serve = async (value) => {
    const dom = new JSDOM(`<!doctype html><head></head><body><div id="x" data-vd-motion="${value}"></div></body>`, { url: 'http://localhost/' });
    const b = await bundles(dom);
    b.renderHostMotion(dom.window.document, { wire: wire(b) });
    const d = dom.window.document;
    return { name: d.getElementById('x').getAttribute('data-vm-motion'), sheet: [...d.querySelectorAll('style')].map((n) => n.textContent).join('\n') };
  };
  const bare = await serve('fade-up');
  const keyed = await serve(`{ preset: 'fade-up' }`);
  const lined = await serve(`{ preset: 'fade-up', scroll: '60%' }`);
  assert.match(bare.name ?? '', /^vm[0-9a-z]{14}$/, 'CONTROL: the server named the preset element');
  assert.equal(keyed.name, bare.name, 'keyed and bare: one name');
  assert.equal(lined.name, bare.name, 'a line of its own: the same name');
  assert.equal(keyed.sheet, bare.sheet, 'keyed and bare: one sheet, byte for byte');
  assert.equal(lined.sheet, bare.sheet, 'a line of its own: the same sheet, byte for byte');
  const other = await serve(`{ preset: 'fade-up', keyframes: { opacity: '0% 0.5, 100% 1' } }`);
  assert.notEqual(other.name, bare.name, 'CONTROL: a different keyframe value serves a different name');
});

/** **The server twin of the scroll test's scrub row**: classic serves `{ preset, play: 'scroll' }` as a scrub, not a play-once. */
test('the server serves a preset with play: \'scroll\' as a scrub, over classic\'s own range (CONTROL: the played preset is a transition)', async () => {
  const body = `<div id="s" data-vd-motion="{ preset: 'fade-up', play: 'scroll' }"></div><div id="p" data-vd-motion="{ preset: 'fade-up' }"></div>`;
  const { doc, classic, host, text } = await serveBoth(body, (b) => [b.motion({}), b.intersection, b.kinetics, toKinetics, b.presets]);
  assert.equal(classic.rendered, 1, `CONTROL: classic served the scroll element: ${JSON.stringify(classic.problems)}`);
  assert.equal(host.rendered, 1, 'CONTROL: the host served the played one');
  const name = doc.getElementById('s').getAttribute('data-vm-motion') ?? '';
  const own = text.split('\n').filter((rule) => rule.includes(`"${name}"`)).join('\n');
  assert.match(own, /animation-range: cover 0% cover 100%/, `a scrub over classic's own range: ${own.slice(0, 300)}`);
  assert.doesNotMatch(own, /transition-duration/, 'no play-once transition rules');
  const played = doc.getElementById('p').getAttribute('data-vm-motion') ?? '';
  assert.match(text.split('\n').filter((rule) => rule.includes(`"${played}"`)).join('\n'), /transition/, 'CONTROL: the played preset is a transition');
});

/**
 * **Serving many pages does not grow the preset chain** (2026-12-07): `renderMotion` runs the page's wire on every render,
 * and each run hands the preset table over again. Counted through the internal entry (one bundle: its `renderMotion` and
 * its insert chain): `runInserts('preset', name)` calls every resolver, and each lean resolver reads `name` as a property
 * key once, so a `name` that counts its `toString` counts the resolvers.
 */
test('rendering three pages leaves one preset resolver for the table, not three', async () => {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url: 'http://localhost/' });
  const b = await scrollBundles(dom);
  const internal = await load('motion/internal', `?host-ssr-${++count}`);
  const wire = [b.motion({}), b.intersection, b.kinetics, toKinetics, b.presets];
  const resolvers = () => {
    let calls = 0;
    internal.runInserts('preset', { toString: () => (calls++, 'no-such-preset') });
    return calls;
  };
  for (let i = 0; i < 3; i++) {
    const page = new JSDOM(`<!doctype html><head></head><body><div data-vd-motion="{ preset: 'fade-up', play: 'scroll' }"></div></body>`).window.document;
    assert.equal(internal.renderMotion(page, { wire }).rendered, 1, `CONTROL: page ${i + 1} served the preset`);
  }
  assert.equal(resolvers(), 1, 'one resolver for the one table');
  /** CONTROL: an untagged lookup registered three times is three resolvers, so the count can see growth. */
  for (let i = 0; i < 3; i++) internal.registerVocabulary({ on: 'preset', fn: (name) => (String(name), null) });
  assert.equal(resolvers(), 4, 'CONTROL: three more resolvers counted');
});
