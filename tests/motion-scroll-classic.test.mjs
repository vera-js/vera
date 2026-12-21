/**
 * **`scroll` names where the animation begins and ends, and the scrub spreads it across that span**: the retired
 * September motion pack's scroll suite (`directives-motion-scroll`), carried over to the scroll driver
 * (`@verajs/motion/kinetics`, the classic runtime behind the lean host) with every scrub claim unchanged. The values gain
 * `play: 'scroll'`, which is how the lean host picks this driver.
 *
 * **Not carried here, by design**: the pack's threshold-`play` rows (a play runs at a threshold; a play sits at one end;
 * `when` + `play`; `play` with `inertia` refused; `ease` with a play). Under the lean host a numeric `play` is the PLAY
 * driver's (`intersection`), never this one, so those claims belong to the play driver's vocabulary parity.
 *
 * jsdom has no scrolling, so position is expressed by placing elements at different `offsetTop`s against a fixed 768px
 * viewport. Reversal on scroll-back needs real scrolling and belongs to the browser suite.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { isProduction } from './dist.mjs';
import { at, doc, progressOf, rejections, routed, settled, wiring } from './motion-scroll-env.mjs';

const K = "keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll'";

const animating = (el) => /^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? '');
const opacity = (el) => {
  const v = progressOf(el);
  return Number.isFinite(v) ? String(Math.min(1, Math.max(0, v))) : undefined;
};

test('CONTROL: the wiring printed nothing, and a scroll element is taken by the classic runtime', async () => {
  assert.deepEqual(wiring, [], `${wiring}`);
  const el = await at(`{ ${K} }`);
  assert.ok(animating(el), `classic marks it with its 14-character hash: ${el.getAttribute('data-vm-motion')}`);
  assert.ok(Number.isFinite(progressOf(el)), 'and seeks it by the progress variable');
  assert.deepEqual(rejections(el), [], 'with nothing refused');
});

test('the long form of scroll reproduces the defaults exactly', async () => {
  const written = await at(`{ ${K}, scroll: 'top bottom, bottom top' }`);
  const omitted = await at(`{ ${K} }`);

  assert.ok(opacity(omitted) !== undefined, 'the control: the default range animated at all');
  assert.equal(opacity(written), opacity(omitted),
    "'start bottom' → 'end start' IS the default — spelling it out must change nothing");
});

test('one half sets the first end and leaves the second at its default', async () => {
  const one = await at(`{ ${K}, scroll: '70%' }`);
  const none = await at(`{ ${K} }`);

  assert.ok(opacity(one) !== undefined && opacity(none) !== undefined, 'control: both animated');
  assert.notEqual(opacity(one), opacity(none), 'the given half moved the range');
});

test('when GATES a scrub rather than replacing the driver', async () => {
  const closed = await at(`{ ${K}, when: '.on' }`, 400);
  const open = doc.createElement('div');
  open.className = 'on';
  open.setAttribute('data-vd-motion', `{ ${K}, when: '.on' }`);
  Object.defineProperty(open, 'offsetTop', { value: 400, configurable: true });
  Object.defineProperty(open, 'offsetHeight', { value: 200, configurable: true });
  doc.body.appendChild(open);
  await settled();
  await new Promise((r) => setTimeout(r, 25));

  assert.equal(opacity(closed), '0', 'not matching: resting at the authored start');
  /** A match resumes the ordinary scrub, so a matching element here sits BETWEEN the ends: "not 0" would pass a jump too. */
  const live = Number(opacity(open));
  assert.ok(live > 0 && live < 1, `matching: scrubbing with the page (${live}), not jumped to the end`);
});

test('ease composes with a gate: zero refusals', async () => {
  const gated = rejections(await at(`{ ${K}, when: '.x', ease: 'ease-in' }`));
  assert.equal(gated.length, 0, `${gated.map((r) => r.line)}`);
});

test('keyframe positions are 0-100, like CSS keyframes', async () => {
  const over = rejections(await at(`{ keyframes: { opacity: '0% 0, 120% 1' }, play: 'scroll' }`));
  assert.ok(over.some((r) => r.code === 'motion-bad-position'), `${over.map((r) => r.line)}`);

  const fine = await at(`{ keyframes: { opacity: '0% 0, 100% 0.8' }, play: 'scroll' }`);
  assert.ok(animating(fine), 'CONTROL: an in-range value still animates');
});

