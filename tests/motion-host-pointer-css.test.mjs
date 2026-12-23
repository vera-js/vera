/**
 * **The CSS pointer driver behind the lean host** (`@verajs/motion/pointer`): a `play: 'scroll'` element with a
 * `pointer` source is the host's third driver kind, asked of the seam `'motion-driver-pointer'`. Read here: which element
 * it takes and which it leaves, the rules it writes, its one listener per scope and its rest, the keys it refuses, and
 * the classic scroll driver holding the same seam (a page wiring both is refused by the kernel's one-holder rule). What
 * it paints, engine by engine, is `tests/browser/motion-pointer-css.test.js`'s.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

let count = 0;
/** A page with the host, and a window whose media queries answer `media` (a fine pointer, by default). */
const page = async (body, media = { fine: true, reduce: false }, device = {}) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  const win = dom.window;
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = win[k];
  /** Live, as a page's are: `less(on)` is the visitor changing the setting while the page is open. */
  const lists = new Set();
  win.matchMedia = (query) => ({
    get matches() { return query.includes('reduce') ? media.reduce : query.includes('pointer: fine') ? media.fine : false; },
    addEventListener: (_type, fn) => void (query.includes('reduce') && lists.add(fn)),
    removeEventListener: (_type, fn) => void lists.delete(fn),
  });
  const less = (on) => {
    media.reduce = on;
    for (const fn of [...lists]) fn({ matches: on });
  };
  /** Every pointermove listener added and removed on this window, counted. */
  const listeners = { added: 0, removed: 0 };
  const add = win.addEventListener.bind(win);
  const remove = win.removeEventListener.bind(win);
  win.addEventListener = (type, fn, options) => { if (type === 'pointermove') listeners.added++; if (type === 'deviceorientation') listeners.tiltAdded = (listeners.tiltAdded ?? 0) + 1; return add(type, fn, options); };
  win.removeEventListener = (type, fn, options) => { if (type === 'pointermove') listeners.removed++; if (type === 'deviceorientation') listeners.tiltRemoved = (listeners.tiltRemoved ?? 0) + 1; return remove(type, fn, options); };
  /** A device that reports orientation (`device.tilt`), and the screen's rotation (`device.angle`). */
  if (device.tilt) win.DeviceOrientationEvent = class extends win.Event { constructor(type, init = {}) { super(type); this.beta = init.beta ?? null; this.gamma = init.gamma ?? null; } };
  Object.defineProperty(win.screen, 'orientation', { configurable: true, value: { angle: device.angle ?? 0, addEventListener() {}, removeEventListener() {} } });
  /** A frame at real time, as engines pass it: the settle steps by the time between frames. */
  const frames = { count: 0 };
  /** Capped, so a frame loop that never stops fails its row by message instead of holding the file open. */
  globalThis.requestAnimationFrame = (fn) => (++frames.count > 400 ? 0 : setTimeout(() => fn(performance.now()), 16));
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  const registered = [];
  globalThis.CSS = { registerProperty: (definition) => registered.push(definition.name), supports: (property, value) => value !== undefined && !property.startsWith('animation') };
  const key = `?pointer-${++count}`;
  const kernel = await load('directives/core', key);
  const { motionHost } = await load('motion/host', key);
  const { pointer } = await load('motion/pointer', key);
  const { tilt } = await load('motion/tilt', key);
  /** Classic (the scroll driver) reads the page's globals, as a browser's script does. */
  globalThis.matchMedia = win.matchMedia;
  globalThis.screen = win.screen;
  const { kinetics } = await load('motion/kinetics', key);
  const doc = win.document;
  return { win, kernel, motionHost, pointer, tilt, kinetics, doc, listeners, registered, key, frames, less, lists, el: (id) => doc.getElementById(id) };
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 25));

const quiet = async (fn) => {
  const seen = [];
  const warn = console.warn;
  const error = console.error;
  console.warn = console.error = (...args) => seen.push(args.map(String).join(' '));
  try {
    await fn();
  } finally {
    console.warn = warn;
    console.error = error;
  }
  return seen;
};

const sheetOf = (doc) => [...doc.querySelectorAll('style')].map((s) => [...s.sheet.cssRules].map((r) => r.cssText).join('\n')).join('\n');

/** Unsmoothed (`inertia: 0`), so each move is painted exactly; the settle has rows of its own below. */
const X = `{ play: 'scroll', pointer: 'x', inertia: 0, keyframes: { opacity: '0, 1' } }`;
const SCROLL = `{ play: 'scroll', keyframes: { opacity: '0, 1' } }`;

