/**
 * **`keyframes` — multi-step plays and `loop`, for the lean host.** A transition runs from one value to another, so the
 * play driver cannot pass through a list that ends where it began (`'0, -20, 0'`), three colors, or two keys of one
 * CSS property with stops of their own; and it cannot repeat. This module plays those as a CSS animation, and leaves
 * every other element to the driver it had.
 *
 * ```js
 * wireDirectives([motionHost({ play: 0.6 }), intersection, keyframes]);
 * // { play: 0.6, keyframes: { translate-y: '0, -20, 0' } }
 * // { play: 1, ease: 'linear', loop: 'infinite', keyframes: { rotate: '0, 360' } }
 * ```
 *
 * **The play driver still decides when**: its trigger line, `run-once`, `when` and stagger are its own code, reached
 * through its `start` and `stop`. What is here is the rules, the way back, and a loop's pause off screen.
 *
 * It sits on the seam kinetics holds (`motion-kinetics`), and the two chain in either wiring order: this module answers
 * for the lists and the loops, kinetics for everything only it plays.
 */
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { contentHash } from '../contentHash.js';
import { AS_LIST, KINETICALLY, compile, keyframesPlay, kindOf, leavesOpen, lineOf, loopOf, object, read, stopsOf, unquote } from './compile.js';
import { deliveryFor, enableMotion as forceRoots, mediaBlock, unforced, writeKeyframes, writeRule } from './deliver.js';
import { vocabulary } from './host.js';
import { gated } from './intersection.js';
import { STAGGER_BACK_PROPERTY, STAGGER_PROPERTY } from './properties.js';
import type { MotionStop } from './compile.js';
import type {
  MotionCompiled, MotionDeclaration, MotionDelivery, MotionDriver, MotionHostOptions, MotionKernelSeams, MotionKinetics, MotionLoop,
  MotionServed, MotionVocabulary,
} from '../types.js';
import { needsKernel } from './kernel.js';

declare const __DEV__: boolean;

type Problem = (code: string, args: readonly string[]) => void;
type Parsed = Record<string, string>;
const quiet: Problem = () => {};

/** Bumped whenever the rules below change form: it is part of every name (see `MotionDriver.shape`). */
const SHAPE = 'k1';

/** The attribute that keeps the animation on an element that has left, while it plays back to its start. */
const BACK = 'data-vm-back';

/**
 * **A loop `./playback` holds**: written by `pause` and `seek`, taken away by `play` alone, or with the value. It is the
 * truth about the element and not about one animation, so it outlives a gate that closes, reduced motion and a way back:
 * whatever would start the loop again leaves it still (`stay`). Its value is `start` where this module put the loop at its
 * start: no run is under way there, so `finished` has nothing to wait for.
 */
const HELD = 'data-vm-held';

/** The settings that make a played element kinetics' own, whatever its lists. */
const KINETIC_KEYS = ['function', 'progress', 'pointer', 'pin', 'inertia', 'inertia-ease', 'transform-inertia', 'filter-inertia'];

/** Whether a read value is this module's: a played list a transition cannot pass through, or a `loop`, and nothing only kinetics plays. */
const isOurs = (parsed: Parsed, need: string | undefined, kind: MotionDriver['kind']): boolean => {
  if (kind !== 'play' || need !== undefined) return false;
  for (const key of KINETIC_KEYS) if (parsed[key] !== undefined) return false;
  const plays = keyframesPlay(parsed, true);
  return parsed['loop'] === undefined ? plays === AS_LIST : plays !== KINETICALLY;
};

/* ── the keyframes ────────────────────────────────────────────────────────── */

const NUMBER = /^(-?[\d.]+)([a-z%]*)$/i;

/**
 * The value `t` of the way from `a` to `b`. Two numbers of one unit are worked out; a zero takes the other's unit;
 * anything else is left to CSS (`calc()`), which knows what a mixed length or a `var()` is worth.
 */
const mix = (a: string, b: string, t: number): string => {
  const x = NUMBER.exec(a);
  const y = NUMBER.exec(b);
  if (x && y && (x[2] === y[2] || +x[1]! === 0 || +y[1]! === 0)) {
    return Math.round((+x[1]! + (+y[1]! - +x[1]!) * t) * 1e4) / 1e4 + (+x[1]! === 0 ? y[2]! : x[2]!);
  }
  return `calc((${a}) * ${1 - t} + (${b}) * ${t})`;
};