test('scroll refuses a space where a comma belongs — because the space already means something', async () => {
  /** `'70% 50%'` is a legal SINGLE alignment: "the point 70% down the element, at 50% of the viewport". */
  const single = await at(`{ ${K}, scroll: '70% 50%' }`);
  assert.ok(!rejections(single).some((r) => r.code === 'motion-setting-range'),
    'accepted as one alignment with a fractional edge');

  const tooMany = rejections(await at(`{ ${K}, scroll: '10%, 20%, 30%' }`));
  assert.ok(tooMany.some((r) => r.code === 'motion-setting-range'), `three halves is not a range: ${tooMany.map((r) => r.line)}`);
});

test('progress renames the variable — one write serves the animation AND the author', async () => {
  const named = await at(`{ ${K}, progress: '--p' }`);
  const unnamed = await at(`{ ${K} }`);

  const value = Number(named.style.getPropertyValue('--p'));
  assert.ok(Number.isFinite(value) && value > 0 && value < 1, `the author's name carries the number (${value})`);
  assert.equal(named.style.getPropertyValue('--vm-p'), '', 'ONE write: the default name is not also written');
  assert.ok(Number.isFinite(progressOf(unnamed)), 'unnamed elements ride the default name');
});

test('progress refuses a name that is not a custom property', async () => {
  const el = await at(`{ ${K}, progress: 'p' }`);
  assert.ok(rejections(el).length > 0, 'a bare word would reach setProperty and be silently dropped by the CSSOM');
  /** The refusal drops the SETTING, never the animation. */
  assert.ok(animating(el), 'the animation itself proceeds');
  assert.ok(Number.isFinite(progressOf(el)), 'on the default variable');
});

test('teardown removes the progress property', async () => {
  const el = await at(`{ ${K}, progress: '--p' }`);
  assert.notEqual(el.style.getPropertyValue('--p'), '', 'control: it was written');

  el.remove();
  await settled();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(el.style.getPropertyValue('--p'), '', 'a stale number reads as a bar frozen part-way rather than as nothing');
});

test('an all-bare list is a sequence spread evenly — the from→to trap is now the SPELLING', async () => {
  const el = await at(`{ keyframes: { rotate: '0deg, 360deg' }, play: 'scroll' }`);
  assert.deepEqual(rejections(el).filter((r) => r.code === 'motion-duplicate-position'), [],
    'a two-value bare list is from→to, not a contradiction');
  assert.ok(animating(el), 'and it resolves');
});

test('duplicate positions are still a refusal when a position is written TWICE', async () => {
  const el = await at(`{ keyframes: { translate-y: '50% 10px, 50% 40px, 100% 0px' }, play: 'scroll' }`);
  const reasons = rejections(el);
  assert.ok(reasons.some((r) => r.code === 'motion-duplicate-position'), 'a contradiction, not an omission');
  if (!isProduction) {
    assert.ok(reasons.some((r) => /50%/.test(r.line)), 'names the position');
    assert.ok(reasons.some((r) => /written twice/.test(r.line)), 'names the repeat cause');
  }

  const mixed = await at(`{ keyframes: { opacity: '50% .5, 1, 0' }, play: 'scroll' }`);
  const mixedReasons = rejections(mixed);
  assert.ok(mixedReasons.some((r) => r.code === 'motion-duplicate-position'), 'still refused');
  if (!isProduction) {
    assert.ok(mixedReasons.some((r) => /positionless stop/.test(r.line)), 'names the mixing cause');
  }
  assert.ok(animating(el), 'the value still resolves — last writer wins, like the band merge');
});

test('bare keywords, ratified narrow: a closed-vocabulary word needs no quotes; everything else does', async () => {
  const bare = await at(`{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', ease: ease-in-out }`);
  assert.equal(rejections(bare).length, 0, `ease-in-out unquoted reads as the keyword: ${rejections(bare).map((r) => r.line)}`);

  const junk = await at(`{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', ease: wobbly }`);
  assert.ok(rejections(junk).some((r) => r.code === 'motion-setting-easing' || r.code === 'motion-setting-not-plain'),
    'an unknown bare word is refused, never guessed');
});

test('the host neither compiles nor key-checks a scroll element: no host line for a scroll key on it', async () => {
  const el = await at(`{ ${K}, inertia: 0.2, pin: true }`);
  assert.deepEqual(rejections(el).filter((r) => /motion-key-other-driver|motion-scroll-not-yet|motion-needs-kinetics|motion-held-for-kinetics/.test(r.code ?? '')), [],
    `${rejections(el).map((r) => r.line)}`);
  assert.ok(animating(el), 'CONTROL: the element runs');
});

/** CONTROL: every element above reached kinetics through the env's routing drivers, so no row passed off the runtime. */
test('the suite reached kinetics: the routing drivers handed elements to it', () => {
  assert.ok(routed.count > 0, `CONTROL: ${routed.count} hand-offs`);
});
