/**
 * **The `scroll` range grammar** (`'top 80%, bottom 20%'`): one or two alignments, each an edge of the element and a
 * place in the viewport. In a module of its own, read by `schema.ts` (the `scroll` key) and by `./scroll-css` (which
 * vets a range and resolves it to `animation-range`), so the CSS driver's bundle carries this grammar without the
 * setting table: measured 2026-12-20, `schema.ts` was 1,410 of the driver's 2,916 B gz when it imported from there.
 */
import { cssNumber, format } from './css-number.js';

/**
 * **Edges are fractions along the SCROLL AXIS, not compass directions.** `0` is the leading edge —
 * the top when the page scrolls down, the left when it scrolls sideways — and `1` the trailing one.
 * The words are aliases for those two numbers, so `left`/`right` and `top`/`bottom` are the same
 * pair said two ways and a horizontal page reads naturally without the runtime learning a second
 * vocabulary. `start`/`end` are the axis-neutral spelling for anyone writing both.
 */
const EDGES: Record<string, number> = {
  top: 0, left: 0, start: 0,
  center: 0.5, middle: 0.5,
  bottom: 1, right: 1, end: 1,
};

/**
 * **NO PROTOTYPE.** `token in EDGES` is true for every `Object.prototype` member, so
 * `scroll: 'constructor'` read an inherited FUNCTION as an edge. It refused anyway — `Number.isFinite`
 * rejects a function — so this was correct BY ACCIDENT, by a coincidence of types rather than by
 * design, and a number-like member added to that prototype would have made it wrong silently.
 */
Object.setPrototypeOf(EDGES, null);

/** Which axis a word commits to, so a mixed pair can be refused rather than silently meaning something. */
const AXIS: Record<string, 'block' | 'inline'> = {
  top: 'block', bottom: 'block', left: 'inline', right: 'inline',
};

/** No prototype, for the reason `EDGES` gives: `AXIS[token]` answered for inherited members too. */
Object.setPrototypeOf(AXIS, null);

/**
 * One half of an alignment: a word, a percentage, or a bare fraction — the same rule both sides.
 *
 * **Formatted FIRST, then range-checked on the formatted value**, so what is stored always survives
 * a re-parse. Checking the raw value first would accept `3.0004` and store `3` (harmless) but also
 * accept `3.0006` and store `3.001` — a value outside the very cap it had just passed, which the
 * grammar would refuse if it were read back. Idempotence beats matching the author's literal text.
 *
 * Rounding here is also what removes the float noise the corpus used to pin: `33.3%` is `0.333`
 * rather than `0.33299999999999996`, and `0.00001` is `0` rather than the exponent form `1e-7`.
 */
const place = (token: string): string | null => {
  /**
   * **A BLANK TOKEN IS NOT ZERO.** `Number('')` is `0`, so without this `scroll: ''` means "the
   * leading edge at the very top of the viewport" — a real range nobody wrote and nobody can read
   * off the attribute. It reaches here from an empty value, from whitespace, and from an empty half
   * on either side of the comma: `'top 80%,'` would silently end at the viewport top.
   *
   * That last shape is why this guard is load-bearing rather than cosmetic. `','` and `'top,'`
   * happen to be caught by the reversed-pair rule below, but only by coincidence — they produce
   * equal edges with a non-decreasing second place. `'top 80%,'` produces a FORWARD span, so the
   * reversed-pair rule allows it, and only refusing blank catches it.
   */
  if (!token) return null;
  /** Plain branches rather than an inline closure: hot-path rule, no closure even on a cold branch. */
  const percent = token.endsWith('%');
  const parsed = /*@__NOINLINE__*/ cssNumber(percent ? token.slice(0, -1) : token);
  const asNumber = parsed !== null && percent ? parsed / 100 : parsed;
  const raw = token in EDGES ? EDGES[token]! : asNumber;
  if (raw === null || !Number.isFinite(raw)) return null;
  const rounded = /*@__NOINLINE__*/ format(raw);
  const value = Number(rounded);
  return value >= -3 && value <= 3 ? rounded : null;
};

/**
 * `"<edge> <viewport position>"` → `"<edgeFraction> <viewportFraction>"`.
 *
 * **Both halves take the same vocabulary**, which is the point: `top 60%` and `top center` and
 * `25% 60%` all read, and nobody has to remember that one side accepts words and the other numbers.
 * The edge is a fraction of the ELEMENT (0 its leading edge, 1 its trailing one); the second is a
 * fraction of the VIEWPORT. Out-of-range on either side is allowed to ±3, so a range can begin
 * before the element is anywhere near the screen.
 *
 * **One token is the shorthand, and it means the LEADING edge** — `'70%'` is `'start 70%'`. It is
 * the form to reach for when the range should be a fixed slice of the screen rather than scaled to
 * the element: `start: '70%', end: '50%'` runs over 40% of a viewport whatever the element's height,
 * where the defaults (`start bottom` → `end start`) run across the element's own transit and so
 * stretch with it. Deliberately the leading edge rather than literally `top`, so the shorthand
 * carries no axis and reads the same on a sideways page.
 */