/** A list's value at position `at`, straight between the stops either side of it. */
const valueAt = (list: readonly MotionStop[], at: number): string => {
  const next = list.findIndex((stop) => stop.at >= at);
  const after = list[next]!;
  if (after.at === at) return after.value;
  const before = list[next - 1]!;
  return mix(before.value, after.value, (at - before.at) / (after.at - before.at));
};

/** One element's lists, by the CSS property they write, each running from 0% to 100%. */
type Lists = { readonly key: string; readonly css: string; readonly quote: string; readonly list: readonly MotionStop[] }[];

const listsOf = (parsed: Parsed, problem: Problem): Lists => {
  const lists: Lists = [];
  const map = object(parsed['keyframes'] ?? '{}') ?? {};
  for (const key in map) {
    const found = stopsOf(key, map[key]!, problem);
    if (!found) continue;
    /** One value per position, inside the run: a position given twice keeps its last, as a CSS keyframe does. */
    const at = new Map(found.list.map((stop) => [Math.min(100, Math.max(0, stop.at)), stop.value]));
    const list = [...at].map(([position, value]) => ({ at: position, value }));
    if (list[0]!.at > 0) list.unshift({ at: 0, value: list[0]!.value });
    if (list[list.length - 1]!.at < 100) list.push({ at: 100, value: list[list.length - 1]!.value });
    lists.push({ key, css: found.css, quote: map[key]!.trim()[0] === '"' ? '"' : "'", list });
  }
  return lists;
};

/** The value with each list cut to the two values `pick` answers, or without the key where it answers null. */
const withLists = (parsed: Parsed, lists: Lists, pick: (one: Lists[number]) => readonly [string, string] | null): Parsed => {
  const pairs: string[] = [];
  for (const one of lists) {
    const values = pick(one);
    if (values) pairs.push(`${one.key}: ${one.quote}0% ${values[0]}, 100% ${values[1]}${one.quote}`);
  }
  return { ...parsed, keyframes: `{ ${pairs.join(', ')} }` };
};

/** Two keys of one CSS property whose stops sit at different places. */
const misaligned = (lists: Lists): Lists[number] | undefined =>
  lists.find((one) => lists.some((other) => other.css === one.css && other.list.map((s) => s.at).join() !== one.list.map((s) => s.at).join()));

/** What this module writes for one value: the host's compiled form of its two ends, its curve, and its repeat. */
type Prepared = {
  readonly compiled: MotionCompiled;
  readonly name: string;
  readonly loop: MotionLoop | null;
  readonly rules: MotionServed['rules'];
};

/**
 * **Compile a value, by the host's own compiler.** The two ends go through `compile` as a plain play, so every refusal,
 * unit and composition is the one the host has; the name is hashed from that and the lists' text; and the stops between
 * are compiled only when a sheet does not hold the name yet, once per motion.
 */
