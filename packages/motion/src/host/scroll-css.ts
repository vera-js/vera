/**
 * **`scrollCss` — the native scrub driver** (`play: 'scroll'`) for the lean host: an element's keyframes follow its pass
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
 * wireDirectives([motion, scrollCss]);
 * ```
 */
import { mediaBlock, unforced, writeKeyframes } from './deliver.js';
import { staticRest } from '../rest.js';
import { parseScrollRange } from '../scroll-range.js';
import { cssNumber } from '../css-number.js';
import type { MotionCompiled, MotionDeclaration, MotionDelivery, MotionDriver, MotionKernelSeams, MotionWrite } from '../types.js';

/** The keys this driver does not run, refused before compile so the element is held rather than half-animated. */
const REFUSED = ['anchor', 'pin', 'inertia', 'inertia-ease', 'transform-inertia', 'filter-inertia', 'progress', 'when', 'run-once', 'stagger'];

const accepts = (parsed: Record<string, string>, problem: (code: string, args: readonly string[]) => void): boolean => {
  for (const key of REFUSED) {
    if (parsed[key] === undefined) continue;
    problem('motion-key-other-driver', [key, 'scroll']);
    return false;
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

/**
 * **One end of a range as a `cover` offset.** The full driver places an end where the element's edge `e` (a fraction of
 * its size) meets the viewport line `p` (a fraction of the viewport): scroll = top + e·size − p·viewport. `cover` starts
 * at top − viewport and is size + viewport long, so the end is `e` of that length plus (1 − p − e) viewports into it.
 */
const coverAt = (half: string | undefined, e0: number, p0: number): string => {
  const [e = e0, p = p0] = half ? half.split(' ').map(Number) : [];
  const share = Math.round(e * 1e4) / 100;
  const views = Math.round((1 - p - e) * 1e4) / 100;
  return views === 0 ? `cover ${share}%` : `cover calc(${share}% + ${views}vh)`;
};

/** The `animation-range` a range gives: `cover` itself for the default, the two ends otherwise. */
const rangeOf = (range: string | undefined): string => {
  if (range === undefined) return 'cover';
  const [first, second] = parseScrollRange(range)!.split(',');
  return `${coverAt(first, 0, 1)} ${coverAt(second, 1, 0)}`;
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
  compiled.on.forEach(([property, value]: MotionDeclaration, i) => {
    const from = compiled.base.find(([p]) => p === property);
    if (!from) return;
    const frames = `${name}-${i}`;
    writeKeyframes(sheet, frames, [['from', [from]], ['to', [[property, value]]]], allowUrls);
    names.push(frames);
  });
  const supported = sheet.cssRules[sheet.insertRule('@supports (animation-timeline: view()) {}', sheet.cssRules.length)] as CSSSupportsRule;
  write(supported, self, [
    ['animation-name', names.join(', ')],
    /** `auto` is a scroll timeline's own duration; a time would be read as a share of a timeline that has none. */
    ['animation-duration', 'auto'],
    ['animation-timing-function', timing.slice(0, names.length).join(', ')],
    ['animation-fill-mode', 'both'],
    /** After the name: the longhand is reset by nothing written later here. The element's own pass through the viewport. */
    ['animation-timeline', 'view()'],
    ['animation-range', rangeOf(compiled.range)],
    ...(compiled.promote ? [['will-change', compiled.on.map(([p]) => p).join(', ')] as const] : []),
  ]);
  /**
   * **Reduced motion: no scrub; the element rests at one progress**: its `hold`, else the rest the full driver paints
   * with no script (`staticRest`, rest.ts), which this driver always is: centered in the viewport where every geometry
   * agrees on that point (0.5 for the default range, (top + height / 2 − viewport / 2 − (top − viewport)) / (height +
   * viewport) at every size), else the end. The same keyframes, on time instead of scroll, paused at a negative delay: a 1 s
   * paused animation with fill `both` paints its keyframes at that progress in all three engines (browser ledger,
   * 2026-12-14). Doubled to outrank the rule above.
   */
  delivery.reduced ??= mediaBlock(sheet, '(prefers-reduced-motion: reduce)');
  write(delivery.reduced, unforced(`${self}${self}`), [
    ['animation-name', names.join(', ')],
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
const driver: MotionDriver = { kind: 'scroll', shape: 'l1', rules, accepts, compiles, start: idle, stop: idle };

/** **`scrollCss` — wire it with the host: `wireDirectives([motion, scrollCss])`.** */
export const scrollCss = (seams: MotionKernelSeams): void => {
  seams.contribute('motion-driver-scroll', driver);
  (seams.seam('motion') as { started(d: MotionDriver): void } | undefined)?.started(driver);
};
