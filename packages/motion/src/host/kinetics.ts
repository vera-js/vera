/**
 * **`scroll` — the scrub driver** (`play: 'scroll'`), for the lean host: an element's keyframes follow the scroll. It
 * is the CLASSIC motion runtime behind the host's driver seam, ported as it is: the same parser (`parse.ts`), regions
 * (`group.ts`: tiers N/C/J, inertia and its per-property rates, pin, anchor and ranges, progress, stagger, `when`,
 * `run-once`, pointer sources), delivery (`registry.ts`) and diagnostics. What is new is only the wiring: the host hands
 * a `play: 'scroll'` element to `attach` whole, so classic parses the raw value itself and speaks for it alone.
 *
 * The glue is the retired September motion pack's (`data-vd-motion` and `data-vd-motion-group` on the directives
 * engine), moved here with its behavior unchanged: page options, regions per `data-vd-motion-group`, the per-element
 * refusal dedup, the `run-once` latch across rebuilds, the shared `when` observer.
 *
 * ```js
 * wireDirectives([motionHost, scroll]);                     // the defaults
 * wireDirectives([motionHost, scroll({ inertia: 0.2 })]);   // the page's own
 * ```
 *
 * **Its rules are classic's, in classic's sheet** (`registry.ts`, marked `data-vm-sheet="motion"`), and the host's are in
 * its own (`"host"`): a page with both kinds of element holds two motion sheets, the cost of porting delivery as it is.
 */
import { parseValue, isObject, warnUnknownOptions } from '@verajs/shared-utils';
import type { Parsed, ParsedObject } from '@verajs/shared-utils';
import { createRegion, configurePreferences, enableMotion as forceClassic } from '../group.js';
import { parseMotion, forgetStagger, staggerHost, MOTION_ATTR } from '../parse.js';
import { parseEasing, parseSelector, parseOrigin, pageProblem, elementProblem } from '../schema.js';
import { wireFunctions } from '../functions.js';
import { VOCABULARY } from './vocabulary.js';
import { accept } from './register.js';
import { kineticFrames, shapesLost } from './compile.js';
import { WAIT } from '../events.js';
import { regrouping } from './regroup.js';
import { KINETICS } from '../options.js';
import type { VocabularyItem, VocabularyRegistrar } from './vocabulary.js';
import type { RegionOptions } from '../group.js';
import type { MotionKernelSeams, MotionKinetics, MotionWaitDetail, ParsedElement, Range, Region } from '../types.js';
import { needsKernel } from './kernel.js';

declare const __DEV__: boolean;

const CONFIG_ATTR = 'data-vd-motion-group';


/* ── factory options and page defaults ────────────────────────────────────── */

/**
 * The driver's PAGE DEFAULTS — `scroll({ … })`, read once when the connector runs and inherited by every region the
 * page creates.
 *
 * Most are defaults rather than settings: `data-vd-motion-group` may override `inertia`, `inertia-ease`, `ease` and
 * `translate-z-fix` for its own subtree, and an element's own value overrides them again. The POLICY-SHAPED keys,
 * `breakpoints` and `inline`, no attribute can reach at all: an attribute may be written by a CMS, a template someone
 * else fills, or an attacker, and registering a breakpoint name or changing the page's CSS delivery is the page
 * author's decision, made in JavaScript they wrote.
 *
 * An unusable value is dropped and reported as a page problem rather than thrown: a bad entry in `breakpoints` costs
 * that one name, not the whole table.
 */
