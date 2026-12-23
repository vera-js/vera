/**
 * **A played stagger is a time offset, mirrored on the way out**, read from the shared fixture both engines run
 * (`docs/motion-spec/fixtures/stagger-reverse.json`): three staggered siblings start one step apart going in, the last
 * in leaves first, and every one rests at progress 0 after its reverse turn. Before, a ramped play shifted each
 * sibling's progress by its offset, so it rested at 0.2 / 0.4 and all three turned back together, and a transition
 * delayed by the same offset both ways, so the group left first-in-first-out.
 *
 * Ramp mode (a lone frame, which exposes the progress variable) is read from the progress each child holds over time:
 * the order they start moving and where they rest. Transition mode (two frames) is driven by the platform, which jsdom
 * does not run: it is read from the delays its rules and inline offsets give each child (the browser row reads paint).
 *
 * jsdom: every element sits at document position 300 with height 200 against jsdom's 768 px viewport, so progress p is
 * reached at scrollY = 968 p − 468.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dom, doc, mount, progressOf, rejections, settled } from './motion-scroll-env.mjs';

const fixture = JSON.parse(readFileSync(new URL('../docs/motion-spec/fixtures/stagger-reverse.json', import.meta.url), 'utf8'));

let y = 0;
Object.defineProperty(dom.window, 'scrollY', { get: () => y, configurable: true });

const scrollTo = async (to) => {
  y = to;
  dom.window.dispatchEvent(new dom.window.Event('scroll'));
  await settled();
};
const yAt = (progress) => 968 * progress - 468;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** How late a ramp starts here (the ramp clock and jsdom's frame clock differ; see motion-scroll-run-once). The same
 *  for every child, so it moves when they start, never their order. */
const rampLag = Math.max(0, performance.now() - dom.window.performance.now());

/** The children in the order they first satisfy `moved`, polled every 5 ms until all have or `limit` ms pass. */
const startOrder = async (children, moved, limit) => {
  const order = [];
  for (let waited = 0; order.length < children.length && waited < limit; waited += 5) {
    children.forEach((child, i) => { if (!order.includes(i) && moved(child)) order.push(i); });
    await wait(5);
  }
  return order;
};

const markup = (c) => `<div data-vd-motion="{ stagger: '${c.stagger}' }">` +
  [0, 1, 2].map(() => `<div data-vd-motion="{ play: ${c.play}, anchor: 'self', keyframes: { opacity: '${c.keyframes.opacity}' } }">x</div>`).join('') +
  '</div>';

/** Every rule text in the document's sheets, the adopted ones included. */
const ruleTexts = () => [...doc.styleSheets, ...(doc.adoptedStyleSheets ?? [])]
  .flatMap((sheet) => [...sheet.cssRules].flatMap((rule) => (rule.cssRules ? [...rule.cssRules] : [rule])))
  .map((rule) => rule.cssText);

test('the fixture holds its cases (exact counts: a corpus that emptied would pass every row below)', () => {
  assert.equal(fixture.cases.length, 2);
  assert.deepEqual(fixture.cases.map((c) => c.keyframes.opacity), ['0% 0, 100% 1', '50% 0']);
  for (const c of fixture.cases) assert.deepEqual([c.delayIn.length, c.delayOut.length, c.orderOut.length], [3, 3, 3]);
});

const [transition, ramp] = fixture.cases;

test(`${ramp.name} (ramp mode: progress over time)`, async () => {
  await scrollTo(yAt(-0.2));
  const host = await mount(markup(ramp));
  const children = [...host.firstElementChild.children];
  try {
    assert.deepEqual(children.map(progressOf), [0, 0, 0], 'CONTROL: mounted below the threshold, every child rests at 0');
    /** The stagger-only parent is a setting on a page with no intersection driver: it waits for nothing, so says
     *  nothing. */
    assert.deepEqual(rejections(host.firstElementChild).map((r) => r.code), [], 'no report on the page');
    const span = rampLag + ramp.play * 1000 * 2 + 200;
    await scrollTo(yAt(0.3));
    const orderIn = await startOrder(children, (child) => progressOf(child) > 0, span);
    assert.deepEqual(orderIn, ramp.orderIn, 'the way in: first in, first moving');
    await wait(span);
    assert.deepEqual(children.map(progressOf), [1, 1, 1], 'CONTROL: every child played to the painted end');
    await scrollTo(yAt(-0.2));
    const orderOut = await startOrder(children, (child) => progressOf(child) < 1, span);
    assert.deepEqual(orderOut, ramp.orderOut, 'the way back: last in, first out');
    await wait(span);
    assert.deepEqual(children.map(progressOf), ramp.rests, 'after the reverse, every child rests at progress 0');
  } finally {
    host.remove();
    await scrollTo(yAt(0));
  }
});

