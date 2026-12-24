/**
 * **THE LEAN HOST ON A SERVER** (`@verajs/motion/host-ssr`): `renderHostMotion(document, { wire })` serves the play
 * elements with the host's own compile, names and driver rules, written into a text sheet per tree; the client then
 * ADOPTS that sheet by name and writes nothing twice. The elements the client hands kinetics are kinetics': the
 * whole-page `renderHostMotion` (`@verajs/motion/ssr`) serves them in the same call with kinetics' generator, and the
 * lean one skips them and names the import, so nothing is served twice or by neither pass.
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
    'MutationObserver', 'Event', 'CustomEvent', 'getComputedStyle']) globalThis[k] = dom.window[k];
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
    /** `renderHostMotion` is the lean server's; `full` is `@verajs/motion/ssr`'s, which serves kinetics' elements too. */
    ...(await load('motion/host-ssr', key)),
    ...(({ renderHostMotion: full, renderMotion }) => ({ full, renderMotion }))(await load('motion/ssr', key)),
  };
};

/** With kinetics, its packs and the CSS scroll driver beside the lean bundles. */
const scrollBundles = async (dom) => ({ ...(await bundles(dom)), ...(await load('motion/kinetics', `?host-ssr-${++count}`)), ...(await load('motion/paint', `?host-ssr-${count}`)), ...(await load('motion/scroll', `?host-ssr-${count}`)) });

const FADE = `{ keyframes: { opacity: '0% 0, 100% 1', 'translate-y': '0% 40px, 100% 0px' } }`;
const SCROLL = `{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll' }`;
const BODY = `<div id="a" data-vd-motion="${FADE}"></div><div id="b" data-vd-motion="${FADE}"></div>`
  + `<div id="s" data-vd-motion="${SCROLL}"></div><p id="plain">CONTROL</p>`;

const server = async (body = BODY, options = { play: 0.6 }) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  const b = await bundles(dom);
  const wire = [b.motionHost(options), b.intersection];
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
  f.kernel.wireDirectives([f.motionHost({ play: 0.6 }), f.intersection]);
  assert.equal(fresh.window.document.getElementById('a').getAttribute('data-vm-motion'), name, 'CONTROL: the client’s own name is the server’s');

  const page = new JSDOM(html, { url: 'http://localhost/' });
  const c = await bundles(page);
  const doc = page.window.document;
  const before = [...doc.querySelector('style[data-vm-sheet]').sheet.cssRules].map((r) => r.cssText);
  assert.ok(before.length > 2, `CONTROL: the server sheet parses as CSS (${before.length} rules)`);
  c.kernel.wireDirectives([c.motionHost({ play: 0.6 }), c.intersection]);
  assert.equal(doc.getElementById('a').getAttribute('data-vm-motion'), name, 'the same name on the client');
  assert.equal(doc.querySelectorAll('style[data-vm-sheet]').length, 1, 'no second sheet');
  const after = [...doc.querySelector('style[data-vm-sheet]').sheet.cssRules].map((r) => r.cssText);
  assert.deepEqual(after, before, 'adopted: not one rule written again');
});

