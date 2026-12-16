/**
 * **Where an element rests under reduced motion** (a visitor's `prefers-reduced-motion: reduce`, while the page follows
 * it): one point of its animation, painted and never moved. The rule is shared with the PHP twin, so both functions are
 * the spec's arithmetic, not an approximation of it.
 *
 * A scrub rests where it would be with the element CENTERED in the viewport. A range end `e p` (e a fraction of the
 * element, p of the viewport) resolves to `T + e·S − p·V`, and the centering scroll position is `T + S/2 − V/2`, so:
 *
 *     N = (½ − e₁)·S − (½ − p₁)·V        (centering position − range start)
 *     D = (e₂ − e₁)·S − (p₂ − p₁)·V      (range size)
 *     rest = clamp(N / D, 0, 1)
 *
 * Some ranges rest at the same value for EVERY geometry, which is what lets the server paint that rest before any layout:
 * the default range (½), any pair whose N is proportional to its D (a·d = b·c below: rest a/c), and ranges that end before (1) or begin after
 * (0) the centering position. `staticRest` decides it exactly, not from a list of classes; checked against a brute-force
 * sweep that knows no cases (20,280 forward pairs, 7,519 constant, no mismatch; the earlier three-class rule was wrong
 * on 427 of them).
 */

/** The measured rest: the centering scroll position read against the element's resolved range. A zero-size range is a
 *  step, 1 once the centering position reaches it. */
export const centeredRest = (start: number, size: number, viewport: number, rangeStart: number, rangeSize: number): number => {
  const centered = start + size / 2 - viewport / 2;
  if (rangeSize === 0) return centered >= rangeStart ? 1 : 0;
  const p = (centered - rangeStart) / rangeSize;
  /** `<= 0`, not `< 0`: a zero numerator over a negative size is −0, which is not the 0 the spec writes. */
  return p <= 0 ? 0 : p > 1 ? 1 : p;
};

/** `<= 0` normalizes −0 (b = 0 over a negative d) to the spec's 0. */
const clamp01 = (x: number): number => (x <= 0 ? 0 : x > 1 ? 1 : x);

/**
 * The rest with no geometry: the server's first paint, and the page with scripting off. A `hold` wins (the parser has already
 * normalized it to a number: `'start'` 0, `'end'` 1, `'0.3'` 0.3); a play or a range
 * measured on another element (`anchor` other than `self`) rests at 1, the end, like a transition. A scrub rests at the
 * one value its centered rest takes for EVERY geometry, when there is one, else at 1.
 *
 * Exact, not a list of classes: with t = S/V, a = ½ − e₁, b = ½ − p₁, c = e₂ − e₁, d = p₂ − p₁,
 * the centered rest is clamp((a·t − b) / (c·t − d)), a Möbius function of t, monotone on the interval of t ≥ 0 where the
 * range runs forward (c·t − d > 0; the pole is outside it). So it is constant iff its clamped values at that interval's
 * two ends agree. An end where the range size reaches 0 reads 1 or 0 by the sign of the numerator there (its ratio's
 * limit is ±∞), or the far ratio when the numerator is 0 too. The parser refuses the always-backwards pairs, so
 * c ≤ 0 implies d < 0. Equal within 1e-9. `scroll` arrives normalized as `"e p,e p"` (either half may be absent).
 */
export const staticRest = (settings: Readonly<Record<string, string | number | boolean>>): number => {
  const hold = settings['hold'];
  if (typeof hold === 'number') return hold;
  if (typeof settings['play'] === 'number') return 1;
  const anchor = settings['anchor'];
  if (typeof anchor === 'string' && anchor !== '' && anchor !== 'self') return 1;
  const raw = typeof settings['scroll'] === 'string' ? settings['scroll'] : '';
  /** The default range, (0, 1) to (1, 0): a = ½, b = −½, c = 1, d = −1, so the rest is (t/2 + ½)/(t + 1) = ½ at every
   *  t. Said at once: it is the typical scrub, and the server reads this for every element it renders. */
  if (raw === '') return 0.5;
  const [first, second] = raw.split(',');
  const [e1 = 0, p1 = 1] = first ? first.split(' ').map(Number) : [];
  const [e2 = 1, p2 = 0] = second ? second.split(' ').map(Number) : [];
  const a = 0.5 - e1, b = 0.5 - p1, c = e2 - e1, d = p2 - p1;
  /** The numerator at the pole t = d/c is (a·d − b·c)/c: its sign is the cross product's times c's. Zero within 1e-12
   *  is the proportional case (numerator and size reach 0 together; the ratio is a/c throughout). */
  const cross = a * d - b * c;
  const atPole = (otherwise: number): number => (Math.abs(cross) <= 1e-12 ? otherwise : (cross > 0) === (c > 0) ? 1 : 0);
  let lo: number, hi: number;
  if (c > 0) {
    /** Forward for t > d/c; the far end is t → ∞, ratio a/c. */
    hi = clamp01(a / c);
    lo = d > 0 ? atPole(hi) : d < 0 ? clamp01(b / d) : Math.abs(b) <= 1e-12 ? hi : b < 0 ? 1 : 0;
  } else {
    /** d < 0: forward from t = 0 (ratio b/d) to t → ∞ (c = 0, the sign of a decides) or to the pole (c < 0). */
    lo = clamp01(b / d);
    hi = c === 0 ? (Math.abs(a) <= 1e-12 ? lo : a > 0 ? 1 : 0) : atPole(clamp01(a / c));
  }
  return Math.abs(lo - hi) <= 1e-9 ? lo : 1;
};

/** The per-element rest, written inline (client: the measured rest; server: `staticRest` when it is not 1). */
export const REST_PROPERTY = '--vm-rest';

/**
 * **The seek rest's declarations**, under reduced motion: every animation of the element paused at its rest progress.
 * Seeked animations run over a 1 s seek space (`generate.ts`), so a delay of −rest seconds on a paused 1 s animation is
 * progress `rest`, and `both` fill paints the end at −1 s. Each longhand takes ONE value, which CSS repeats across the
 * element's animation list, so this needs no group count and no variable names. It overrides the native tier's
 * timeline, and an authored iteration count or alternate direction, which would land −1 s on a second iteration's
 * start or reverse it. Shared by the client's tails, the inline assembly and the server's copy, so the three cannot
 * drift.
 */
export const SEEK_REST = 'animation-timeline: auto; animation-duration: 1s; animation-play-state: paused; '
  + 'animation-iteration-count: 1; animation-direction: normal; '
  + `animation-delay: calc(var(${REST_PROPERTY}, 1) * -1s);`;