export type KineticsOptions = {
  /** Seconds the element takes to reach the position scroll says it should be at. */
  inertia?: number;
  /** Timing function of that catch-up. Handed to CSS. */
  inertiaEase?: string;
  /** Timing function of the curve itself. */
  ease?: string;
  /** Named width ranges: `{ phone: [0, 500], wide: [1200, null] }`. Factory only: a name is registered by the page's own
   *  JavaScript, never by an attribute. */
  breakpoints?: Readonly<Record<string, readonly [number, number | null]>>;
  disableOnTouch?: boolean;
  translateZFix?: boolean;
  transformOrigin?: string;
  /** Per-frame progress callback: a callback rather than an event (`events.ts` has the measurement). */
  onProgress?: (node: HTMLElement, progress: number) => void;
  /**
   * `true` delivers each element's generated CSS as a `<style data-vm-sheet="inline">` CHILD of the element instead of
   * the shared sheet: the cache-escape hatch, so a cached or replayed fragment carries its own rules. The same key and
   * polarity as the server's `renderMotion(doc, { inline: true })`. Costs: duplicate rules across elements that would
   * share them, a `:first-child` shift inside the element (the style is a child), and `@property` cannot ride inline
   * (document-global in every engine), so it is registered from JavaScript instead.
   */
  inline?: boolean;
};

const DEFAULTS = {
  inertia: 0.1,
  inertiaEase: 'cubic-bezier(0.33, 1, 0.68, 1)',
  ease: 'linear',
  breakpoints: { mobile: [0, 640], tablet: [641, 1024] } as Readonly<Record<string, readonly [number, number | null]>>,
  disableOnTouch: false,
  translateZFix: false,
  transformOrigin: '',
  inline: false,
} as const;

/** The `breakpoints` option, checked the way an attribute's value is: a bad entry is dropped, not the whole map. */
const usableBreakpoints = (
  table: Readonly<Record<string, readonly [number, number | null]>> | undefined
): Map<string, Range> => {
  const out = new Map<string, Range>();
  for (const [name, range] of Object.entries(table ?? {})) {
    const pair = Array.isArray(range) ? (range as readonly unknown[]) : null;
    const min = pair ? Number(pair[0]) : NaN;
    const max = pair && pair[1] !== null && pair[1] !== undefined ? Number(pair[1]) : Infinity;
    if (!pair || !Number.isFinite(min) || Number.isNaN(max) || min > max) {
      pageProblem('motion-breakpoint-unusable', [JSON.stringify(name)]);
      continue;
    }
    out.set(name, { min, max });
  }
  return out;
};

/** Wraps `onProgress` so a consumer's exception cannot take the driver down: dropped on the first throw, because a
 *  callback that threw once will throw sixty times a second. */
const guarded = (
  fn: ((node: HTMLElement, progress: number) => void) | undefined
): ((node: HTMLElement, progress: number) => void) | undefined => {
  if (typeof fn !== 'function') {
    if (fn !== undefined) pageProblem('motion-onprogress-not-fn');
    return undefined;
  }
  let live = true;
  return (node, progress) => {
    if (!live) return;
    try {
      fn(node, progress);
    } catch (error) {
      live = false;
      pageProblem('motion-onprogress-threw', [], error);
    }
  };
};

/**
 * The resolved page defaults. Module-level, as the retired pack's were: a page has one scroll driver, wired into its
 * one kernel, and every region it creates inherits these.
 */
let defaults = { ...DEFAULTS };
let breakpoints: Map<string, Range> = usableBreakpoints(DEFAULTS.breakpoints);
let onProgress: ((node: HTMLElement, progress: number) => void) | undefined;