test('a pointer element is the pointer driver\'s: named, its keyframes paused and seeked by --vm-p, resting at its source\'s rest', async () => {
  const p = await page(`<div id="a" data-vd-motion="${X}"></div><div id="s" data-vd-motion="${SCROLL}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.pointer]);
  await tick();
  const name = p.el('a').getAttribute('data-vm-motion');
  assert.ok(name, 'the pointer element is named');
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'CONTROL: a scroll element is not the pointer driver\'s');
  const sheet = sheetOf(p.doc);
  assert.match(sheet, new RegExp(`@keyframes ${name}-0`), `one @keyframes per property: ${sheet.slice(0, 400)}`);
  assert.match(sheet, /animation-play-state: paused/, 'paused');
  assert.match(sheet, /animation-delay: calc\(var\(--vm-p\) \* -1s\)/, 'seeked by --vm-p');
  assert.doesNotMatch(sheet, /transition/, 'and no transition on it: one would not reach the paint');
  assert.equal(p.el('a').style.getPropertyValue('--vm-p'), '0.5', 'x rests centered');
  assert.deepEqual(p.registered, ['--vm-p'], '--vm-p is registered once');
});

test('one listener per scope: two window elements share one, an anchored element has its own, and the last to leave removes it', async () => {
  const Y = `{ play: 'scroll', pointer: 'y', keyframes: { opacity: '0, 1' } }`;
  const SELF = `{ play: 'scroll', pointer: 'distance', anchor: 'self', keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<div id="a" data-vd-motion="${X}"></div><div id="b" data-vd-motion="${Y}"></div><div id="c" data-vd-motion="${SELF}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.pointer]);
  await tick();
  assert.equal(p.listeners.added, 2, 'the window\'s one, and the anchor\'s');
  assert.equal(p.el('c').style.getPropertyValue('--vm-p'), '1', 'distance rests at the edge');
  p.el('a').remove();
  await tick();
  assert.equal(p.listeners.removed, 0, 'the window listener stays while an element reads it');
  p.el('b').remove();
  p.el('c').remove();
  await tick();
  assert.equal(p.listeners.removed, 2, 'and goes with the last');
});

test('the pointer moving over the window writes each element\'s progress, one frame per batch of moves', async () => {
  const Y = `{ play: 'scroll', pointer: 'y', inertia: 0, keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<div id="a" data-vd-motion="${X}"></div><div id="b" data-vd-motion="${Y}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.pointer]);
  await tick();
  const { innerWidth: w, innerHeight: h } = p.win;
  p.win.dispatchEvent(Object.assign(new p.win.Event('pointermove'), { clientX: w / 4, clientY: (3 * h) / 4 }));
  await tick();
  assert.equal(p.el('a').style.getPropertyValue('--vm-p'), '0.25', `x: a quarter across (window ${w}×${h})`);
  assert.equal(p.el('b').style.getPropertyValue('--vm-p'), '0.75', 'y: three quarters down');
});

test('without a fine pointer, or under reduced motion, the element rests and nothing listens', async () => {
  for (const media of [{ fine: false, reduce: false }, { fine: true, reduce: true }]) {
    const p = await page(`<div id="a" data-vd-motion="${X}"></div>`, media);
    p.kernel.wireDirectives([p.motionHost, p.pointer]);
    await tick();
    assert.ok(p.el('a').hasAttribute('data-vm-motion'), `named (${JSON.stringify(media)})`);
    assert.equal(p.el('a').style.getPropertyValue('--vm-p'), '0.5', 'at its rest');
    assert.equal(p.listeners.added, 0, 'no listener');
  }
  /** CONTROL: a fine pointer, motion allowed, listens. */
  const control = await page(`<div id="a" data-vd-motion="${X}"></div>`);
  control.kernel.wireDirectives([control.motionHost, control.pointer]);
  await tick();
  assert.equal(control.listeners.added, 1, 'CONTROL: it listens');
});

test('a visitor who asks for less motion while the page is open: the element goes to its rest and nothing listens, and it follows again when they no longer do', async () => {
  const SELF = `{ play: 'scroll', pointer: 'distance', anchor: 'self', inertia: 5, keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<div id="a" data-vd-motion="${X}"></div><div id="c" data-vd-motion="${SELF}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.pointer]);
  await tick();
  const move = (x) => p.win.dispatchEvent(new p.win.MouseEvent('pointermove', { clientX: x, clientY: 0 }));
  const value = (id) => Number(p.el(id).style.getPropertyValue('--vm-p'));
  move(p.win.innerWidth);
  await tick();
  assert.equal(value('a'), 1, 'CONTROL: it follows the pointer');
  p.less(true);
  assert.deepEqual([value('a'), value('c')], [0.5, 1], 'at once, each at its own source\'s rest');
  assert.equal(p.listeners.removed, p.listeners.added, 'nothing listens');
  const { count } = p.frames;
  move(0);
  await tick();
  assert.equal(value('a'), 0.5, 'the pointer moves it no more');
  assert.equal(p.frames.count, count, 'and the settle that was running asks for no frame');
  p.less(false);
  await tick();
  assert.equal(value('a'), 0.5, 'allowed again: at its rest until the pointer moves');
  move(p.win.innerWidth);
  await tick();
  assert.equal(value('a'), 1, 'and it follows again');
  p.el('a').remove();
  p.el('c').remove();
  await tick();
  assert.equal(p.lists.size, 0, 'the last element to leave takes the watch on the setting with it');
  assert.equal(p.listeners.removed, 4, 'and the two listeners, once each');
});

test('an element that starts under reduced motion rests, and follows the pointer once motion is allowed', async () => {
  const p = await page(`<div id="a" data-vd-motion="${X}"></div>`, { fine: true, reduce: true });
  p.kernel.wireDirectives([p.motionHost, p.pointer]);
  await tick();
  assert.equal(p.listeners.added, 0, 'CONTROL: nothing listens');
  p.less(false);
  p.win.dispatchEvent(new p.win.MouseEvent('pointermove', { clientX: p.win.innerWidth, clientY: 0 }));
  await tick();
  assert.equal(p.el('a').style.getPropertyValue('--vm-p'), '1');
});

test('without kinetics, pin and a chain it cannot read hold the element; the other kinetics keys are named and the element plays without them', async () => {
  const held = [
    `{ play: 'scroll', pointer: 'x', pin: true, keyframes: { opacity: '0, 1' } }`,
    `{ play: 'scroll', pointer: 'scroll', keyframes: { opacity: '0, 1' } }`,
  ];
  const played = [
    `{ play: 'scroll', pointer: 'x', progress: '--p', keyframes: { opacity: '0, 1' } }`,
    `{ play: 'scroll', pointer: 'x', scroll: 'top 80%, bottom 20%', keyframes: { opacity: '0, 1' } }`,
    `{ play: 'scroll', pointer: 'x', when: '.open', keyframes: { opacity: '0, 1' } }`,
    `{ play: 'scroll', pointer: 'x', 'run-once': true, keyframes: { opacity: '0, 1' } }`,
    `{ play: 'scroll', pointer: 'x', stagger: 10, keyframes: { opacity: '0, 1' } }`,
  ];
  const p = await page([...held, ...played].map((v, i) => `<div id="r${i}" data-vd-motion="${v}"></div>`).join('') + `<div id="a" data-vd-motion="${X}"></div>`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.pointer]);
    await tick();
  });
  held.forEach((v, i) => assert.equal(p.el(`r${i}`).hasAttribute('data-vm-motion'), false, `held: ${v}`));
  played.forEach((v, i) => assert.ok(p.el(`r${held.length + i}`).hasAttribute('data-vm-motion'), `plays without its key: ${v}`));
  assert.ok(p.el('a').hasAttribute('data-vm-motion'), 'CONTROL: the plain pointer element beside them is named');
  if (isProduction) return;
  assert.equal(seen.filter((w) => w.includes('motion-held-for-kinetics') && w.includes('"pin"')).length, 1, `pin held, named once: ${seen.join(' | ')}`);
  for (const key of ['progress', 'scroll', 'when', 'run-once', 'stagger']) {
    assert.equal(seen.filter((w) => w.includes('motion-needs-kinetics') && w.includes(`"${key}" is played only`)).length, 1, `${key} named once: ${seen.join(' | ')}`);
  }
  assert.equal(seen.filter((w) => w.includes('motion-setting-pointer')).length, 1, `the scroll-only chain named: ${seen.join(' | ')}`);
});