/** The served motion's rules are taken over by name, so one the server could not write whole has to be the client's from its first rule. */
for (const beside of [false, true]) test(`a motion the server leaves is written and played by the client, ${beside ? 'beside one it adopts' : 'in the empty sheet the server left'}`, async () => {
  const left = `{ keyframes: { width: '1px, 2px' }, ease: 'linear; color: red' }`;
  const served = await server(`<div id="left" data-vd-motion="${left}"></div>${beside ? `<div id="a" data-vd-motion="${FADE}"></div>` : ''}`);
  assert.deepEqual([served.report.rendered, served.report.skipped], [beside ? 1 : 0, 1]);
  assert.equal(served.doc.getElementById('left').hasAttribute('data-vm-motion'), false, 'CONTROL: the server did not mark it');

  const page = new JSDOM(served.dom.serialize(), { url: 'http://localhost/' });
  const c = await bundles(page);
  const watched = [];
  globalThis.IntersectionObserver = class {
    constructor(changed) { this.changed = changed; }
    observe(target) { watched.push([target, (entry) => this.changed([{ target, ...entry }], this)]); }
    unobserve() {}
  };
  const doc = page.window.document;
  const style = doc.querySelector('style[data-vm-sheet]');
  /** Every rule, those in a block too. */
  const rules = () => {
    const flat = (list) => [...list].flatMap((rule) => (rule.cssRules ? flat(rule.cssRules) : [rule.cssText]));
    return flat(style.sheet.cssRules);
  };
  const before = rules();
  assert.equal(before.length > 0, beside, `CONTROL: the served sheet holds the other motion or nothing: ${before}`);
  c.kernel.wireDirectives([c.motionHost({ play: 0.6 }), c.intersection]);

  assert.deepEqual([...doc.querySelectorAll('style[data-vm-sheet]')], [style], 'no second sheet');
  const element = doc.getElementById('left');
  const name = element.getAttribute('data-vm-motion');
  assert.match(name ?? '', /^vm[0-9a-z]{14}$/, 'the client marks it');
  const own = rules().filter((rule) => rule.includes(`"${name}"`));
  assert.ok(own.some((rule) => rule.startsWith(`[data-vm-motion="${name}"] {`) && rule.includes('width: 1px')), `its rest rule: ${own}`);
  assert.ok(own.some((rule) => rule.startsWith(`[data-vm-motion="${name}"][data-vm-on] {`) && rule.includes('width: 2px')), `its played rule: ${own}`);
  assert.deepEqual(rules().filter((rule) => !rule.includes(`"${name}"`)), before, 'and nothing else is written');
  if (beside) assert.equal(doc.getElementById('a').getAttribute('data-vm-motion'), served.doc.getElementById('a').getAttribute('data-vm-motion'), 'the other keeps its name');

  assert.equal(element.hasAttribute('data-vm-on'), false, 'CONTROL: at rest until it is seen');
  const seen = watched.filter(([target]) => target === element);
  assert.equal(seen.length, 1, 'it is watched, once');
  seen[0][1]({ isIntersecting: true });
  assert.equal(element.hasAttribute('data-vm-on'), true, 'and played when it is');
});

/** A container that moved with its pieces would fade the text twice and carry it twice as far. */
for (const from of ['the server', 'no server']) test(`a split container from ${from} does not move itself: its words do, or with no split the text is shown`, async () => {
  const split = `<p id="p" data-vd-split="words" data-vd-motion="${FADE}">one two</p><div id="a" data-vd-motion="${FADE}"></div>`;
  const page = async (wired) => {
    const served = await server(split);
    assert.match(served.doc.getElementById('p').getAttribute('data-vm-motion') ?? '', /^vm/, 'CONTROL: the server serves the container');
    const dom = new JSDOM(from === 'the server' ? served.dom.serialize() : `<!doctype html><body>${split}</body>`, { url: 'http://localhost/' });
    const c = await bundles(dom);
    const extra = wired ? [(await load('motion/split', `?host-ssr-${count}`)).split] : [];
    const said = [];
    const { error, warn } = console;
    console.error = console.warn = (...args) => said.push(args.map(String).join(' '));
    try {
      c.kernel.wireDirectives([c.motionHost({ play: 0.6 }), c.intersection, ...extra]);
      await new Promise((done) => setTimeout(done, 20));
    } finally {
      Object.assign(console, { error, warn });
    }
    if (wired || isProduction) assert.deepEqual(said, [], 'nothing is said');
    else assert.ok(said.length === 1 && /"data-vd-split" belongs to the split pack/.test(said[0]), `the missing pack is named once: ${said}`);
    const doc = dom.window.document;
    assert.match(doc.getElementById('a').getAttribute('data-vm-motion') ?? '', /^vm/, 'CONTROL: an element with no split is played');
    return doc.getElementById('p');
  };
  const p = await page(true);
  const words = [...p.querySelectorAll('[data-vd-motion]')];
  assert.deepEqual(words.map((word) => word.textContent), ['one', 'two']);
  assert.ok(words.every((word) => word.hasAttribute('data-vm-motion')), 'each word is played');
  assert.equal(p.hasAttribute('data-vm-motion'), false, 'the container is not');
  assert.equal(p.hasAttribute('data-vm-armed'), false, 'and no driver has it');
  const alone = await page(false);
  assert.equal(alone.textContent, 'one two');
  assert.equal(alone.hasAttribute('data-vm-motion'), false, 'with no split wired, nothing holds the text at its start');
});