const resolveOptions = (options: KineticsOptions): void => {
  /** `undefined` means NOT GIVEN, not "off": the GUI-generated-object rule. */
  const merged = { ...DEFAULTS, ...options } as typeof defaults & KineticsOptions;
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined && key in DEFAULTS) {
      (merged as unknown as Record<string, unknown>)[key] = (DEFAULTS as Record<string, unknown>)[key];
    }
  }
  /** Boolean options that are not booleans invert accessibility switches silently. */
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    if (typeof fallback !== 'boolean') continue;
    const given = (options as Record<string, unknown>)[key];
    if (given === undefined || typeof given === 'boolean') continue;
    pageProblem('motion-option-not-boolean', [key, JSON.stringify(given)]);
    (merged as unknown as Record<string, unknown>)[key] = fallback;
  }
  /** The same checks the object keys of the same names get. */
  for (const name of ['ease', 'inertiaEase'] as const) {
    if (parseEasing(String(merged[name]), name === 'ease') === null) {
      pageProblem('motion-option-unusable', [name, JSON.stringify(merged[name]), String(DEFAULTS[name])]);
      (merged as unknown as Record<string, unknown>)[name] = DEFAULTS[name];
    }
  }
  if (!Number.isFinite(merged.inertia) || merged.inertia < 0 || merged.inertia > 3600) {
    pageProblem('motion-option-unusable', ['inertia', String(merged.inertia), String(DEFAULTS.inertia)]);
    merged.inertia = DEFAULTS.inertia;
  }
  if (merged.transformOrigin && parseOrigin(merged.transformOrigin) === null) {
    pageProblem('motion-option-unusable', ['transformOrigin', JSON.stringify(merged.transformOrigin), '']);
    merged.transformOrigin = '';
  }
  defaults = merged;
  breakpoints = usableBreakpoints(options.breakpoints ?? DEFAULTS.breakpoints);
  onProgress = guarded(options.onProgress);
  configurePreferences(merged.disableOnTouch);
};

/* ── regions ──────────────────────────────────────────────────────────────── */

/** Config element → its region, created lazily by the first member to ask. */
const regions = new WeakMap<Element, Region>();
let pageRegion: Region | null = null;

const regionOptions = (config: Readonly<Record<string, unknown>>, reportKey: (key: string, code: string) => void): RegionOptions => {
  /**
   * Development only, the way `scroll()`'s own unknown option is named: a misspelled key (`intertia`) was ignored in
   * silence and the group ran on the page's value with nothing said. The six keys are the ones read below; omni's
   * `data-omni-motion-group` raises the same code.
   */
  if (__DEV__) {
    for (const key of Object.keys(config)) {
      if (!['axis', 'scroller', 'inertia', 'inertia-ease', 'ease', 'translate-z-fix'].includes(key)) reportKey(key, 'motion-group-unknown-key');
    }
    if (config['translate-z-fix'] !== undefined && typeof config['translate-z-fix'] !== 'boolean') {
      reportKey('translate-z-fix', 'motion-group-translate-z-fix');
    }
  }
  let axis: 'vertical' | 'horizontal' = 'vertical';
  const axisGiven = config['axis'];
  if (axisGiven !== undefined) {
    if (axisGiven === 'vertical' || axisGiven === 'horizontal') axis = axisGiven;
    else reportKey('axis', 'motion-group-axis');
  }
  let scrollElement: Window | HTMLElement = window;
  const scrollerGiven = config['scroller'];
  if (scrollerGiven !== undefined) {
    const selector = typeof scrollerGiven === 'string' ? parseSelector(scrollerGiven) : null;
    const found = selector ? document.querySelector(selector) : null;
    /** The node's own realm's class: a portaled or second-document scroller must qualify. */
    if (found && found.nodeType === 1 && 'offsetTop' in found) scrollElement = found as HTMLElement;
    else reportKey('scroller', 'motion-group-scroller');
  }
  const number = (key: 'inertia', fallback: number): number => {
    const given = config[key];
    if (given === undefined) return fallback;
    const n = Number(given);
    if (Number.isFinite(n) && n >= 0 && n <= 3600) return n;
    reportKey(key, 'motion-group-duration');
    return fallback;
  };
  const easing = (key: 'inertia-ease' | 'ease', fallback: string): string => {
    const given = config[key];
    if (given === undefined) return fallback;
    const valid = typeof given === 'string' ? parseEasing(given, key === 'ease') : null;
    if (valid !== null) return valid;
    reportKey(key, 'motion-setting-easing');
    return fallback;
  };
  return {
    axis,
    scrollElement,
    inertia: number('inertia', defaults.inertia),
    inertiaEase: easing('inertia-ease', defaults.inertiaEase),
    ease: easing('ease', defaults.ease),
    translateZFix: typeof config['translate-z-fix'] === 'boolean' ? (config['translate-z-fix'] as boolean) : defaults.translateZFix,
    transformOrigin: defaults.transformOrigin,
    /** Factory only, deliberately: delivery mode is the page's build and caching posture, not an attribute's. */
    inline: defaults.inline,
    onProgress,
  };
};

