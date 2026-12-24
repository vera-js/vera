/**
 * **`scroll` — the native scrub driver** (`play: 'scroll'`) for the lean host: an element's keyframes follow its pass
 * through the viewport on the platform's own scroll-driven animation (`animation-timeline: view()`), with no script
 * per frame and no runtime of its own. The host compiles the element as it compiles a played one; this driver writes
 * one `@keyframes` per animated property, and one rule that runs them on the element's view timeline.
 *
 * **No script fallback, by design.** Where an engine has no scroll-driven animations, the `@supports` block is skipped
 * and the element shows its FINISHED state (its last keyframe): the content is always shown, it only does not move.
 * Chromium 159, Firefox 159 and WebKit 27 all run view timelines (browser ledger, 2026-12-19). Pages that need the scrub
 * on older engines wire `scroll`, the full driver, instead. Under reduced motion it rests where its `hold` says
 * (see `rules`).
 *
 * **What it takes**: the host's keyframes, `ease` (linear unless named, as every scrub) and `hold` (`'start'`, `'end'` or
 * a progress from 0 to 1) and a `scroll` range in the full driver's grammar (`'top 80%, bottom 20%'`, read by its own
 * parser), run as an `animation-range` on `cover`. The keys only the full driver reads (`anchor`, `pin`, inertia,
 * `progress`) and the played element's own (`when`, `run-once`, a stagger) are refused, named, in development: they
 * would be silently dropped otherwise.
 *
 * ```js
 * wireDirectives([motionHost, scroll]);
 * ```
 */
import { mediaBlock, unforced, writeKeyframes } from './deliver.js';
import { staticRest } from '../rest.js';
import { parseScrollRange } from '../scroll-range.js';
import { cssNumber } from '../css-number.js';
import type { MotionCompiled, MotionDeclaration, MotionDelivery, MotionDriver, MotionKernelSeams, MotionWrite } from '../types.js';
import { needsKernel } from './kernel.js';

/** The keys only kinetics plays on a scrub (`MotionDriver.needs`); the host hands such an element to kinetics when it is wired. */
const KINETIC = ['anchor', 'pin', 'inertia', 'inertia-ease', 'transform-inertia', 'filter-inertia', 'progress', 'when', 'run-once', 'stagger', 'function', 'path-selector', 'path-rotate'];

/** Of those, the keys that move where the element is: without kinetics the element is held, never played elsewhere. */
const HELD = ['anchor', 'pin'];

/** A played value that reaches this kind (two `scroll` halves, an anchor, an alignment: a trigger the play driver cannot
 *  express) is kinetics' play block, never a scrub; then the first key only kinetics plays. */
const needs = (parsed: Record<string, string>): string | undefined =>
  unquote(parsed['play'] ?? '') !== 'scroll' ? 'play' : KINETIC.find((key) => parsed[key] !== undefined);

/** Reached only without kinetics (the host hands it the element otherwise): CSS plays what it can, pin and anchor wait. */
const accepts = (parsed: Record<string, string>, problem: (code: string, args: readonly string[]) => void): boolean => {
  /** Scrubbed, a played value would move by the scroll instead of playing: it waits for kinetics. */
  if (unquote(parsed['play'] ?? '') !== 'scroll') {
    if (__DEV__) problem('motion-held-for-kinetics', ['play']);
    return false;
  }
  for (const key of KINETIC) {
    if (parsed[key] === undefined) continue;
    if (HELD.includes(key)) {
      if (__DEV__) problem('motion-held-for-kinetics', [key]);
      return false;
    }
    if (__DEV__) problem('motion-needs-kinetics', [key]);
  }
  /** A range in the full driver's own grammar, read by its own parser, so the two drivers accept the same values. */
  if (parsed['scroll'] !== undefined && parseScrollRange(unquote(parsed['scroll'])) === null) {
    problem('motion-setting-range', ['scroll']);
    return false;
  }
  return true;
};