const prepare = (parsed: Parsed, settings: MotionHostOptions, words: MotionVocabulary, step: number | null, problem: Problem): Prepared | null => {
  const lists = listsOf(parsed, problem);
  const ends = withLists(parsed, lists, ({ list }) => [list[0]!.value, list[list.length - 1]!.value]);
  const compiled = lists.length ? compile(ends, settings, words, step, problem) : compile(parsed, settings, words, step, problem);
  if (!compiled) return null;
  let loop: MotionLoop | null = null;
  if (parsed['loop'] !== undefined) {
    loop = loopOf(parsed['loop']);
    /** `run-once` is one play and a loop is many, and a play of no time has nothing to repeat: the loop is the one left out. */
    if (__DEV__ && !loop) problem('motion-loop-value', [unquote(parsed['loop'])]);
    if (loop && (compiled.once || !compiled.play)) {
      if (__DEV__) problem('motion-loop-with', [compiled.once ? 'run-once' : 'play: 0']);
      loop = null;
    }
  }
  /**
   * The curve runs over each segment, as in CSS and in kinetics. Lists of three stops or more run straight between them
   * unless the element writes an `ease`; two keys of one property with different stops have no one curve, and run straight.
   */
  const apart = misaligned(lists);
  if (__DEV__ && apart && parsed['ease'] !== undefined) problem('motion-ease-misaligned', [apart.key]);
  const straight = apart !== undefined || (parsed['ease'] === undefined && lists.some(({ list }) => list.length > 2));
  /** `compile` answers its one curve once per CSS property, joined: the first of them. */
  const curves = compiled.base.length;
  const ease = straight ? 'linear' : compiled.ease.slice(0, (compiled.ease.length + 2) / curves - 2);
  const allowUrls = settings.allowUrls === true;
  const text = JSON.stringify([compiled, ease, loop, lists.map(({ key, list }) => [key, list])]);
  const name = `vm${contentHash(SHAPE + (allowUrls ? 1 : 0) + text)}`;
  return {
    compiled,
    name,
    loop,
    rules(delivery) {
      if (/*@__NOINLINE__*/ leavesOpen(compiled.when)) {
        if (__DEV__) problem('motion-setting-selector', ['when']);
        return false;
      }
      const { lead, share } = spanOf(compiled, loop);
      const positions = [...new Set(lists.flatMap(({ list }) => list.map((stop) => stop.at)))].sort((a, b) => a - b);
      /** The two ends have been through the compiler once; between them only what one stop can get wrong is still to say. */
      const between: Problem = (code, args) => {
        if (code === 'motion-invalid-css' || code === 'motion-url-refused') problem(code, args);
      };
      const frames = positions.map((at): [string, readonly MotionDeclaration[]] => {
        /** Every key of a CSS property that has a stop here, so a composed property is written whole. */
        const here = new Set(lists.filter(({ list }) => list.some((stop) => stop.at === at)).map(({ css }) => css));
        const cut = withLists(parsed, lists, ({ css, list }) => {
          if (!here.has(css)) return null;
          const value = valueAt(list, at);
          return [value, value];
        });
        return [`${Math.round((lead * 100 + at * share) * 1e4) / 1e4}%`, compile(cut, settings, words, null, at > 0 && at < 100 ? between : quiet)?.base ?? []];
      });
      /** A loop's gap holds the last value to the end of the iteration, and under `alternate` the first one from its beginning. */
      if (lead > 0) frames.unshift(['0%', frames[0]![1]]);
      if (share < 1) frames.push(['100%', frames[frames.length - 1]![1]]);
      writeRules(delivery, name, compiled, loop, straight ? null : compiled.fallback, ease, frames, allowUrls);
      return true;
    },
  };
};

/** Where in an iteration the keyframes run: from `lead`, for `share` of it; from 0 and all of it without a gap. */
type Span = { readonly lead: number; readonly share: number };

/**
 * **The gap is after the play, or half on each side of it under `alternate`.** A pass that runs backwards begins with what
 * the pass before it ended with, so a gap kept at the end would be waited twice at one turn and never at the other.
 * Halved, each turn waits one whole gap; the rules start the first pass half a gap in, so it begins at once.
 */
const spanOf = (compiled: MotionCompiled, loop: MotionLoop | null): Span => {
  const gap = loop?.gap ?? 0;
  const whole = compiled.play + gap;
  /** `play: 0` with no gap takes no time: every stop where it is written, not at a share of nothing. */
  return whole > 0 ? { lead: loop?.alternate ? gap / 2 / whole : 0, share: compiled.play / whole } : { lead: 0, share: 1 };
};

/* ── the rules ────────────────────────────────────────────────────────────── */