test('a play element in an open shadow root gets its own sheet in that root', async () => {
  const dom = new JSDOM('<!doctype html><head></head><body><div id="h"></div></body>', { url: 'http://localhost/' });
  const b = await bundles(dom);
  const root = dom.window.document.getElementById('h').attachShadow({ mode: 'open' });
  root.innerHTML = `<div id="in" data-vd-motion="${FADE}"></div>`;
  const report = b.renderHostMotion(dom.window.document, { wire: [b.motionHost({ play: 0.6 }), b.intersection] });
  assert.equal(report.rendered, 1);
  const style = root.querySelector('style[data-vm-sheet="host"]');
  assert.ok(style, 'the shadow root holds its own sheet');
  assert.match(style.textContent, new RegExp(root.getElementById('in').getAttribute('data-vm-motion')));
  assert.equal(dom.window.document.head.querySelector('style[data-vm-sheet]'), null, 'and the head holds none');
});

/**
 * **One call, the client's rule** (`host.ts` begin): with kinetics wired, an element whose driver cannot play a key, or
 * whose value holds a keyframe only kinetics writes, is kinetics'; every other is the host's. The whole-page call serves
 * both kinds; the lean call skips kinetics' and names the import once, writing nothing for them.
 */
const ROUTED = `<div id="s" data-vd-motion="${SCROLL}"></div>`
  + `<div id="pin" data-vd-motion="{ play: 'scroll', pin: '120', keyframes: { opacity: '0, 1' } }"></div>`
  + `<div id="pin2" data-vd-motion="{ play: 'scroll', pin: '80', keyframes: { opacity: '0, 1' } }"></div>`
  + `<div id="a" data-vd-motion="${FADE}"></div><div id="bad" data-vd-motion="{ keyframes: "></div>`;
