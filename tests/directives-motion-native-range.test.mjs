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
const { parseMotion, generateSimple } = await load('motion');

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
   * **A reversed range still refuses BY ABSENCE — but the shape had to change, and that is the
   * point of this comment.** `'0%, 100%'` used to test this and no longer can: the grammar refuses
   * a statically reversed pair outright now, so the setting never reaches the mapper at all.
   *
   * `'bottom top, top bottom'` names two DIFFERENT edges, so its direction depends on the element
   * against the viewport and the grammar leaves it alone — which is exactly what keeps this path
   * reachable. If this ever starts returning a range, tier N is ordering a range CSS cannot play.
   */
  assert.equal(rangeFor("scroll: 'bottom top, top bottom'"), null, 'reversed refuses by absence');
  /**
   * And the shape the grammar now takes instead: a REFUSED `scroll` is dropped, so the element
   * falls back to the default window rather than losing its animation. Only the malformed setting
   * is penalised — pinned here because "refused" and "reversed" reaching the same `null` would hide
   * which layer acted.
   */
  assert.equal(rangeFor("scroll: '0%, 100%'"), 'cover 0% cover 100%',
    'a grammar-refused range falls back to the default window, not to tier C');
  assert.equal(rangeFor("scroll: '50%', anchor: 'self'"), null, 'anchor keeps tier C (v1 gate; self is native-mappable someday)');
});