const writeRules = (delivery: MotionDelivery, name: string, compiled: MotionCompiled, loop: MotionLoop | null, fallback: string | null,
  ease: string, frames: readonly (readonly [string, readonly MotionDeclaration[]])[], allowUrls: boolean): void => {
  const { sheet } = delivery;
  const self = `[data-vm-motion="${name}"]`;
  const write = (parent: Parameters<typeof writeRule>[0], selector: string, declarations: readonly MotionDeclaration[]): void =>
    writeRule(parent, selector, declarations, allowUrls);
  writeKeyframes(sheet, name, frames, allowUrls);
  write(sheet, self, compiled.base);
  /** The half gap an alternating loop's first pass does not wait. */
  const early = loop?.alternate ? loop.gap / 2 : 0;
  const running: MotionDeclaration[] = [
    ['animation-name', name],
    ['animation-duration', `${compiled.play + (loop?.gap ?? 0)}s`],
    /** A spring rides as a pair, fallback first, as the play driver writes it. */
    ...(fallback ? [['animation-timing-function', fallback] as const] : []),
    ['animation-timing-function', ease],
    ['animation-fill-mode', 'both'],
    ...(loop ? [['animation-iteration-count', loop.count] as const] : []),
    ...(loop?.alternate ? [['animation-direction', 'alternate'] as const] : []),
    ...(compiled.staggered || early ? [['animation-delay', compiled.staggered ? `calc(var(${STAGGER_PROPERTY}, 0) * ${compiled.play}s - ${early}s)` : `-${early}s`] as const] : []),
    ...(compiled.promote ? [['will-change', compiled.base.map(([property]) => property).join(', ')] as const] : []),
  ];
  const { when } = compiled;
  if (when) {
    /**
     * A gate matched before the element is armed (a first paint, a page with no script) shows the played state and does
     * not play it, as the play driver has it; a loop has no played state to rest in, so it runs.
     */
    if (!loop) gated(sheet, when, write, (gate) => `:where(${gate})${self}:not([data-vm-armed])`, compiled.on);
    gated(sheet, when, write, (gate) => `:where(${gate})${self}${loop ? ':is([data-vm-on],:not([data-vm-armed]))' : '[data-vm-on]'}`, running);
  } else {
    write(sheet, `${self}:is([data-vm-on],[${BACK}])`, running);
    /** With no script the trigger never fires: a play shows its end, and a loop runs. */
    delivery.noJs ??= mediaBlock(sheet, '(scripting: none)');
    write(delivery.noJs, `${self}${self}`, loop ? running : compiled.on);
  }
  /**
   * Reduced motion: no animation, at rest where the play ends, or at its start under `hold: 'start'`. The attribute is
   * written three times so it outranks the rules above wherever in the sheet they are: this block is made once, and the
   * rules of a motion written later come after it.
   */
  delivery.reduced ??= mediaBlock(sheet, '(prefers-reduced-motion: reduce)');
  const rest: MotionDeclaration[] = [...(compiled.held ? compiled.base : compiled.on), ['animation-name', 'none']];
  if (when && !compiled.held) {
    write(delivery.reduced, unforced(`${self}${self}${self}`), [...compiled.base, ['animation-name', 'none']]);
    gated(delivery.reduced, when, write, (gate) => unforced(`:where(${gate})${self}${self}${self}`), rest);
  } else write(delivery.reduced, unforced(`${self}${self}${self}`), rest);
};

/* ── one element ──────────────────────────────────────────────────────────── */

type Live = {
  readonly name: string;
  readonly loop: MotionLoop | null;
  /** Where in an iteration the keyframes run. */
  readonly span: Span;
  readonly play: number;
  /** `data-vm-on`, as last seen. */
  on: boolean;
  /** `HELD`, as last seen. */
  held: boolean;
  /** A gate that matched when the element started: its play is finished at once, never shown. */
  rested: boolean;
  /** Which of its watched boxes are in view; with none it is away, and this module pauses the loop for it. */
  readonly views: Set<Element>;
  away: boolean;
  paused: boolean;
  /** A staggered element waiting its turn to play back. */
  timer: ReturnType<typeof setTimeout> | undefined;
  /** The animation that is playing back, or waiting its turn to. */
  back: Animation | undefined;
};

/** Every element this module runs. Module-level, as the play driver's own record is: a page has one of each. */
const live = new WeakMap<Element, Live>();

/** The element's own animation, or undefined where it has none (reduced motion, an engine without `getAnimations`). */
const animationOf = (element: Element, { name }: Live): CSSAnimation | undefined =>
  (element.getAnimations?.() as CSSAnimation[] | undefined)?.find((animation) => animation.animationName === name);

/**
 * Pause a loop while it is away, and go on from the same place when it is back. One on its way back goes on out of view:
 * paused there it would never reach its start, and its mark would stay.
 */
const settle = (element: Element, state: Live): void => {
  if (!state.loop || state.away === state.paused || element.hasAttribute(BACK)) return;
  const animation = animationOf(element, state);
  if (!animation) return;
  if (state.away) {
    /** A finite loop that has ended is left ended: a pause and a play would start it again. */
    if (animation.playState !== 'running') return;
    animation.pause();
  } else if (animation.playState === 'paused' && !state.held) animation.play();
  state.paused = state.away;
};

/** Still, at its start, until `./playback` plays it. */
const hold = (element: Element, animation: Animation): void => {
  animation.pause();
  animation.currentTime = 0;
  element.setAttribute(HELD, 'start');
};

