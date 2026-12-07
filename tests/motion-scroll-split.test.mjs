/**
 * **`split` on the scroll driver** (`@verajs/motion/split`): the retired motion pack's split rows
 * (`directives-motion-vocabulary`), carried over with their claims unchanged. Every value says `play: 'scroll'`, so the
 * pieces are scroll elements, scrubbed by the classic runtime.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { isProduction, load } from './dist.mjs';
import { capture, mount as place, rejections, settled, wireDirectives } from './motion-scroll-env.mjs';

const { split } = await load('motion/split');
const late = await capture(() => wireDirectives([split]));
const mount = (html) => place(html);

test('CONTROL: wiring split after the host and driver printed nothing', () => {
  assert.deepEqual(late.lines, [], `${late.lines}`);
});

test('split by words: pieces inherit the motion minus stagger, the sentence survives hidden', async () => {
  const host = await mount(
    `<p data-vd-split="words" data-vd-motion="{ play: 'scroll', keyframes: { opacity: '0% 0, 100% 1' }, stagger: '10%' }">quick brown fox</p>`);
  const p = host.querySelector('p');
  const pieces = [...p.querySelectorAll('[data-vd-motion]')];
  assert.equal(pieces.length, 3, 'three words, three pieces');
  for (const piece of pieces) {
    assert.equal(piece.getAttribute('aria-hidden'), 'true');
    assert.match(piece.getAttribute('data-vd-motion'), /opacity/, 'the animation traveled');
    assert.doesNotMatch(piece.getAttribute('data-vd-motion'), /stagger/, 'the stagger stayed on the host');
    /** Pieces inherit the host's STAGGER offset, and stagger gates to the old path until
     *  stage 5 — so the old inline surface is the correct instrument here, on purpose. */
    /** Staggered pieces GENERATE since 8a — the surface is the marker (jsdom evaluates no CSS
     *  animation), and every piece shares one identity because the offset is a per-element var. */
    assert.match(piece.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'each piece rides the generated path');
  }
  /**
   * THE CASCADE, observed on the 8a surface: the offset is a per-element VAR now, so "the pieces
   * sit at different points" is the offsets differing — index x 10% — while every piece shares
   * one rule identity. Value-level truth (computed filter differing per piece) is the browser
   * parity suite's claim since the flip.
   */
  const offsets = pieces.map((piece) => piece.style.getPropertyValue('--vm-so'));
  assert.equal(new Set(offsets).size, pieces.length,
    `each piece carries its own offset: ${offsets.join(' | ')}`);
  assert.equal(new Set(pieces.map((piece) => piece.getAttribute('data-vm-motion'))).size, 1,
    'while all pieces share ONE rule identity — the var is what varies');
  assert.match(p.textContent, /quick brown fox/, 'the readable sentence survives');
  const copy = [...p.querySelectorAll('span')].find((span) => !span.hasAttribute('aria-hidden'));
  assert.ok(copy && /quick brown fox/.test(copy.textContent), 'as the visually-hidden copy');
  host.remove();
  await settled();
});

test('split refuses nested markup and comments by name, and leaves the text alone', async () => {
  const host = await mount(
    `<p id="m" data-vd-split="words" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll' }">has <strong>bold</strong></p>
     <p id="c" data-vd-split="chars" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll' }">has <!-- anchor --> comment</p>`);
  /** Two codes, not one with the word as an argument: the word WAS the prose, so passing it kept
   *  the strings in the production bundle the diagnostics table exists to empty. */
  for (const [id, kind, code] of [['m', 'nested markup', 'split-has-markup'], ['c', 'comments', 'split-has-comments']]) {
    const p = host.querySelector(`#${id}`);
    const reasons = rejections(p);
    assert.ok(reasons.some((r) => r.code === code), `${id} refused`);
    if (!isProduction) assert.ok(reasons.some((r) => r.line.includes(kind)), `named ${kind}`);
    assert.equal(p.querySelectorAll('span').length, 0, 'nothing was rewritten');
  }
  host.remove();
  await settled();
});

test('split teardown puts the original text back exactly', async () => {
  const host = await mount(
    `<p data-vd-split="chars" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll' }">abc</p>`);
  const p = host.querySelector('p');
  assert.ok(p.querySelectorAll('[data-vd-motion]').length >= 3, 'split happened');
  p.removeAttribute('data-vd-split');
  await settled();
  assert.equal(p.textContent, 'abc', 'the engine teardown restored the sentence');
  host.remove();
  await settled();
});

test('a split container does not animate as a block — its value is the template', async () => {
  const host = await mount(
    `<p data-vd-split="words" data-vd-motion="{ play: 'scroll', keyframes: { opacity: '0% 0, 100% 1' } }">one two</p>`);
  const p = host.querySelector('p');
  assert.equal(p.style.filter, '', 'the container itself carries no animation style');
  host.remove();
  await settled();
});

