/**
 * **One activation batch generates each value once** (runtime.ts `GenerateMemo`): the elements a region adds between two
 * flushes share the record their text generates. These rows hold what sharing must not change.
 *
 * - Every element's rule name is the one its value gets activated alone. The name is the content hash of the whole
 *   generated identity (groups, segments, rules), so equal names are equal records. Covered: a plain scrub, inertia,
 *   per-category inertia, 3D perspective, three stops under an ease, a played transition, a width band, and a misaligned
 *   ease.
 * - Sharing happens: a property module whose `cssProperty` counts its reads (the generator reads it; parsing does
 *   not) is read for the second and third copies in one batch less than for the first. Without the memo every copy
 *   reads it as often as the first.
 *
 * Not a row: a value with a length keyframe position is kept out of the memo (`geometricIn`), but sharing one would not
 * show. The batch's flush regenerates every such element at its own size before the first paint (runtime.ts
 * `finishRuntimeElements`), so the exclusion saves a delivery that would be replaced, and no end state can tell
 * (shown: planting the exclusion out leaves every row green).
 * - The same value under two group hosts, in one batch, keeps each group's own name.
 * - A refusal is reported once per element, for a value that generates nothing and for one that generates with a
 *   dropped curve (`motion-ease-misaligned`), however many elements share it.
 * - In development the shared record is frozen whole, so any write to it throws inside these rows. Every value here
 *   runs through the runtime's activation, flush and first paint, and a window resize.
 *
 * - A pack wired in the middle of a batch (a directive's own setup wiring it, during the kernel's walk) reaches the
 *   elements after it: the batch does not reuse a value read before the pack (`vocabularyEpoch`). Last, because the
 *   pack stays wired.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './dist.mjs';
import { doc, mount, codeOf, dom, wireDirectives } from './motion-scroll-env.mjs';

const S = "play: 'scroll'";
const VALUES = [
  `{ ${S}, keyframes: { opacity: '0, 1', 'translate-y': '40px, 0px' } }`,
  `{ ${S}, keyframes: { opacity: '0, 1' }, inertia: 0.25 }`,
  `{ ${S}, keyframes: { 'translate-y': '40px, 0px' }, 'transform-inertia': 0.25 }`,
  `{ ${S}, keyframes: { 'rotate-x': '0% 0deg, 100% 45deg' }, perspective: '800' }`,
  `{ ${S}, keyframes: { opacity: '0% 0, 50% 1, 100% 0.5' }, ease: 'ease-in' }`,
  /** A played value reaches kinetics through a keyframe only it plays (a `{ frames }` object), and plays as a transition. */
  `{ play: 0.6, keyframes: { opacity: { frames: '0, 1', ease: 'ease-in' } } }`,
  `{ ${S}, keyframes: { opacity: '0% 0.6, 100% 0.6; [0-560]: 0% 0.1, 100% 0.1' } }`,
  `{ ${S}, keyframes: { opacity: '0% 0, 50% 0.6, 100% 1', blur: '0% 8px, 100% 0px' }, ease: 'ease-out' }`,
];
const COPIES = 4;
/** The play driver, so a played value starts at all; its kinetics-only keyframe then hands it to kinetics. */
const { intersection } = await load('motion/intersection');
wireDirectives([intersection]);
const quote = (value) => value.replace(/"/g, '&quot;');
const nameOf = (el) => el.getAttribute('data-vm-motion');

/** The name each value gets on its own, one batch each. */
const alone = new Map();
for (const value of VALUES) {
  const host = await mount(`<div data-vd-motion="${quote(value)}"></div>`);
  alone.set(value, nameOf(host.firstElementChild));
}

test('the values reach kinetics and get a rule each, alone (the floor every other row reads against)', () => {
  assert.equal(alone.size, VALUES.length);
  for (const [value, name] of alone) assert.match(name ?? '', /^[0-9a-z]{14}$/, `no rule name for ${value}`);
  assert.equal(new Set(alone.values()).size, VALUES.length, 'two values share a name: the rows below could not tell them apart');
});

test('in one batch, every copy of every value carries the name its value gets alone', async () => {
  const markup = Array.from({ length: COPIES }, () => VALUES.map((v) => `<div data-vd-motion="${quote(v)}"></div>`).join('')).join('');
  const host = await mount(markup);
  const els = [...host.querySelectorAll('[data-vd-motion]')];
  assert.equal(els.length, COPIES * VALUES.length);
  for (const el of els) assert.equal(nameOf(el), alone.get(el.getAttribute('data-vd-motion')), el.getAttribute('data-vd-motion'));
  /** The shared records survive what an element does after activation: a resize and a region refresh. */
  dom.window.dispatchEvent(new dom.window.Event('resize'));
  await new Promise((resolve) => setTimeout(resolve, 40));
  for (const el of els) assert.equal(nameOf(el), alone.get(el.getAttribute('data-vd-motion')));
});

test('the same value under two group hosts, in one batch, keeps each group the name it gets alone there', async () => {
  const value = VALUES[1];
  const group = (config) => `<section data-vd-motion-group="${quote(config)}">${`<div data-vd-motion="${quote(value)}"></div>`.repeat(COPIES)}</section>`;
  const one = await mount(group("{ inertia: 0.5 }"));
  const two = await mount(group("{ axis: 'horizontal' }"));
  const expected = [nameOf(one.querySelector('[data-vd-motion]')), nameOf(two.querySelector('[data-vd-motion]'))];
  const both = await mount(group("{ inertia: 0.5 }") + group("{ axis: 'horizontal' }"));
  const [a, b] = [...both.querySelectorAll('section')];
  for (const el of a.querySelectorAll('[data-vd-motion]')) assert.equal(nameOf(el), expected[0]);
  for (const el of b.querySelectorAll('[data-vd-motion]')) assert.equal(nameOf(el), expected[1]);
});

test('a refusal is reported once for every element that shares its value, generated or not', async () => {
  /** Two eases inside `filter`, which one animation entry cannot hold: nothing generates. */
  const none = "{ play: 'scroll', keyframes: { blur: { frames: '8px, 0px', ease: 'ease-in' }, brightness: { frames: '1, 2', ease: 'ease-out' } } }";
  /** Generates, running linear, with the dropped curve named (motion-longhand-split.json). */
  const misaligned = VALUES[7];
  for (const [value, code] of [[none, 'motion-inexpressible'], [misaligned, 'motion-ease-misaligned']]) {
    const host = await mount(`<div data-vd-motion="${quote(value)}"></div>`.repeat(COPIES));
    const count = host.lines.map(codeOf).filter((c) => c === code).length;
    assert.equal(count, COPIES, `${code}: ${JSON.stringify(host.lines)}`);
  }
  assert.ok(doc.body.childElementCount > 0);
});

test('sharing happens: one batch reads the generator\'s field for its first copy of a value, not for every copy', async () => {
  let reads = 0;
  const row = { key: 'memo-probe', category: 'probe', defaultUnit: '', units: [''], initial: 0, get cssProperty() { reads++; return '--memo-probe'; } };
  /** A pack, as host/vocabulary.ts `pack` hands one to the driver: kinetics is wired, so the seam is its registrar. */
  wireDirectives([(seams) => seams.seam('motion-vocabulary').push({ rows: [row] })]);
  const value = "{ play: 'scroll', keyframes: { 'memo-probe': '0, 1' } }";
  const batch = async (n) => {
    const at = reads;
    const host = await mount(`<div data-vd-motion="${quote(value)}"></div>`.repeat(n));
    for (const el of host.querySelectorAll('[data-vd-motion]')) assert.match(nameOf(el) ?? '', /^[0-9a-z]{14}$/, 'CONTROL: the probe value generates');
    return reads - at;
  };
  const one = await batch(1);
  const three = await batch(3);
  assert.ok(one > 0, `CONTROL: generating the value reads the field (read ${one})`);
  /** Each copy after the first adds only what is read outside the generator, which is less than a whole generate. */
  assert.ok((three - one) / 2 < one, `each further copy read the field ${(three - one) / 2} times, the first ${one}: no sharing`);
});

test('a pack wired inside the batch reaches the elements after it, not the value read before it', async () => {
  const { paint } = await load('motion/paint');
  const value = "{ play: 'scroll', keyframes: { opacity: '0, 1', shadow: '0 0 0 #000, 0 8px 24px #0004' } }";
  const element = `<div data-vd-motion="${quote(value)}"></div>`;
  const before = nameOf((await mount(element)).firstElementChild);
  /** A directive whose setup wires paint: on the element between the two, so the kernel's walk runs it between them. */
  let wired = false;
  wireDirectives([(seams) => seams.directive({ name: 'memo-wires-paint', priority: 0, init() {
    if (!wired) { wired = true; wireDirectives([paint]); }
    return { destroy() {} };
  } })]);
  const host = await mount(`${element}<div data-vd-memo-wires-paint></div>${element}`);
  const [first, second] = [...host.querySelectorAll('[data-vd-motion]')];
  const after = nameOf((await mount(element)).firstElementChild);
  assert.ok(wired, 'CONTROL: the wiring directive ran');
  assert.notEqual(before, after, 'CONTROL: paint changes what this value generates');
  assert.equal(nameOf(first), before, 'CONTROL: the first element was read before paint (the walk order this row needs)');
  assert.equal(nameOf(second), after, 'the element after the wiring generated with paint');
});