/**
 * The region an element animates in: the nearest `data-vd-motion-group` ancestor's, else the page's. Members create
 * their region lazily, so activation order between a group and its descendants never matters.
 */
const regionFor = (el: Element, reject: (code: string, args?: readonly string[]) => void): Region => {
  const host = el.closest(`[${CONFIG_ATTR}]`);
  if (!host || host === el) {
    if (host === el) reject('motion-group-on-member');
    return (pageRegion ??= createRegion(regionOptions({}, () => {}), breakpoints));
  }
  const existing = regions.get(host);
  if (existing) return existing;

  let config: Record<string, unknown> = {};
  const raw = (host.getAttribute(CONFIG_ATTR) ?? '').trim();
  if (raw !== '') {
    /** The base object grammar, the one a motion value is read with (classic's parser), so nothing new parses it. */
    try {
      const parsed = parseValue(raw) as Parsed;
      if (isObject(parsed)) config = parsed as ParsedObject;
      else reject('motion-group-not-object');
    } catch (error) {
      reject('motion-group-parse-failed', [String((error as Error).message ?? error)]);
    }
  }
  const region = createRegion(regionOptions(config, (key, code) => reject(code, [key])), breakpoints);
  regions.set(host, region);
  return region;
};

/**
 * Per-element refusal dedup, kept from the pack: a refusal raised once per changed value would otherwise repeat. This
 * one FORGETS an element at its teardown, so an element that returns is told again. Deduplicated on the code AND its
 * arguments, so a per-property refusal reports once per property.
 */
const refusedOnElement = new WeakMap<Element, Set<string>>();
const dedupedReject = (el: Element) => (code: string, args: readonly string[] = []): void => {
  let seen = refusedOnElement.get(el);
  if (!seen) refusedOnElement.set(el, (seen = new Set()));
  const key = args.length ? `${code}\u0000${args.join('\u0000')}` : code;
  if (seen.has(key)) return;
  seen.add(key);
  elementProblem(el, code, args);
};

/**
 * **The run-once latch, carried across rebuilds.** `run-once` means once EVER, and an attribute edit rebuilds the
 * element, so the latch travels outside it. Weak: an element leaving the page takes its latch with it, which is the
 * one legitimate reset.
 */
const latched = new WeakMap<Element, number>();

/**
 * **The shared lazy `when` observer.** `when` re-matches its selector when the element's OTHER attributes change (a
 * class toggle, typically), which the kernel's filtered observer cannot see. One observer, created at the first `when`
 * element and observing exactly those: a page without `when` never creates it.
 */
let whenObserver: MutationObserver | null = null;
const whenElements = new WeakMap<Element, Region>();

const observeWhen = (el: Element, region: Region): void => {
  whenElements.set(el, region);
  if (typeof MutationObserver !== 'function') return;
  whenObserver ??= new MutationObserver((records) => {
    const seen = new Set<Element>();
    for (const record of records) {
      const node = record.target as Element;
      if (seen.has(node)) continue;
      seen.add(node);
      whenElements.get(node)?.updateWhen(node);
    }
  });
  whenObserver.observe(el, { attributes: true });
};

/* ── one element ──────────────────────────────────────────────────────────── */

const joined = regrouping();