test(`${transition.name} (transition mode: the delays its rules give each child)`, async () => {
  await scrollTo(yAt(-0.2));
  const host = await mount(markup(transition));
  const children = [...host.firstElementChild.children];
  try {
    const name = children[0].getAttribute('data-vm-motion');
    assert.ok(name && children.every((child) => child.getAttribute('data-vm-motion') === name), 'CONTROL: the three share one rule set');
    assert.equal(children[0].style.getPropertyValue('--vm-p'), '', 'CONTROL: transition mode writes no progress');
    const texts = ruleTexts().filter((text) => text.includes(name));
    const armed = texts.find((text) => text.includes('[data-vm-armed]'));
    const on = texts.find((text) => text.includes('[data-vm-on]'));
    assert.match(armed ?? '', new RegExp(`transition-delay: calc\\(var\\(--vm-sb, 0\\) \\* ${transition.play}s\\)`), 'resting (the way back) delays by the offset back');
    assert.match(on ?? '', new RegExp(`transition-delay: calc\\(var\\(--vm-so, 0\\) \\* ${transition.play}s\\)`), 'the played state (the way in) delays by the offset in');
    const share = (child, property) => Number(child.style.getPropertyValue(property) || 0);
    assert.deepEqual(children.map((child) => share(child, '--vm-so')), transition.delayIn, 'each child\'s share of play going in');
    assert.deepEqual(children.map((child) => share(child, '--vm-sb')), transition.delayOut, 'each child\'s share of play going back');
    await scrollTo(yAt(0.3));
    await wait(50);
    assert.deepEqual(children.map((child) => child.hasAttribute('data-vm-on')), [true, true, true], 'CONTROL: all three played');
    await scrollTo(yAt(-0.2));
    await wait(50);
    assert.deepEqual(children.map((child) => child.hasAttribute('data-vm-on')), [false, false, false], 'after the reverse, every child rests at its start');
  } finally {
    host.remove();
    await scrollTo(yAt(0));
  }
});

/**
 * Only an element with a mirrored offset pays for it: a lone transition (no stagger anywhere) neither sets nor removes
 * `--vm-sb` through mount, a play, its reverse and a re-measure, while the staggered set above still gets its shares.
 * Exact counts, with a control that the spy sees this element's other writes. The plant is the build before the guard,
 * where the same element removed `--vm-sb` on every write pass: this row read red there.
 */
test('a transition with no mirrored offset never touches --vm-sb (the guard)', async () => {
  const proto = dom.window.CSSStyleDeclaration.prototype;
  const { setProperty, removeProperty } = proto;
  const calls = { sb: 0, so: 0 };
  proto.setProperty = function (name, ...rest) { if (name === '--vm-sb') calls.sb++; return setProperty.call(this, name, ...rest); };
  proto.removeProperty = function (name) {
    if (name === '--vm-sb') calls.sb++;
    if (name === '--vm-so') calls.so++;
    return removeProperty.call(this, name);
  };
  await scrollTo(yAt(-0.2));
  let host;
  try {
    host = await mount(`<div data-vd-motion="{ play: ${transition.play}, anchor: 'self', keyframes: { opacity: '${transition.keyframes.opacity}' } }">x</div>`);
    await scrollTo(yAt(0.3));
    await wait(50);
    assert.equal(host.firstElementChild.hasAttribute('data-vm-on'), true, 'CONTROL: it played');
    await scrollTo(yAt(-0.2));
    dom.window.dispatchEvent(new dom.window.Event('resize'));
    await settled();
    await wait(50);
    assert.ok(calls.so > 0, `CONTROL: the spy saw the element's own stagger writes (${calls.so})`);
    assert.equal(calls.sb, 0, 'no --vm-sb write or removal on an element with no mirrored offset');
  } finally {
    proto.setProperty = setProperty;
    proto.removeProperty = removeProperty;
    host?.remove();
    await scrollTo(yAt(0));
  }
});

/** Kinetics' half of a stagger parent's edit: the offsets in and back are the new step's, and gone with the stagger. */
test('editing a live group\'s stagger gives its children the new offsets, and taking it away leaves none', async () => {
  await scrollTo(yAt(-0.2));
  const host = await mount(markup(transition));
  const parent = host.firstElementChild;
  const read = (name) => [...parent.children].map((child) => Number(child.style.getPropertyValue(name) || 0));
  try {
    const [first, back] = [read('--vm-so'), read('--vm-sb')];
    assert.ok(first[2] > 0 && back[0] > 0, `CONTROL: offsets in and back, ${first} and ${back}`);
    parent.setAttribute('data-vd-motion', `{ stagger: '${2 * parseFloat(transition.stagger)}%' }`);
    await wait(20);
    await settled();
    assert.deepEqual([read('--vm-so'), read('--vm-sb')], [first.map((x) => 2 * x), back.map((x) => 2 * x)]);
    parent.setAttribute('data-vd-motion', '{ }');
    await wait(20);
    await settled();
    await scrollTo(yAt(0.3));
    await wait(50);
    await scrollTo(yAt(-0.2));
    await wait(50);
    assert.deepEqual([read('--vm-so'), read('--vm-sb')], [[0, 0, 0], [0, 0, 0]]);
  } finally {
    host.remove();
    await scrollTo(yAt(0));
  }
});