/** Undo what `leave` made of an animation: forward, with its repeats. */
const repeat = (animation: Animation, { loop }: Live): void => {
  animation.onfinish = null;
  if (loop) animation.effect!.updateTiming({ iterations: loop.count === 'infinite' ? Infinity : +loop.count, direction: loop.alternate ? 'alternate' : 'normal' });
  animation.playbackRate = Math.abs(animation.playbackRate);
};

/**
 * **Left through the bottom: play back to the start**, from wherever it was. An endless animation cannot run backwards,
 * so the animation becomes one iteration, set to the same place in it, and that is played at a negative rate. The
 * attribute, on since the observer heard it leave, keeps the animation on the element until it is done.
 */
const leave = (element: HTMLElement, state: Live): void => {
  played.delete(element);
  const animation = animationOf(element, state);
  const effect = animation?.effect;
  const timing = effect?.getComputedTiming();
  const { lead, share } = state.span;
  /** Never from inside a gap: the way back would wait there first. Counted from where the keyframes begin, which the
   *  delay below makes the animation's zero, so the way back ends there too. */
  const whole = (state.play / share) * 1000;
  const at = (Math.min(Math.max(timing?.progress ?? 0, lead), lead + share) - lead) * whole;
  if (!animation || !effect || at <= 0) return element.removeAttribute(BACK);
  effect.updateTiming({ iterations: 1, direction: 'normal', delay: -lead * whole });
  animation.pause();
  animation.currentTime = at;
  state.paused = false;
  /** Reduced motion takes the animation away, and `onfinish` never comes: the way back is over, or never begins. The mark
   *  left on would start the motion by itself when motion is allowed again. The event comes later, when the element may
   *  be on its way back again with a new animation, which this one says nothing about. */
  state.back = animation;
  animation.oncancel = () => {
    if (state.back !== animation) return;
    clearTimeout(state.timer);
    element.removeAttribute(BACK);
  };
  const back = (): void => {
    /** At the page's own rate, if `./playback` set one. */
    animation.playbackRate = -Math.abs(animation.playbackRate);
    animation.onfinish = () => {
      /** The end of the play before comes a frame late, and here when the way back began in between: it goes on. */
      if (animation.playState !== 'finished') return;
      /** Back on the screen meanwhile, and held: it stays at the start it has reached, whole again for `play`. */
      if (state.on) {
        repeat(animation, state);
        hold(element, animation);
      }
      element.removeAttribute(BACK);
    };
    animation.play();
  };
  /** The last in leaves first: the stagger module has just written this element's offset back. At the play's own rate. */
  const wait = (+element.style.getPropertyValue(STAGGER_BACK_PROPERTY) * state.play * 1000) / Math.abs(animation.playbackRate);
  if (wait > 0) state.timer = setTimeout(back, wait);
  else back();
};

/** Back on the screen before the way back was done: turn round where it is, with its repeats. */
const enter = (element: Element, state: Live): void => {
  if (!element.hasAttribute(BACK)) return;
  clearTimeout(state.timer);
  state.back = undefined;
  const animation = animationOf(element, state);
  if (animation) {
    repeat(animation, state);
    animation.play();
  }
  element.removeAttribute(BACK);
};

/**
 * A held loop that something else started: still, at its start. One on its way back goes on to its start (`leave`), and
 * one that is not running is where `pause` or `seek` put it.
 */
const stay = (element: Element, state: Live): void => {
  if (element.hasAttribute(BACK)) return;
  const animation = animationOf(element, state);
  if (animation?.playState === 'running') hold(element, animation);
};

/** Bring an element in line with the play driver's mark and `./playback`'s. */
const sync = (element: HTMLElement): void => {
  const state = live.get(element);
  if (!state) return;
  const on = element.hasAttribute('data-vm-on');
  const was = state.held;
  state.held = state.loop !== null && element.hasAttribute(HELD);
  if (on !== state.on) {
    state.on = on;
    if (!on) leave(element, state);
    else if (state.rested) animationOf(element, state)?.finish();
    else if (state.held) stay(element, state);
    else enter(element, state);
    state.rested = false;
    /** Let go while on its way back in view: turn round. Held while it waits its turn to go back, for the first time or
     *  again (the same mark written twice is heard twice): it does not go. */
  } else if (on && was && !state.held) enter(element, state);
  else if (!on && state.held) clearTimeout(state.timer);
  if (on) settle(element, state);
};