/** The pack's per-element setup, unchanged: parse in the element's region, add, wire property setups, and tear down. */
const attach = (el: Element, raw: string): (() => void) | undefined => {
  /** A split container's value is the pieces' TEMPLATE, not its own animation. */
  if (el.hasAttribute('data-vd-split')) return;
  const rejectFor = dedupedReject(el);
  const region = regionFor(el, (code, args) => elementProblem(el, code, args ?? []));

  forgetStagger();
  const parsed: ParsedElement | null = parseMotion(el, raw, region.parseContext);
  /** Parse-time reasons, dropped elements' too. */
  if (parsed) for (const r of parsed.rejected) rejectFor(r.code, [r.where ?? '', ...r.args]);
  else {
    for (const entry of region.parseContext.dropped) {
      if (entry.node === el) for (const r of entry.rejected) rejectFor(r.code, [r.where ?? '', ...r.args]);
    }
    return;
  }

  /**
   * THE SELF-FEED DIAGNOSIS, the static half of the oscillation guard (the runtime's flip breaker is the behavioral
   * half): an element that senses its own position while its gated animation translates it can carry its trigger line
   * inside its own travel, and wiggle at frame rate. Named at activation, with the fix in the prose.
   */
  if (__DEV__ && el.hasAttribute('data-vd-in-view') &&
    typeof parsed.settings['when'] === 'string' &&
    parsed.animations.some((a) => a.property.category === 'transform')) {
    rejectFor('motion-sensor-self-feed', [parsed.settings['when'] as string]);
  }

  const element = region.add(parsed, rejectFor, raw);
  if (!element) return;

  const was = latched.get(el);
  if (was !== undefined && element.runOnce) {
    element.runOnceRan = true;
    element.timelinePosition = was;
  }

  if (element.when) observeWhen(el, region);

  /** Properties that need more than a write path wire here: `path` resolves its offset-path, `frame` owns its drawer
   *  teardown. A rebuild on edit is their staleness story. */
  const propertyTeardowns: Array<() => void> = [];
  for (const animation of parsed.animations) {
    const wire = animation.property.setup;
    if (!wire) continue;
    const out = wire(el as HTMLElement, parsed.settings, rejectFor);
    if (typeof out === 'function') propertyTeardowns.push(out);
  }

  /** A member joining shifts its group's indices; the refresh is a curve refill. */
  const group = staggerHost(el);
  if (group) {
    region.refreshGroup(group);
    joined(el, group);
  }

  return () => {
    if (element.runOnceRan) latched.set(el, element.timelinePosition);
    whenElements.delete(el);
    refusedOnElement.delete(el);
    for (const off of propertyTeardowns) off();
    region.remove(el);
    const host = staggerHost(el);
    if (host) region.refreshGroup(host);
  };
};

/**
 * **The `motion-kinetics` seam**: the host hands it a scrub whose driver cannot play a key (`MotionDriver.needs`), and it
 * owns that element whole (`attach`). It is no driver of its own: an element reaches it only through a wired scroll or
 * pointer driver, so kinetics only adds options to them.
 */
const seam: MotionKinetics = {
  kind: 'kinetics',
  /**
   * A key its driver cannot play; a keyframe no CSS path writes (`kineticFrames`: paint's `shadow`, path's `path`, a band, a
   * `{ frames }` object); and, played, a list a transition cannot pass through (`shapesLost`). `text-shadow` and
   * `clip-path` are real CSS and stay the CSS path's.
   */
  takes: (parsed, need, kind) => need !== undefined || /*@__NOINLINE__*/ kineticFrames(parsed) || (kind === 'play' && /*@__NOINLINE__*/ shapesLost(parsed).length > 0),
  attach,
  /** The classic runtime's own override, reached only through the host's development-only `enableMotion()`. */
  force: __DEV__ ? forceClassic : undefined,
};