test('a pointer element with only the CSS scroll driver wired waits, unmarked, and starts when the pointer driver arrives', async () => {
  const p = await page(`<div id="a" data-vd-motion="${X}"></div><div id="s" data-vd-motion="${SCROLL}"></div>`);
  const { scroll } = await load('motion/scroll', p.key);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, scroll]);
    await tick();
  });
  assert.ok(p.el('s').hasAttribute('data-vm-motion'), 'CONTROL: the scroll element starts under the scroll driver');
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), false, 'the pointer element waits');
  if (!isProduction) assert.ok(seen.some((w) => w.includes('motion-no-driver') && w.includes('pointer')), `names the pointer driver: ${seen.join(' | ')}`);
  p.kernel.wireDirectives([p.pointer]);
  await tick();
  assert.ok(p.el('a').hasAttribute('data-vm-motion'), 'and starts when it is wired');
});

test('kinetics beside the pointer driver takes the pointer element whose key the driver cannot play; a plain one stays the driver\'s', async () => {
  const PINNED = `{ play: 'scroll', pointer: 'x', pin: true, keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<div id="a" data-vd-motion="${X}"></div><div id="k" data-vd-motion="${PINNED}"></div>`);
  const { kinetics } = await load('motion/kinetics', p.key);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, kinetics, p.pointer]);
    await tick();
  });
  assert.match(p.el('a').getAttribute('data-vm-motion') ?? '', /^vm[0-9a-z]{14}$/, 'the plain pointer element is the CSS driver\'s (the host\'s name)');
  assert.match(p.el('k').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'the pinned one is kinetics\' (its own name)');
  assert.ok(!seen.some((w) => w.includes('kernel-seam-taken')), `the two hold different seams: ${seen.join(' | ')}`);
});