const routedPage = async (call, extra = (b) => [b.scroll, b.kinetics]) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${ROUTED}</body>`, { url: 'http://localhost/' });
  const b = await scrollBundles(dom);
  const report = b[call](dom.window.document, { wire: [b.motionHost({ play: 0.6 }), b.intersection, ...extra(b)] });
  const doc = dom.window.document;
  const mark = (id) => doc.getElementById(id).getAttribute('data-vm-motion');
  return { dom, doc, report, mark };
};

test('the whole-page renderHostMotion serves the host\'s elements and kinetics\' in one call, by the client\'s rule', async () => {
  const { doc, report, mark } = await routedPage('full');
  assert.match(mark('s') ?? '', /^vm[0-9a-z]{14}$/, 'a plain scrub is the CSS scroll driver\'s: the host\'s name');
  assert.match(mark('a') ?? '', /^vm[0-9a-z]{14}$/, 'CONTROL: a play element is the host\'s');
  assert.match(mark('pin') ?? '', /^[0-9a-z]{14}$/, 'a scrub with a key the CSS driver cannot play is kinetics\': its generator\'s name');
  assert.match(mark('pin2') ?? '', /^[0-9a-z]{14}$/, 'a second one, served by the same pass');
  assert.equal(mark('bad'), null, 'a value the host refuses belongs to neither pass');
  assert.equal(report.rendered, 4, `four served in one report: ${JSON.stringify(report.problems)}`);
  const motionSheet = doc.querySelector('style[data-vm-sheet="motion"]');
  assert.ok(motionSheet, 'kinetics\' sheet is written');
  assert.equal(motionSheet.getAttribute('data-vm-pass'), 'host', 'tagged as this call\'s');
  assert.match(motionSheet.textContent, new RegExp(`"${mark('pin')}"`), 'holding the pinned scrub\'s rules');
  assert.equal(doc.querySelectorAll('style[data-vm-sheet="host"]').length, 1, 'and the host\'s own sheet beside it');
  const noScroll = await routedPage('full', (b) => [b.kinetics]);
  assert.equal(noScroll.mark('pin'), null, 'kinetics with no scroll driver: a scrub waits for its driver, and nothing reaches kinetics');
});

test('the lean renderHostMotion skips kinetics\' elements, writes nothing for them, and names the import once', async () => {
  const { doc, report, mark } = await routedPage('renderHostMotion');
  assert.equal(mark('pin'), null, 'kinetics\' element is left unmarked');
  assert.equal(mark('pin2'), null, 'both of them');
  assert.equal(doc.querySelector('style[data-vm-sheet="motion"]'), null, 'and no kinetics sheet is written');
  assert.match(mark('s') ?? '', /^vm[0-9a-z]{14}$/, 'CONTROL: the host\'s scrub is served');
  assert.deepEqual(report.problems.filter((p) => p.code === 'motion-ssr-kinetics-unwired'),
    [{ code: 'motion-ssr-kinetics-unwired', args: ['@verajs/motion/ssr'] }], 'one problem for both, in both builds: it names the import');
  assert.equal(report.skipped, 3, 'counted as skipped: the two of kinetics and the refused value');
  const lean = await routedPage('renderHostMotion', (b) => [b.scroll]);
  assert.equal(lean.report.problems.some((p) => p.code === 'motion-ssr-kinetics-unwired'), false, 'CONTROL: a page that wires no kinetics hears nothing');
});

/**
 * **Twin: a lean page through either entry is the same page.** With no kinetics wired, `@verajs/motion/ssr`'s call is
 * the lean one plus nothing, byte for byte.
 */
test('a lean page served through host-ssr and through ssr is byte-identical', async () => {
  const serve = async (call) => {
    const dom = new JSDOM(`<!doctype html><head></head><body>${BODY}</body>`, { url: 'http://localhost/' });
    const b = await scrollBundles(dom);
    const report = b[call](dom.window.document, { wire: [b.motionHost({ play: 0.6 }), b.intersection, b.scroll] });
    return { html: dom.serialize(), report };
  };
  const lean = await serve('renderHostMotion');
  const full = await serve('full');
  assert.equal(lean.report.rendered, 3, `CONTROL: the lean call served the page: ${JSON.stringify(lean.report.problems)}`);
  assert.equal(full.html, lean.html, 'one page, byte for byte');
  assert.deepEqual(full.report, lean.report, 'one report');
});

/**
 * **Two server calls on one document never serve an element twice** (`motion-ssr-served-twice`): each call tags the
 * sheets it writes (`data-vm-sheet="host"`, and kinetics' `data-vm-pass="host"` from the whole-page call; a standalone
 * `renderMotion`'s is untagged) and leaves an element another call marked. A call re-run on its own output converges.
 */
test('renderHostMotion then renderMotion, and the reverse: each element is served once and the second call says so', async () => {
  const twice = async (first, second) => {
    const { dom, doc, report } = await routedPage(first);
    const wire = (b) => [b.motionHost({ play: 0.6 }), b.intersection, b.scroll, b.kinetics];
    const b = await scrollBundles(dom);
    const before = dom.serialize();
    const marks = [...doc.querySelectorAll('[data-vm-motion]')].map((el) => el.getAttribute('data-vm-motion'));
    const again = b[second](doc, { wire: wire(b), diagnostics: false });
    return { report, again, before, after: dom.serialize(), marks, doc };
  };
  const hostFirst = await twice('full', 'renderMotion');
  assert.equal(hostFirst.report.rendered, 4, 'CONTROL: the first call served the page');
  assert.equal(hostFirst.after, hostFirst.before, 'renderMotion after renderHostMotion writes nothing');
  assert.equal(hostFirst.again.rendered, 0);
  const twiceOf = (r) => r.problems.filter((p) => p.code === 'motion-ssr-served-twice');
  assert.deepEqual(twiceOf(hostFirst.again), [{ code: 'motion-ssr-served-twice', args: ['renderHostMotion'] }], 'named once, naming the call that served it');

  const { dom, doc } = await routedPage('renderMotion', () => []);
  const b = await scrollBundles(dom);
  const classicMarks = [...doc.querySelectorAll('[data-vm-motion]')].map((el) => el.getAttribute('data-vm-motion'));
  assert.ok(classicMarks.length >= 3, `CONTROL: renderMotion served the page (${classicMarks.length})`);
  const before = dom.serialize();
  const again = b.full(doc, { wire: [b.motionHost({ play: 0.6 }), b.intersection, b.scroll, b.kinetics] });
  assert.equal(dom.serialize(), before, 'renderHostMotion after renderMotion writes nothing');
  assert.equal(again.rendered, 0);
  assert.deepEqual(twiceOf(again), [{ code: 'motion-ssr-served-twice', args: ['renderMotion'] }], 'named once, naming the call that served it');
});

/**
 * **The served mark lives on the root, not in the sheets**: a call that marks an element tags its root
 * (`data-vm-served` on `<html>`), and only a tagged root's elements have their marks read. A page whose server sheets were
 * stripped still names the earlier call and serves nothing twice; a page with nothing served gets no tag.
 */
test('a page whose server sheets were removed is still served once, and an unserved page carries no root tag', async () => {
  const { dom, doc, report } = await routedPage('full');
  assert.ok(report.rendered >= 2, `CONTROL: the first call served the page (${report.rendered})`);
  assert.equal(doc.documentElement.getAttribute('data-vm-served'), '', 'the served root is tagged');
  for (const sheet of doc.querySelectorAll('style[data-vm-sheet]')) sheet.remove();
  const b = await scrollBundles(dom);
  const before = dom.serialize();
  const again = b.renderMotion(doc, { wire: [b.motionHost({ play: 0.6 }), b.intersection, b.scroll, b.kinetics], diagnostics: false });
  assert.equal(again.rendered, 0, 'no element served twice');
  assert.equal(dom.serialize(), before, 'the second call writes nothing');
  assert.deepEqual(again.problems.filter((p) => p.code === 'motion-ssr-served-twice'), [{ code: 'motion-ssr-served-twice', args: ['renderHostMotion'] }], 'named once, naming the call that served it');

  const bare = new JSDOM('<!doctype html><html><head></head><body><p>x</p></body></html>', { url: 'http://localhost/' });
  const bb = await scrollBundles(bare);
  const none = bb.full(bare.window.document, { wire: [bb.motionHost({ play: 0.6 }), bb.intersection, bb.scroll, bb.kinetics] });
  assert.equal(none.rendered, 0);
  assert.equal(bare.window.document.documentElement.hasAttribute('data-vm-served'), false, 'nothing served, no tag');
});

/**
 * **The limit of the root tag**: served elements lifted into a new document carry their marks but not `<html>`'s tag.
 * The whole-page call there serves the host's elements again and names nothing (main never named them either); kinetics'
 * pass runs after the host's walk has tagged the new root, so it leaves kinetics' elements as they are and names them
 * once. Reading every element's mark on every page to catch the first half is the cost the tag removed.
 */
test('served elements lifted into a new document: the host\'s are served again unnamed, kinetics\' are left and named', async () => {
  const { doc, report, mark } = await routedPage('full');
  assert.equal(report.rendered, 4, `CONTROL: the first call served the page (${report.rendered})`);
  const lifted = new JSDOM(`<!doctype html><html><head></head><body>${doc.body.innerHTML}</body></html>`, { url: 'http://localhost/' });
  const ldoc = lifted.window.document;
  assert.equal(ldoc.documentElement.hasAttribute('data-vm-served'), false, 'CONTROL: no root tag travels');
  const was = Object.fromEntries(['s', 'a', 'pin', 'pin2'].map((id) => [id, mark(id)]));
  assert.ok(Object.values(was).every(Boolean), 'CONTROL: every lifted element carries its mark');
  const b = await scrollBundles(lifted);
  const again = b.full(ldoc, { wire: [b.motionHost({ play: 0.6 }), b.intersection, b.scroll, b.kinetics] });
  assert.equal(again.rendered, 2, 'the host\'s two elements served again');
  assert.equal(ldoc.querySelectorAll('style[data-vm-sheet]').length > 0, true, 'their rules written on the new page');
  for (const id of ['pin', 'pin2']) assert.equal(ldoc.getElementById(id).getAttribute('data-vm-motion'), was[id], `${id}: kinetics' element left as it was`);
  assert.deepEqual(again.problems.filter((p) => p.code === 'motion-ssr-served-twice'), [{ code: 'motion-ssr-served-twice', args: ['renderMotion'] }], 'kinetics\' pass names them once');
});