/** `./playback` asks when an element's play is over (`events.ts` WAIT): its region answers, if a ramp of its runs. */
const answer = (event: Event): void => {
  const { element, wait } = (event as CustomEvent<MotionWaitDetail>).detail;
  const host = element.closest(`[${CONFIG_ATTR}]`);
  /** The region it joined (`regionFor`): a group written on a member is not its own. */
  const region = host && host !== element ? regions.get(host) : pageRegion;
  for (const over of region?._arrivals(element) ?? []) wait(over);
};

/* ── the connector ────────────────────────────────────────────────────────── */

/**
 * `data-vd-motion-group`: a REGION for its descendants (axis, scroller, defaults). Regions are member-driven, so this
 * owns only the teardown: the container leaving destroys its region. A live edit of the attribute rebuilds this and
 * destroys the region; members re-attach on their own next rebuild.
 */
const group = {
  name: 'motion-group',
  priority: 20,
  init(el: Element) {
    return {
      destroy() {
        const region = regions.get(el);
        if (region) {
          regions.delete(el);
          region.destroy();
        }
      },
    };
  },
};

/** One pack's rows, functions and preset table, into the runtime this bundle carries (`register.ts`). */
const take = (item: VocabularyItem): number => accept(item, wireFunctions);

/**
 * Take the packs wired before this driver off the kernel's list and point its `push` here, or contribute the registrar
 * for packs wired after (`host/vocabulary.ts` has the shape).
 */
const takePacks = (seams: MotionKernelSeams): void => {
  const list = seams.seam(VOCABULARY) as VocabularyItem[] | VocabularyRegistrar | undefined;
  if (!list) {
    seams.contribute(VOCABULARY, { push: take });
    return;
  }
  if (!Array.isArray(list)) return;
  for (const item of list.splice(0)) take(item);
  list.push = take;
};

const connect = (options: KineticsOptions) => (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  resolveOptions(options);
  takePacks(seams);
  /** `enableMotion()` called before this driver was wired: honor it now (development only). */
  if (__DEV__ && (seams.seam('motion') as { forced?: () => boolean } | undefined)?.forced?.()) forceClassic();
  seams.directive(group);
  /** For as long as the kernel holds this driver, which is the page's life; wired again, the same listener is one. */
  if (typeof document !== 'undefined') document.addEventListener(WAIT, answer, true);
  /** `./keyframes` wired first holds the seam, and asks this one for what is not its own. A fresh object each time: it
   *  joins the seam by changing the one it finds there. */
  const first = seams.seam('motion-kinetics') as { next?: MotionKinetics; readonly kind: string } | undefined;
  if (first?.kind === 'keyframes') first.next = seam;
  else seams.contribute('motion-kinetics', { ...seam });
  /** The page's breakpoints, for a server pass in another bundle (`renderMotion`), which cannot read this module's. */
  seams.contribute('motion-scroll-breakpoints', () => breakpoints);
  /** Elements that started on a CSS driver before kinetics was wired, and need it, move to it now. */
  (seams.seam('motion') as { started?: (k: MotionKinetics) => void } | undefined)?.started?.(seam);
};

/**
 * **`kinetics` — bare, or `kinetics({ inertia, breakpoints, … })`.** Wired bare it takes the defaults; called with options
 * it answers the connector. The kernel calls a connector with its seams, which carry the `_$seams$` mark.
 * The two calls are typed apart, as `motionHost`'s are (`host.ts` MotionHost), so a strict project wires either.
 */
export const kinetics = ((options: KineticsOptions | MotionKernelSeams = {}): ((seams: MotionKernelSeams) => void) | void => {
  if ((options as MotionKernelSeams)._$seams$) return connect({})(options as MotionKernelSeams);
  if (__DEV__) warnUnknownOptions('motion', 'kinetics()', options, KINETICS);
  return connect(options as KineticsOptions);
}) as MotionKineticsModule;

type MotionKineticsModule = {
  (options?: KineticsOptions): (seams: MotionKernelSeams) => void;
  (seams: MotionKernelSeams): void;
};

export { MOTION_ATTR };