const unquote = (raw: string): string => {
  const t = raw.trim();
  return (t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"')) ? t.slice(1, -1) : t;
};

/** A fraction as a CSS percentage, to two decimals. */
const pct = (n: number): string => `${Math.round(n * 1e4) / 100}%`;

/**
 * **A range as a view timeline and its two ends, with no viewport unit.** The full driver places an end where the
 * element's edge `e` (a fraction of its size) meets the viewport line `p` (a fraction of the viewport): scroll = top +
 * e·size − p·viewport. Inset the timeline's scrollport by p2 at its top and 1 − p1 at its bottom: `entry-crossing e1`
 * is then edge e1 on line p1 and `exit-crossing e2` edge e2 on line p2, and both crossing ranges are the element's own
 * size, tall or short. Insets are percentages of the scrollport, so no length is resolved against a viewport that may
 * change (Firefox can keep a `vh` from an iframe's default 150 px height: docs/BROWSER-LEDGER.md, 2026-12-21).
 */
const rangeOf = (range: string | undefined): readonly [timeline: string, range: string] => {
  if (range === undefined) return ['view()', 'cover'];
  const [[e1 = 0, p1 = 1] = [], [e2 = 1, p2 = 0] = []] = parseScrollRange(range)!.split(',').map((half) => half.split(' ').map(Number));
  return [`view(block ${pct(p2)} ${pct(1 - p1)})`, `entry-crossing ${pct(e1)} exit-crossing ${pct(e2)}`];
};

/**
 * The timing functions `compile` joined per property, split back at the top-level commas: a `linear()` or
 * `cubic-bezier()` carries commas of its own.
 */
const eases = (joined: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < joined.length; i++) {
    const c = joined[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) {
      out.push(joined.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(joined.slice(from).trim());
  return out;
};

/**
 * **One `@keyframes` per animated property**, named `<name>-<i>`, from its resting value to its played one: properties
 * can carry different timing functions (a folded multi-stop `linear()` is per property), and one animation has one.
 * The element's rule runs them as lists, in the order `compile` gave them.
 */
const rules = (delivery: MotionDelivery, name: string, compiled: MotionCompiled, write: MotionWrite, allowUrls: boolean): void => {
  const { sheet } = delivery;
  const self = `[data-vm-motion="${name}"]`;
  /** Outside the timeline, the finished state: an engine without scroll-driven animations shows the end, unmoving. */
  write(sheet, self, compiled.on);
  const timing = eases(compiled.ease);
  const names: string[] = [];
  /** `rest` is the same keyframes under a name of their own, for the reduced rule below. */
  const rest: string[] = [];
  compiled.on.forEach(([property, value]: MotionDeclaration, i) => {
    const from = compiled.base.find(([p]) => p === property);
    if (!from) return;
    for (const [list, frames] of [[names, `${name}-${i}`], [rest, `${name}-${i}r`]] as const) {
      writeKeyframes(sheet, frames, [['from', [from]], ['to', [[property, value]]]], allowUrls);
      list.push(frames);
    }
  });
  /** Both features as written: an engine with `view()` but no insets, or no crossing ranges, skips the block. */
  const [timeline, range] = rangeOf(compiled.range);
  const supported = sheet.cssRules[sheet.insertRule('@supports (animation-timeline: view(block 0% 0%)) and (animation-range: entry-crossing 0% exit-crossing 100%) {}', sheet.cssRules.length)] as CSSSupportsRule;
  write(supported, self, [
    ['animation-name', names.join(', ')],
    /** `auto` is a scroll timeline's own duration; a time would be read as a share of a timeline that has none. */
    ['animation-duration', 'auto'],
    ['animation-timing-function', timing.slice(0, names.length).join(', ')],
    ['animation-fill-mode', 'both'],
    /** After the name: the longhand is reset by nothing written later here. The element's own pass through the viewport. */
    ['animation-timeline', timeline],
    ['animation-range', range],
    ...(compiled.promote ? [['will-change', compiled.on.map(([p]) => p).join(', ')] as const] : []),
  ]);
  /**
   * **Reduced motion: no scrub; the element rests at one progress**: its `hold`, else the rest the full driver paints
   * with no script (`staticRest`, rest.ts), which this driver always is: centered in the viewport where every geometry
   * agrees on that point (0.5 for the default range, (top + height / 2 − viewport / 2 − (top − viewport)) / (height +
   * viewport) at every size), else the end. The same keyframes, on time instead of scroll, paused at a negative delay: a 1 s
   * paused animation with fill `both` paints its keyframes at that progress in all three engines (browser ledger,
   * 2026-12-14). Doubled to outrank the rule above.
   *
   * **Under a name of its own**: with the scrub's, an engine keeps the scrub's animation and carries its progress into the
   * pause, so a page open as the visitor asked for less motion rested at 0.60 or 0.90 for 0.5 (browser ledger, 2026-12-24).
   */
  delivery.reduced ??= mediaBlock(sheet, '(prefers-reduced-motion: reduce)');
  write(delivery.reduced, unforced(`${self}${self}`), [
    ['animation-name', rest.join(', ')],
    ['animation-duration', '1s'],
    ['animation-timing-function', timing.slice(0, names.length).join(', ')],
    ['animation-fill-mode', 'both'],
    ['animation-timeline', 'auto'],
    ['animation-play-state', 'paused'],
    ['animation-delay', `${-(compiled.rest ?? staticRest({ scroll: compiled.range === undefined ? '' : parseScrollRange(compiled.range)! }))}s`],
  ]);
};

/** Nothing per element: the timeline is the platform's, so there is no observer to start and none to stop. */
const idle = (): void => {};

/**
 * **A scrub's own part of its compiled motion** (`MotionDriver.compiles`), read here so the host carries none of it: its
 * rest under reduced motion (`hold: 'start' | 'end' | 0–1` as a progress; absent when it writes none, so an unheld
 * scrub's object and name carry no `rest`) and its `scroll` range as written (absent on the default). A progress between
 * the ends is a rest point for a scrub, which has keyframes to stop at, where a played motion refuses it.
 */
const compiles = (parsed: Record<string, string>, problem: (code: string, args: readonly string[]) => void) => {
  const own: { rest?: number; range?: string } = {};
  const raw = parsed['hold'];
  if (raw !== undefined) {
    const word = unquote(raw).trim();
    const number = word === 'start' ? 0 : word === 'end' ? 1 : cssNumber(word);
    if (number !== null && number >= 0 && number <= 1) own.rest = number;
    else if (__DEV__) problem('motion-setting-hold', ['hold']);
  }
  if (parsed['scroll'] !== undefined) own.range = unquote(parsed['scroll']);
  return own;
};

/** `shape`: bump it whenever the rules `rules` writes change form (see `MotionDriver`). */
const driver: MotionDriver = { kind: 'scroll', shape: 'l2', rules, accepts, needs, compiles, start: idle, stop: idle };

/** **`scroll` — wire it with the host: `wireDirectives([motionHost, scroll])`.** */
export const scroll = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  seams.contribute('motion-driver-scroll', driver);
  (seams.seam('motion') as { started(d: MotionDriver): void } | undefined)?.started(driver);
};