test('a running pointer element says nothing in development: its own keys are its driver\'s, never "no such key"', async () => {
  const BOGUS = `{ play: 'scroll', pointer: 'x', inertia: 0, bogus: 1, keyframes: { opacity: '0, 1' } }`;
  const ANCHORED = `{ play: 'scroll', pointer: 'distance', anchor: 'self', keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<div id="a" data-vd-motion="${X}"></div><div id="n" data-vd-motion="${ANCHORED}"></div><div id="b" data-vd-motion="${BOGUS}"></div>`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.pointer]);
    await tick();
  });
  assert.ok(p.el('a').hasAttribute('data-vm-motion') && p.el('n').hasAttribute('data-vm-motion'), 'CONTROL: both pointer elements run');
  /** The control: a key no module has is still named, so the check below reads a channel that speaks. */
  if (!isProduction) assert.deepEqual(seen.map((w) => w.match(/\((motion-[a-z-]+)\)/)?.[1]), ['motion-no-such-key'], `only the bogus key is named: ${seen.join(' | ')}`);
  if (!isProduction) assert.match(seen[0], /bogus: no such key/, seen[0]);
  if (isProduction) assert.deepEqual(seen, [], 'production says nothing');
});

/* ── inertia and tilt (Brian, 2026-12-20: "all with device tilt") ─────────────────────────────────────────────── */

const at = (p, id) => Number(p.el(id).style.getPropertyValue('--vm-p'));
const until = async (fn, ms = 1500) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await new Promise((r) => setTimeout(r, 10)); return fn(); };

/**
 * Frames on the row's own clock: `requestAnimationFrame` queues, and `step()` moves the clock one 16 ms frame and runs
 * what was queued with that time, as an engine passes it. The settle steps by the time between frames, so a reading in
 * real time held a loaded runner's delay too (0.385 s against a 0.372 s bound on one Windows run).
 */
const ownClock = (p) => {
  const clock = { now: 1000, queue: [] };
  globalThis.requestAnimationFrame = (fn) => { p.frames.count++; clock.queue.push(fn); return clock.queue.length; };
  clock.step = () => {
    clock.now += 16;
    const due = clock.queue.splice(0);
    for (const fn of due) fn(clock.now);
    return due.length;
  };
  return clock;
};