/** The one observer of the two marks, made at the first element. It runs before the next paint. */
let marks: MutationObserver | null = null;
const watchMarks = (element: Element): void => {
  if (typeof MutationObserver !== 'function') return;
  marks ??= new MutationObserver((records) => {
    const elements = new Set(records.map((record) => record.target as HTMLElement));
    /** Every element that left, before any is read: asking one for its animations takes away those of an element without
     *  either mark, so of a group that leaves together only the first would play back. */
    for (const element of elements) if (live.get(element)?.on && !element.hasAttribute('data-vm-on')) element.setAttribute(BACK, '');
    for (const element of elements) sync(element);
  });
  marks.observe(element, { attributes: true, attributeFilter: ['data-vm-on', HELD] });
};

/**
 * **A loop pauses while neither it nor its parent is in view.** The parent holds still where the element's own box moves
 * with the loop, so a loop that carries itself out of view is not stopped there; and an element placed away from its
 * parent is seen by its own box. The parent is the nearest ancestor with a box (`display: contents` has none). A `position:
 * fixed` element never pauses: it stays on the screen wherever its parent is, and a loop could carry it out for good. One
 * observer for the page, and each watched box's loops.
 */
let sight: IntersectionObserver | null = null;
const loops = new Map<Element, Set<Element>>();

const seen = (entries: IntersectionObserverEntry[]): void => {
  /** Every box first, then each loop once: its two boxes arrive together. */
  const told = new Set<Element>();
  for (const { target, isIntersecting } of entries) {
    for (const element of loops.get(target) ?? []) {
      const { views } = live.get(element)!;
      if (isIntersecting) views.add(target);
      else views.delete(target);
      told.add(element);
    }
  }
  for (const element of told) {
    const state = live.get(element)!;
    state.away = !state.views.size;
    settle(element, state);
  }
};

/** A loop that begins while it is held, or out of view, pauses at once: a gate opening, or motion allowed again. */
const began = ({ target, currentTarget }: Event): void => {
  const state = target === currentTarget && live.get(target as Element);
  if (state) {
    state.paused = false;
    if (state.held) stay(target as Element, state);
    else settle(target as Element, state);
  }
};

/**
 * **A list that has played, or a loop that has run its count, stays so when motion is allowed again.** Reduced motion takes
 * its animation away, and the rules bring a new one afterwards, from the beginning: it is put at its end when the page
 * hears of the change (Chromium may show one frame of the start first). The elements whose last animation ran to its end, which a new start (a gate, a return) takes out again; held only
 * while they are live. A loop the caller holds is at its start by then (`stay`), so it is none of them.
 */
const played = new Set<Element>();
let less: MediaQueryList | null = null;
const allowed = ({ matches }: MediaQueryListEvent): void => {
  if (matches) return;
  for (const element of played) {
    const state = live.get(element)!;
    if (!state.held) animationOf(element, state)?.finish();
  }
};
const ran = ({ type, target, currentTarget, animationName }: AnimationEvent): void => {
  const element = target as Element;
  const state = target === currentTarget && live.get(element);
  if (!state || animationName !== state.name) return;
  /** The end of a way back is no end of a play. */
  if (type !== 'animationend' || !state.on || state.held) return void played.delete(element);
  played.add(element);
  if (!less && typeof matchMedia === 'function') {
    less = matchMedia('(prefers-reduced-motion: reduce)');
    less.addEventListener('change', allowed);
  }
};
const RUNS = ['animationstart', 'animationend'] as const;

const parentOf = (element: Element): Element | null => element.parentElement ?? (element.getRootNode() as ShadowRoot).host ?? null;

/** Watch a loop's own box and its parent's; answers the undoing. */
const watchBoxes = (element: Element): (() => void) | undefined => {
  if (typeof IntersectionObserver !== 'function' || getComputedStyle(element).position === 'fixed') return;
  let parent = parentOf(element);
  while (parent && getComputedStyle(parent).display === 'contents') parent = parentOf(parent);
  const boxes = parent ? [element, parent] : [element];
  sight ??= new IntersectionObserver(seen);
  for (const box of boxes) {
    const group = loops.get(box) ?? new Set();
    loops.set(box, group.add(element));
    /** Observed again for each member, so a new one hears where the box is. */
    sight.unobserve(box);
    sight.observe(box);
  }
  return () => {
    for (const box of boxes) {
      const group = loops.get(box)!;
      group.delete(element);
      if (group.size) continue;
      loops.delete(box);
      sight!.unobserve(box);
    }
  };
};

