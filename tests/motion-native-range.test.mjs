/**
 * Tier N for custom ranges — the static mapping from `scroll` alignments to `animation-range`.
 * Family math pinned shape by shape, and the refusals BY ABSENCE (no #n rule = tier C keeps the
 * element, which is the always-correct floor).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<body><div id="x">r</div></body>');
const { parseMotion, writePath: { generateSimple } } = await load('motion/internal');

const rangeFor = (extra) => {
  const parsed = parseMotion(dom.window.document.getElementById('x'),
    `{ keyframes: { opacity: '0% 0, 100% 1' }${extra ? ', ' + extra : ''} }`,
    { rejected: [], dropped: [], windowSize: { width: 900, height: 800 } });
  const generated = generateSimple(parsed);
  const match = generated?.nativeRule.match(/animation-range: ([^;]*);/);
  return match ? match[1].split(',')[0].trim() : null;
};

test('the mapping table, shape by shape', () => {
  assert.equal(rangeFor(''), 'cover 0% cover 100%', 'default window');
  assert.equal(rangeFor("scroll: '100%, 0%'"), 'cover 0% cover 100vh', 'the canonical pair');
  assert.equal(rangeFor("scroll: '70%'"), 'cover 30vh cover 100%', 'one viewport line');
  assert.equal(rangeFor("scroll: '80%, 30%'"), 'cover 20vh cover 70vh', 'two lines, ordered');
  /**
   * **THE REACHABLE `null` IS THE MIXED-FAMILY ARM, and which shape reaches it is not obvious.**
   *
   * No same-family reversed pair can get here any more, because the grammar refuses every range
   * that is backwards at all geometries (`e₂ ≤ e₁ && p₂ ≥ p₁`) and both families sit inside that
   * set: the pct family has `e = 1 − p`, so `e₂ < e₁` implies `p₂ > p₁`; the vh family is edge `0`
   * on both halves, so its reversal is an equal-edge one. Anything left is forward for SOME element
   * and the grammar lets it through.
   *
   * `'center center, 30%'` is what remains: `0.5 0.5,0 0.3` is forward on a tall element, so it
   * parses — and it is a pct point beside a vh point, which cannot be ORDERED statically (percent
   * against viewport-height), so tier N declines and the element keeps tier C. If this ever returns
   * a range, tier N is ordering across families it cannot compare.
   */
  assert.equal(rangeFor("scroll: 'center center, 30%'"), null,
    'mixed families cannot be ordered statically, so tier N declines');
  /**
   * And the shape the grammar now takes instead: a REFUSED `scroll` is dropped, so the element
   * falls back to the default window rather than losing its animation. Only the malformed setting
   * is penalized — pinned here because "refused" and "reversed" reaching the same `null` would hide
   * which layer acted.
   */
  assert.equal(rangeFor("scroll: '0%, 100%'"), 'cover 0% cover 100%',
    'a grammar-refused range falls back to the default window, not to tier C');
  assert.equal(rangeFor("scroll: '50%', anchor: 'self'"), null, 'anchor keeps tier C (v1 gate; self is native-mappable someday)');
});