test('inertia settles each value toward the pointer and stops its frames on arrival; inertia 0 paints at once', async () => {
  const SLOW = `{ play: 'scroll', pointer: 'x', inertia: 0.3, keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<div id="s" data-vd-motion="${SLOW}"></div><div id="a" data-vd-motion="${X}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.pointer]);
  await tick();
  const clock = ownClock(p);
  const t0 = clock.now;
  p.win.dispatchEvent(Object.assign(new p.win.Event('pointermove'), { clientX: p.win.innerWidth, clientY: 0 }));
  assert.equal(clock.step(), 1, 'CONTROL: the move asked for one frame, and the row\'s clock ran it');
  assert.equal(at(p, 'a'), 1, 'inertia 0: at the target on the first frame');
  const first = at(p, 's');
  assert.ok(first > 0.5 && first < 0.75, `inertia 0.3: one frame moves part of the way (${first})`);
  for (let f = 0; f < 100 && at(p, 's') !== 1; f++) clock.step();
  assert.equal(at(p, 's'), 1, 'and it arrives');
  const took = (clock.now - t0) / 1000;
  /** A half range arrives at 1.04 × inertia (τ = inertia / 6, snapped within 0.1%), plus up to two 16 ms frames. */
  assert.ok(took > 0.3 * 0.8 && took < 0.3 * 1.04 + 0.032, `at about inertia (${took.toFixed(3)} s)`);
  assert.equal(clock.queue.length, 0, 'no frame once it arrived: a still pointer costs nothing');
});

test('the default inertia is classic\'s 0.1 s; the three per-property or eased inertia keys are named in development and the element still runs', async () => {
  const DEF = `{ play: 'scroll', pointer: 'x', keyframes: { opacity: '0, 1' } }`;
  const EASED = `{ play: 'scroll', pointer: 'x', 'inertia-ease': 'ease-in', keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<div id="d" data-vd-motion="${DEF}"></div><div id="e" data-vd-motion="${EASED}"></div>`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.pointer]);
    await tick();
  });
  assert.ok(p.el('e').hasAttribute('data-vm-motion'), 'the eased one runs');
  p.win.dispatchEvent(Object.assign(new p.win.Event('pointermove'), { clientX: p.win.innerWidth, clientY: 0 }));
  await tick();
  const first = at(p, 'd');
  assert.ok(first > 0.5 && first < 1, `default: smoothed (${first})`);
  assert.ok(await until(() => at(p, 'd') === 1, 600), 'and arrives well within a second');
  if (isProduction) return;
  assert.equal(seen.filter((w) => w.includes('motion-needs-kinetics') && w.includes('inertia-ease')).length, 1, `inertia-ease named: ${seen.join(' | ')}`);
});

const TX = `{ play: 'scroll', pointer: 'x, tilt-x', inertia: 0, keyframes: { opacity: '0, 1' } }`;
const TY = `{ play: 'scroll', pointer: 'tilt-y', inertia: 0, keyframes: { opacity: '0, 1' } }`;
const orient = (p, beta, gamma) => p.win.dispatchEvent(new p.win.DeviceOrientationEvent('deviceorientation', { beta, gamma }));

test('with no fine pointer, a chain falls to tilt: around the first reading\'s pose, ±45° over 0–1, clamped', async () => {
  const p = await page(`<div id="x" data-vd-motion="${TX}"></div><div id="y" data-vd-motion="${TY}"></div>`, { fine: false, reduce: false }, { tilt: true });
  await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.pointer, p.tilt]);
    await tick();
  });
  assert.equal(p.listeners.tiltAdded, 1, 'one orientation listener for the window scope');
  assert.equal(p.listeners.added, 0, 'and no pointer listener: no element reads the pointer');
  assert.equal(at(p, 'x'), 0.5, 'rests centered');
  orient(p, 55, 0);
  await tick();
  assert.equal(at(p, 'y'), 0.5, 'a phone held to read (β 55°) is the neutral pose: tilt-y at its center, not pinned at 1');
  orient(p, 55, 22.5);
  await tick();
  assert.equal(at(p, 'x'), 0.75, 'γ +22.5° from the pose: three quarters');
  orient(p, 100, -90);
  await tick();
  assert.equal(at(p, 'x'), 0, 'clamped at 0');
  assert.equal(at(p, 'y'), 1, 'β +45° past the pose: 1');
});

test('a turned screen maps the axes back: at 90°, tilt-x reads β and tilt-y reads −γ', async () => {
  const p = await page(`<div id="x" data-vd-motion="${TX}"></div><div id="y" data-vd-motion="${TY}"></div>`, { fine: false, reduce: false }, { tilt: true, angle: 90 });
  await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.pointer, p.tilt]);
    await tick();
  });
  orient(p, 0, 0);
  await tick();
  orient(p, 22.5, 0);
  await tick();
  assert.equal(at(p, 'x'), 0.75, 'landscape: β moves tilt-x');
  assert.equal(at(p, 'y'), 0.5, 'and not tilt-y');
  orient(p, 22.5, 22.5);
  await tick();
  assert.equal(at(p, 'y'), 0.25, 'γ moves tilt-y, the other way');
});

test('a reading with no angles writes nothing (no NaN); a fine pointer takes the chain\'s pointer source; reduced motion and leaving remove the listener', async () => {
  const p = await page(`<div id="x" data-vd-motion="${TX}"></div>`, { fine: false, reduce: false }, { tilt: true });
  await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.pointer, p.tilt]);
    await tick();
  });
  orient(p, null, null);
  await tick();
  assert.equal(p.el('x').style.getPropertyValue('--vm-p'), '0.5', 'a null reading leaves the rest');
  orient(p, 10, 20);
  await tick();
  assert.equal(at(p, 'x'), 0.5, 'and the first real reading is the pose (the null one set none)');
  orient(p, 10, 42.5);
  await tick();
  assert.equal(at(p, 'x'), 0.75, 'γ +22.5° from that pose: three quarters');
  p.el('x').remove();
  await tick();
  assert.equal(p.listeners.tiltRemoved, 1, 'the last element leaving removes the orientation listener');
  const fine = await page(`<div id="x" data-vd-motion="${TX}"></div>`, { fine: true, reduce: false }, { tilt: true });
  fine.kernel.wireDirectives([fine.motionHost, fine.pointer, fine.tilt]);
  await tick();
  assert.equal(fine.listeners.added, 1, 'with a mouse, the chain\'s first source (x) drives');
  assert.equal(fine.listeners.tiltAdded ?? 0, 0, 'and nothing listens for orientation');
  const reduce = await page(`<div id="x" data-vd-motion="${TX}"></div>`, { fine: false, reduce: true }, { tilt: true });
  await quiet(async () => {
    reduce.kernel.wireDirectives([reduce.motionHost, reduce.pointer, reduce.tilt]);
    await tick();
  });
  assert.equal(reduce.listeners.tiltAdded ?? 0, 0, 'reduced motion: no orientation listener');
});

test('tilt follows a change of the setting: at rest and unheard while motion is reduced, then from the pose the device is held in', async () => {
  const p = await page(`<div id="y" data-vd-motion="${TY}"></div>`, { fine: false, reduce: false }, { tilt: true });
  await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.pointer, p.tilt]);
    await tick();
  });
  orient(p, 10, 0);
  orient(p, 55, 0);
  await tick();
  assert.equal(at(p, 'y'), 1, 'CONTROL: it follows the device');
  p.less(true);
  assert.equal(at(p, 'y'), 0.5, 'at rest at once');
  assert.equal(p.listeners.tiltRemoved, p.listeners.tiltAdded, 'nothing listens');
  orient(p, 10, 0);
  await tick();
  assert.equal(at(p, 'y'), 0.5, 'a reading moves it no more');
  p.less(false);
  orient(p, 90, 0);
  await tick();
  assert.equal(at(p, 'y'), 0.5, 'allowed again: the first reading is the new neutral pose');
  orient(p, 112.5, 0);
  await tick();
  assert.equal(at(p, 'y'), 0.75, 'and it follows from there');
});

test('development names a tilt source where the engine asks permission for readings (Safari), once per document', { skip: isProduction && 'development-only' }, async () => {
  /** Three tilt elements on one page; the engine's event type asks permission when `ask`. */
  const run = async (ask) => {
    const p = await page(['a', 'b', 'c'].map((id) => `<div id="${id}" data-vd-motion="${TY}"></div>`).join(''), { fine: false, reduce: false }, { tilt: true });
    if (ask) p.win.DeviceOrientationEvent.requestPermission = async () => 'granted';
    globalThis.DeviceOrientationEvent = p.win.DeviceOrientationEvent;
    try {
      const seen = await quiet(async () => {
        p.kernel.wireDirectives([p.motionHost, p.pointer, p.tilt]);
        await tick();
      });
      return seen.filter((w) => w.includes('motion-tilt-permission')).length;
    } finally {
      delete globalThis.DeviceOrientationEvent;
    }
  };
  assert.equal(await run(true), 1, 'three tilt elements: named once');
  assert.equal(await run(true), 1, 'a second document is counted apart: named once there too');
  assert.equal(await run(false), 0, 'CONTROL: not said where no permission is asked');
});

test('the permission check in a realm with no document (a server import, a worker) neither throws nor says anything', { skip: isProduction && 'development-only' }, async () => {
  const p = await page('', { fine: false, reduce: false }, { tilt: true });
  let driver = null;
  let source = null;
  const seams = { contribute: (name, value) => { if (name === 'motion-driver-pointer') driver = value; if (name === 'motion-pointer-source') source = value; }, seam: (name) => (name === 'motion-pointer-source' ? source : undefined) };
  p.pointer(seams);
  p.tilt(seams);
  assert.ok(driver && typeof driver.accepts === 'function' && source, 'CONTROL: the driver and the tilt source were contributed');
  const problems = [];
  const accept = () => driver.accepts({ pointer: 'tilt-x', play: 'scroll' }, (code) => problems.push(code), seams);
  const document = globalThis.document;
  globalThis.DeviceOrientationEvent = class { static requestPermission() {} };
  try {
    globalThis.document = undefined;
    assert.equal(accept(), true, 'no document: accepted, no throw');
    assert.deepEqual(problems, [], 'and nothing said');
    globalThis.document = document;
    assert.equal(accept(), true, 'CONTROL: with its document');
    assert.deepEqual(problems, ['motion-tilt-permission'], 'CONTROL: with its document the same check says it');
  } finally {
    globalThis.document = document;
    delete globalThis.DeviceOrientationEvent;
  }
});

/* ── tilt is its own module (Brian, 2026-12-20: "tilt can be it's own thing"), looked up at use ───────────────────── */

test('wiring order never matters: tilt wired before or after the pointer driver drives a tilt element the same', async () => {
  const run = async (order) => {
    const p = await page(`<div id="y" data-vd-motion="${TY}"></div>`, { fine: false, reduce: false }, { tilt: true });
    p.kernel.wireDirectives(order === 'after' ? [p.motionHost, p.pointer, p.tilt] : [p.tilt, p.motionHost, p.pointer]);
    await tick();
    p.win.dispatchEvent(new p.win.DeviceOrientationEvent('deviceorientation', { beta: 55, gamma: 0 }));
    await tick();
    p.win.dispatchEvent(new p.win.DeviceOrientationEvent('deviceorientation', { beta: 77.5, gamma: 0 }));
    await tick();
    return { named: p.el('y').hasAttribute('data-vm-motion'), p: p.el('y').style.getPropertyValue('--vm-p'), listeners: p.listeners.tiltAdded ?? 0 };
  };
  const after = await run('after');
  const before = await run('before');
  assert.deepEqual(after, { named: true, p: '0.75', listeners: 1 }, 'tilt wired after the pointer driver');
  assert.deepEqual(before, after, 'tilt wired before it: the same');
});

test('without the tilt module, a chain\'s tilt token is skipped for its next source, and a chain of tilts alone is refused, held unnamed', async () => {
  const p = await page(`<div id="x" data-vd-motion="${TX}"></div>`, { fine: true, reduce: false }, { tilt: true });
  p.kernel.wireDirectives([p.motionHost, p.pointer]);
  await tick();
  assert.ok(p.el('x').hasAttribute('data-vm-motion'), 'x, tilt-x with a fine pointer: named, run by x');
  assert.equal(p.listeners.added, 1, 'the pointer listens');
  assert.equal(p.listeners.tiltAdded ?? 0, 0, 'and nothing listens for orientation');
  const q = await page(`<div id="y" data-vd-motion="${TY}"></div>`, { fine: false, reduce: false }, { tilt: true });
  const seen = await quiet(async () => {
    q.kernel.wireDirectives([q.motionHost, q.pointer]);
    await tick();
  });
  assert.equal(q.el('y').hasAttribute('data-vm-motion'), false, 'tilt-y alone, tilt unwired: held, unnamed');
  assert.equal(q.listeners.tiltAdded ?? 0, 0, 'no orientation listener');
  if (!isProduction) assert.ok(seen.some((w) => w.includes('motion-setting-pointer')), `development says why: ${seen.join(' | ')}`);
  const control = await page(`<div id="y" data-vd-motion="${TY}"></div>`, { fine: false, reduce: false }, { tilt: true });
  control.kernel.wireDirectives([control.motionHost, control.pointer, control.tilt]);
  await tick();
  assert.ok(control.el('y').hasAttribute('data-vm-motion'), 'CONTROL: with tilt wired, the same element runs');
});