export const parseAlignment = (raw: string): string | null => {
  const parts = raw.trim().toLowerCase().split(/\s+/);
  if (parts.length === 1) {
    const only = place(parts[0]!);
    return only === null ? null : `0 ${only}`;
  }
  if (parts.length !== 2) return null;
  const edge = place(parts[0]!);
  const viewport = place(parts[1]!);
  if (edge === null || viewport === null) return null;
  /**
   * **An alignment may not mix axes.** `top` and `left` are the same number — the leading edge — so
   * `top 50%` beside `right 0%` is accepted by arithmetic while meaning nothing anyone intended.
   * The words are the only place the axis is ever stated, so a word is the only thing that can be
   * checked; refusing turns a silent misreading into a sentence.
   *
   * **The same rule holds ACROSS a range's two halves**, which this function cannot see — a range
   * spanning a block axis at one end and an inline axis at the other is the identical mistake, and
   * an element scrolls on one axis. `parseScrollRange` applies `axisMixed` to the whole value for
   * that reason; this check stays because a single alignment is also reachable on its own.
   */
  if (axisMixed(parts)) return null;
  return `${edge} ${viewport}`;
};

/**
 * Do these tokens commit to two different axes? Axis-neutral words (`start`, `end`, `center`,
 * `middle`) and every number commit to nothing, so they mix with either — only `top`/`bottom` and
 * `left`/`right` state an axis at all.
 */
const axisMixed = (tokens: readonly string[]): boolean => {
  const axes = new Set(tokens.map((token) => AXIS[token]).filter(Boolean));
  return axes.size > 1;
};

/**
 * `scroll`'s value: one or two alignments, comma-separated.
 *
 * Returned as the two halves joined by `,` so the runtime splits once and hands each to the same
 * resolver `start`/`end` used — the storage is a normalized string because a setting's value is
 * `string | number | boolean` and a pair has nowhere else to live.
 *
 * **A comma is required between the halves, and a space is not a second spelling of it** — because
 * `'70% 50%'` is already a legal SINGLE alignment: both halves of an alignment take a percentage, so
 * that reads as "the point 70% down the element, at 50% of the viewport". Nothing is ambiguous; two
 * different valid things are being distinguished, and the comma is what picks the pair. Which is
 * also why this cannot be relaxed later: accepting a space would take a working spelling away.
 *
 * One half is legal and means the first end only — the second falls back to its default. There is
 * deliberately no empty-slot spelling for the reverse (`', 50%'`): it differs from `'50%, '` by one
 * character, they mean opposite things, and neither looks wrong. Write the default out.
 */
export const parseScrollRange = (raw: string): string | null => {
  const halves = raw.split(',');
  if (halves.length > 2) return null;
  const parsed = halves.map((half) => parseAlignment(half));
  if (parsed.some((one) => one === null)) return null;
  /**
   * **The axis is checked across the WHOLE range, not per half.** `'top 50%, right 0%'` mixes a
   * block axis with an inline one — the same mistake the per-alignment check refuses, split over a
   * comma so that check cannot see it. An element scrolls on one axis; a range that names both
   * cannot be what anyone meant.
   */
  if (axisMixed(raw.toLowerCase().split(/[\s,]+/))) return null;
  if (parsed.length === 2 && reversed(parsed[0]!, parsed[1]!)) return null;
  return parsed.join(',');
};

/**
 * **A pair that can only ever scrub BACKWARDS, refused — and the refusable set is exactly the
 * geometry-free one, no wider and no narrower.**
 *
 * The runtime resolves each end to `anchorStart + edge × anchorSize − place × viewport`, so a range
 * from `e₁ p₁` to `e₂ p₂` spans
 *
 *     (e₂ − e₁) × anchorSize − (p₂ − p₁) × viewport,      anchorSize ≥ 0,  viewport > 0
 *
 * That is ≤ 0 for EVERY geometry exactly when `e₂ ≤ e₁ && p₂ ≥ p₁`, and the proof runs both ways:
 *
 *   - both conditions ⇒ always backwards: `(e₂ − e₁) × anchorSize ≤ 0 ≤ (p₂ − p₁) × viewport`.
 *   - `e₂ > e₁` ⇒ NOT always: a large enough anchor makes the first term dominate and the span
 *     positive.
 *   - `p₂ < p₁` ⇒ NOT always: a zero-size anchor leaves `−(p₂ − p₁) × viewport`, which is positive.
 *
 * So anything outside that set is forward for SOME element, and refusing it would refuse a correct
 * animation on a size nobody has measured. Those pass and the runtime decides —
 * `'top 20%, bottom 80%'` is backwards on a small element and forward on a tall one, which is the
 * only honest "leave it alone".
 *
 * `'top, bottom'` is the case that motivated this: it reads as "cover" and parses to `0 0,0 1`, a
 * span of −800px on a 300px element in an 800px viewport — the scrub ran backwards as the page went
 * down, and nothing in either engine noticed for months. The real cover spelling is
 * `'top bottom, bottom top'` (`0 1,1 0`), where the edge moves LATER while the screen position moves
 * EARLIER, so it is forward for every element.
 *
 * **Equal is refused too** (`>=`, not `>`): `'50%, 50%'` is a zero span, so progress is pinned at 0
 * and the element exits on its own entrance line. It is not backwards, but it is not a range.
 *
 * **An earlier edge counts, not only an equal one.** `'bottom top, top bottom'` (`1 0,0 1`) and
 * `'bottom 50%, top 50%'` (`1 0.5,0 0.5`) are backwards at every geometry — measured at anchor sizes
 * 0, 300 and 5000 against 800px and 100px viewports — and an equal-edges-only test lets both
 * through.
 */
const reversed = (first: string, second: string): boolean => {
  const [firstEdge, firstPlace] = first.split(' ').map(Number) as [number, number];
  const [secondEdge, secondPlace] = second.split(' ').map(Number) as [number, number];
  return secondEdge <= firstEdge && secondPlace >= firstPlace;
};