test('each call re-run on its own output converges byte for byte (the whole page, the lean page, renderMotion alone)', async () => {
  for (const call of ['full', 'renderHostMotion', 'renderMotion']) {
    const { dom, doc, report } = await routedPage(call);
    const b = await scrollBundles(dom);
    const once = dom.serialize();
    assert.ok(report.rendered >= 2, `CONTROL: ${call} served the page (${report.rendered})`);
    const again = b[call](doc, { wire: [b.motionHost({ play: 0.6 }), b.intersection, b.scroll, b.kinetics], diagnostics: false });
    assert.equal(dom.serialize(), once, `${call}: a second run is the first's page`);
    assert.equal(again.rendered, report.rendered, `${call}: the same elements served again`);
    assert.equal(again.problems.some((p) => p.code === 'motion-ssr-served-twice'), false, `${call}: its own output is not another call's`);
  }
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
  const report = b.renderHostMotion(dom.window.document, { wire: [b.motionHost({ play: 0.6 })] });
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
  const nodriver = b.renderHostMotion(doc, { wire: [b.motionHost({ play: 0.6 })] });
  assert.equal(nodriver.skipped, 2, 'both play elements wait for a driver');
  assert.deepEqual([...new Set(nodriver.problems.map((p) => p.code))], ['motion-no-driver']);
  /** No play in the value and no page default: the host's compile refuses it, as on the client. */
  const bad = await server(`<div id="x" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }"></div>`, {});
  assert.equal(bad.report.rendered, 0);
  /** The host's compile names a value's refusal in development only (its prose and checks fold out of production, as on
   *  the client); the pass's own refusals (no host, no driver) are named in both builds. */
  assert.deepEqual(bad.report.problems.map((p) => p.code), isProduction ? [] : ['motion-no-play'], 'a refused value is named by its code in development');
});