/** The host's seam, as far as this module reads it. */
type Host = { readonly settings: () => MotionHostOptions; readonly forced?: () => boolean };

const attachWith = (seams: MotionKernelSeams) => (element: Element, value: string): (() => void) | undefined => {
  /** A split container's value is its pieces' template, not its own motion. */
  if (element.hasAttribute('data-vd-split')) return;
  const problem: Problem = (code, args) => {
    if (__DEV__) console.warn('%s', diagnostic('motion', `<${element.localName}>`, code, PROSE[code]?.(...args)));
  };
  const words = vocabulary(seams);
  const parsed = read(value, words, problem)!;
  const settings = (seams.seam('motion') as Host).settings();
  const driver = seams.seam('motion-driver') as MotionDriver;
  const made = prepare(parsed, settings, words, words.stagger?.(element) ?? null, problem);
  const delivery = made && deliveryFor(element.getRootNode() as Document | ShadowRoot);
  if (!made || !delivery) return;
  const { compiled, name, loop } = made;
  if (!delivery.written.has(name)) {
    if (!made.rules(delivery)) return;
    delivery.written.add(name);
  }
  element.setAttribute('data-vm-motion', name);
  const state: Live = {
    name, loop, span: spanOf(compiled, loop), play: compiled.play,
    on: false, held: false, rested: !loop && compiled.when !== null && element.matches(compiled.when), views: new Set(), away: false, paused: false, timer: undefined, back: undefined,
  };
  live.set(element, state);
  watchMarks(element);
  if (loop) element.addEventListener('animationstart', began);
  const unwatch = loop ? watchBoxes(element) : undefined;
  for (const type of RUNS) (element as HTMLElement).addEventListener(type, ran);
  driver.start(element, compiled, lineOf(parsed) ?? 100, seams);
  return () => {
    live.delete(element);
    clearTimeout(state.timer);
    state.back = undefined;
    element.removeEventListener('animationstart', began);
    unwatch?.();
    for (const type of RUNS) (element as HTMLElement).removeEventListener(type, ran);
    played.delete(element);
    driver.stop(element, seams);
    element.removeAttribute(BACK);
    element.removeAttribute(HELD);
    element.removeAttribute('data-vm-motion');
  };
};

/* ── the seam ─────────────────────────────────────────────────────────────── */

/** The same element on a server: its name and rules, for `renderHostMotion` to write. */
const serve: MotionKinetics['serve'] = (parsed, need, kind, settings, words, step, problem): MotionServed | null | undefined =>
  isOurs(parsed, need, kind) ? prepare(parsed, settings, words, step(), problem) : undefined;

/**
 * **Join the seam, whichever of the two is wired first.** The kernel lets one module hold a seam, so with kinetics
 * there already its object is kept as `next` and answers through this one; wired first, this module holds the seam and
 * kinetics sets itself as `next` when it comes (`kinetics.ts` connect).
 */
const connect = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  const attach = attachWith(seams);
  const held = seams.seam('motion-kinetics') as MotionKinetics | undefined;
  const seam = (held ?? { kind: 'keyframes' }) as { -readonly [K in keyof MotionKinetics]: MotionKinetics[K] };
  seam.next = held && { ...held };
  seam.takes = (parsed, need, kind) => isOurs(parsed, need, kind) || (seam.next?.takes(parsed, need, kind) ?? false);
  seam.attach = (element, value) => {
    const parsed = read(value, vocabulary(seams), quiet);
    return parsed && isOurs(parsed, undefined, kindOf(parsed)) ? attach(element, value) : seam.next?.attach(element, value);
  };
  seam.serve = serve;
  seam.force = __DEV__ ? () => {
    forceRoots();
    seam.next?.force?.();
  } : undefined;
  if (!held) seams.contribute('motion-kinetics', seam);
  if (__DEV__) {
    seams.contribute('motion-keyframes', true);
    if ((seams.seam('motion') as Host | undefined)?.forced?.()) forceRoots();
  }
};

/** **`keyframes` — wire it with the host: `wireDirectives([motionHost, intersection, keyframes])`.** */
export const keyframes = connect;