test('on the server too, a nested list with a stagger of its own takes no place in the outer group', async () => {
  const li = `<li data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5 }"></li>`;
  const dom = new JSDOM(`<!doctype html><head></head><body><ul data-vd-motion="{ stagger: 10 }"><li><ol data-vd-motion="{ stagger: 30 }">${li}${li}</ol></li>${li}${li}</ul></body>`, { url: 'http://localhost/' });
  const b = await bundles(dom);
  const { stagger } = await load('motion/stagger', `?host-ssr-${count}`);
  const report = b.renderHostMotion(dom.window.document, { wire: [b.motionHost, b.intersection, stagger] });
  assert.equal(report.rendered, 4, 'CONTROL: every item is served');
  const offsets = (selector) => [...dom.window.document.querySelectorAll(selector)].map((el) => el.style.getPropertyValue('--vm-so'));
  assert.deepEqual([offsets('ol > li'), offsets('ul > li[data-vd-motion]'), offsets('ol')], [['0', '0.3'], ['0', '0.1'], ['']]);
});

test('the server takes the same `play` as the client: a number from 0 to 3600, any other named and not served', async () => {
  for (const [written, isTaken] of [['-1', false], ['3601', false], ['0', true], ['3600', true]]) {
    const { doc, report } = await server(`<div id="x" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: ${written} }"></div>`, {});
    assert.equal(report.rendered, isTaken ? 1 : 0, `play: ${written}`);
    assert.equal(doc.documentElement.outerHTML.includes(`transition-duration: ${written}s`), isTaken, `play: ${written}: ${doc.documentElement.outerHTML}`);
    assert.deepEqual(report.problems, isTaken || isProduction ? [] : [{ code: 'motion-setting-number', args: ['play', ' from 0 to 3600'] }], `play: ${written}`);
  }
});

test('a value with < outside a string is left to the client: nothing of it is in the page', async () => {
  const { doc, report } = await server(`<div id="a" data-vd-motion="{ keyframes: { '--x': '0% a, 100% </style><b id=out>x</b>' }, play: 0.4 }"></div>`);
  assert.deepEqual([report.rendered, report.skipped, doc.getElementById('a').hasAttribute('data-vm-motion')], [0, 1, false]);
  assert.deepEqual(report.problems.map(({ code }) => code), isProduction ? [] : ['motion-invalid-css']);
  assert.equal([...doc.querySelectorAll('style')].some((style) => style.textContent.includes('id=out')), false);
  const page = new JSDOM(doc.documentElement.outerHTML);
  assert.equal(page.window.document.getElementById('out'), null, 'no element out of it');
});

test('a string with < in it cannot end the style element', async () => {
  const { doc, report } = await server(`<div id="a" data-vd-motion="{ keyframes: { '--x': '0% a, 100% &quot;</style><b id=out>x</b>&quot;' }, play: 0.4 }"></div>`);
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

const serveBoth = async (body, wireOf) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  const b = await scrollBundles(dom);
  const wire = wireOf(b);
  const served = b.full(dom.window.document, { wire });
  const text = [...dom.window.document.querySelectorAll('style')].map((s) => s.textContent).join('\n');
  return { doc: dom.window.document, served, text };
};

test('the whole-page call takes the page\'s lean wire: the README\'s server example runs, each pass serving its own', async () => {
  const { doc, served } = await serveBoth(BODY, (b) => [b.motionHost({ play: 0.6 }), b.intersection, b.kinetics, toKinetics]);
  assert.equal(served.rendered, 3, `the host's two play elements and kinetics' scroll element: ${JSON.stringify(served.problems)}`);
  assert.match(doc.getElementById('a').getAttribute('data-vm-motion') ?? '', /^vm[0-9a-z]{14}$/, 'the host\'s name on a play element');
  assert.match(doc.getElementById('s').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'with classic\'s name');
});

test('scroll({ breakpoints }) reaches the server\'s parse: a named band is the page\'s width', async () => {
  const banded = `<div id="s" data-vd-motion="{ keyframes: { translate-y: '0% 0px, 100% 40px; [phone]: 100% 10px' }, play: 'scroll' }"></div>`;
  const own = await serveBoth(banded, (b) => [b.motionHost({}), b.intersection, b.kinetics({ breakpoints: { phone: [0, 500] } }), toKinetics]);
  assert.match(own.text, /@media \(width < 501px\)/, `the page's phone band: ${own.text.slice(0, 400)}`);
  const bare = await serveBoth(banded, (b) => [b.motionHost({}), b.intersection, b.kinetics, toKinetics]);
  assert.doesNotMatch(bare.text, /500px/, 'CONTROL: with the default breakpoints there is no 500px band');
});

test('a scroll pack wired on the page reaches the server\'s parse (paint\'s color)', async () => {
  const painted = `<div id="s" data-vd-motion="{ keyframes: { color: '0% red, 100% blue' }, play: 'scroll' }"></div>`;
  const withPaint = await serveBoth(painted, (b) => [b.motionHost({}), b.intersection, b.kinetics, toKinetics, b.paint]);
  assert.equal(withPaint.served.rendered, 1, `served: ${JSON.stringify(withPaint.served.problems)}`);
  assert.match(withPaint.text, /color/, 'the paint row reached the sheet');
  const without = await serveBoth(painted, (b) => [b.motionHost({}), b.intersection, b.kinetics, toKinetics]);
  assert.ok(without.served.problems.length > 0 || without.served.rendered === 0, 'CONTROL: without paint, color is no key of the scroll runtime\'s');
});

test('a preset on a scroll element is served by renderMotion from the page\'s preset table', async () => {
  const preset = `<div id="s" data-vd-motion="{ preset: 'fade-up', play: 'scroll' }"></div>`;
  const withPresets = await serveBoth(preset, (b) => [b.motionHost({}), b.intersection, b.kinetics, toKinetics, b.presets]);
  assert.equal(withPresets.served.rendered, 1, `served: ${JSON.stringify(withPresets.served.problems)}`);
  assert.match(withPresets.text, /translate/, 'the preset\'s keyframes are in the served sheet');
  const without = await serveBoth(preset, (b) => [b.motionHost({}), b.intersection, b.kinetics, toKinetics]);
  assert.ok(without.served.problems.some((p) => p.code === 'motion-presets-unwired'), `CONTROL: no presets wired: ${JSON.stringify(without.served.problems)}`);
});

/**
 * **The server writes nothing that depends on a trigger line** (2026-12-07): the line is the client driver's (it picks the
 * observer), and neither a rule nor a name carries it. A preset named bare, the same as `{ preset }`, and that with a
 * written `scroll: '60%'` serve one name and one sheet. CONTROL: a different keyframe value serves a different name.
 */
test('a preset\'s trigger line changes nothing the server writes (bare, keyed, and with a line of its own)', async () => {
  const wire = (b) => [b.motionHost({ play: 0.6 }), b.intersection, b.presets];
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
  const { doc, served, text } = await serveBoth(body, (b) => [b.motionHost({}), b.intersection, b.kinetics, toKinetics, b.presets]);
  assert.equal(served.rendered, 2, `CONTROL: kinetics served the scroll element and the host the played one: ${JSON.stringify(served.problems)}`);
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
  const wire = [b.motionHost({}), b.intersection, b.kinetics, toKinetics, b.presets];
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

/**
 * **A page's CSP nonce is on every `<style>` a server call writes**: the host's sheet and kinetics' own, in the document and
 * in a shadow root, and on a sheet kept from an earlier run, whose nonce was another response's. Without the option no
 * style carries one.
 */
test('the nonce is on every served style, a second run replaces it, and none is written without it', async () => {
  const LONE = `{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0.3 }`;
  const dom = new JSDOM(`<!doctype html><head></head><body><div data-vd-motion="${FADE}"></div><div data-vd-motion="${LONE}"></div><div id="h"></div></body>`,
    { url: 'http://localhost/' });
  const b = await scrollBundles(dom);
  const doc = dom.window.document;
  doc.getElementById('h').attachShadow({ mode: 'open' }).innerHTML = `<p data-vd-motion="${FADE}"></p>`;
  const wire = [b.motionHost({ play: 0.6 }), b.intersection, b.scroll, b.kinetics];
  const styles = () => [...doc.querySelectorAll('style'), ...doc.getElementById('h').shadowRoot.querySelectorAll('style')];
  const nonces = () => styles().map((style) => style.getAttribute('nonce'));

  assert.equal(b.full(doc, { wire }).rendered, 3, 'CONTROL: all three elements are served');
  assert.deepEqual(styles().map((style) => style.dataset.vmSheet).sort(), ['host', 'host', 'motion'],
    'CONTROL: the host wrote a sheet in each tree, and kinetics its own');
  assert.deepEqual(nonces(), [null, null, null], 'no option, no nonce');
  b.full(doc, { wire, nonce: 'first' });
  assert.deepEqual(nonces(), ['first', 'first', 'first'], 'every style, the kept ones included');
  b.full(doc, { wire, nonce: 'second' });
  assert.deepEqual(nonces(), ['second', 'second', 'second'], 'the nonce is the last response\'s');
});

/**
 * **A gate that names `:hover` is two rules, one for each kind of device**: the whole selector where a pointer hovers, and
 * one without the hover where none does, since a tap leaves `:hover` matching on a touch screen. An escaped `\\:hover` in a class and one in a
 * string are text. A gate that names none is the one rule it was (CONTROL).
 */
test('a hover gate holds only where a pointer hovers, and its other states hold everywhere', async () => {
  const served = async (when) => {
    const { doc, report } = await server(`<div data-vd-motion="{ keyframes: { opacity: '0, 1' }, when: '${when}' }"></div>`);
    assert.equal(report.rendered, 1, `CONTROL: ${when} is served, ${JSON.stringify(report.problems)}`);
    const css = doc.querySelector('style[data-vm-sheet="host"]').textContent.split('@media (prefers-reduced-motion')[0];
    const wheres = (text) => [...text.matchAll(/:where\((.*?)\)\[data-vm-motion/g)].map((m) => m[1]);
    const [bare, hovering = ''] = css.split('@media (hover: hover)');
    const [plain, still = ''] = bare.split('@media (hover: none)');
    return [wheres(plain), wheres(still), wheres(hovering)];
  };
  assert.deepEqual(await served('.open *'), [['.open *'], [], []], 'CONTROL');
  assert.deepEqual(await served('.a:hover, .a:focus-visible'), [[], ['.a:not(*), .a:focus-visible'], ['.a:hover, .a:focus-visible']]);
  assert.deepEqual(await served('.b:focus-within'), [['.b:focus-within'], [], []]);
  assert.deepEqual(await served('.a:not(:hover)'), [[], ['.a:not(:not(*))'], ['.a:not(:hover)']]);
});

test(':visited gates nothing, so it is refused', async () => {
  const { report } = await server(`<div data-vd-motion="{ keyframes: { opacity: '0, 1' }, when: 'a:visited *' }"></div>`);
  assert.deepEqual([report.rendered, report.skipped], [0, 1]);
  if (!isProduction) assert.deepEqual(report.problems.map(({ code }) => code), ['motion-setting-selector']);
});

/**
 * **A list a transition cannot pass through goes to kinetics when it is wired**, and is named in development when it is
 * not: there and back, colors through a middle one, and two keys of one property on different stops. CONTROL: a shaped
 * list on its own property, and two keys of one property on the same stops, stay the lean host's.
 */
test('a played list a transition cannot carry is kinetics\' when wired, and named when it is not', async () => {
  const LOST = [`{ opacity: '1, 0, 1' }`, `{ color: 'red, blue, green' }`, `{ 'translate-y': '0, -20, 10', scale: '1, 2' }`];
  const KEPT = [`{ opacity: '0, 1, 0.5' }`, `{ 'translate-y': '0, 10, 20', scale: '1, 2, 3' }`, `{ 'translate-y': '0, 10', scale: '1, 2' }`];
  for (const [frames, lost] of [...LOST.map((f) => [f, true]), ...KEPT.map((f) => [f, false])]) {
    const markup = `<!doctype html><head></head><body><div data-vd-motion="{ keyframes: ${frames}, play: 0.6 }"></div></body>`;
    const dom = new JSDOM(markup, { url: 'http://localhost/' });
    const b = await scrollBundles(dom);
    /** Paint too: a color is its key, and kinetics leaves an element alone whose key has no module. */
    b.full(dom.window.document, { wire: [b.motionHost, b.intersection, b.scroll, b.kinetics, b.paint] });
    const sheets = [...dom.window.document.querySelectorAll('style')].map((style) => style.dataset.vmSheet);
    assert.deepEqual(sheets, [lost ? 'motion' : 'host'], frames);
    const { report } = await server(markup.slice(markup.indexOf('<div'), markup.indexOf('</body>')));
    const named = report.problems.filter(({ code }) => code === 'motion-needs-keyframes').length;
    assert.equal(named, lost && !isProduction ? 1 : 0, `${frames}, no kinetics`);
  }
});
