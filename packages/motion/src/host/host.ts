/**
 * **`motion` — the lean host, wired into the directives kernel.** It registers the `data-vd-motion` directive and
 * does the part every driver shares: compile the value, write the element's rules into its own root, name them by
 * content, mark the element. What makes the element MOVE is a driver's (`intersection`, contributed as the kernel seam
 * `'motion-driver'`), and a host with no driver refuses by name rather than reading the element as something else.
 *
 * ```js
 * import { wireDirectives } from '@verajs/directives/core';
 * import { motionHost } from '@verajs/motion/host';
 * import { intersection } from '@verajs/motion/intersection';
 * wireDirectives([motionHost({ play: 0.6 }), intersection]);
 * ```
 *
 * **Order never matters.** Within one `wireDirectives` call the kernel runs every connector before it walks the
 * page, so the driver is there for the first element. Across separate calls, an element that arrived before any
 * driver waits here, and the driver's arrival starts every waiting element.
 *
 * The kernel owns trust: `data-vd-untrusted` and strict mode decide whether this directive runs at all, the same
 * as for every directive, so there is no motion-specific perimeter.
 */
import { diagnostic, warnUnknownOptions } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { MOTION_HOST } from '../options.js';
import { contentHash } from '../contentHash.js';
import { compile, isSetting, kindOf, leavesOpen, lineOf, loopLeftOut, object, read } from './compile.js';
import { deliveryFor, writeRule, forced, enableMotion as forceRoots } from './deliver.js';
import type { MotionCompiled, MotionDriver, MotionHostOptions, MotionKernelSeams, MotionKinetics, MotionVocabulary } from '../types.js';
import { needsKernel } from './kernel.js';

declare const __DEV__: boolean;

/**
 * The page's settings. Module-level because a page has one motion host, wired into its one kernel; `motionHost(options)`
 * sets them, and every element compiles against them.
 */
let settings: MotionHostOptions = {};

/** The kernel's seams, held from the wiring so a late driver can find the host and the host can find a driver. */
let wired: MotionKernelSeams | null = null;

/** A waiting element's value, the driver kind it waits for, and the teardown its late start gave it. */
type Waiting = { readonly value: string; readonly kind: MotionDriver['kind'] | 'kinetics'; stop?: () => void };

/** The seam each driver kind is contributed as, and the module a page wires for it (named when an element waits). */
const SEAM = { play: 'motion-driver', scroll: 'motion-driver-scroll', pointer: 'motion-driver-pointer' } as const;
const MODULE = { play: 'intersection', scroll: 'scroll', pointer: 'pointer' } as const;

/**
 * Elements that arrived before any driver, started when one is contributed. Module-level for the same reason as
 * `settings`; an element that leaves while waiting is removed by its own teardown.
 */
const waiting = new Map<Element, Waiting>();

/** A problem with an element, in development; production reports nothing, as the kernel does. */
const report = (element: Element, code: string, args: readonly string[]): void => {
  if (__DEV__) console.warn('%s', diagnostic('motion', `<${element.localName}>`, code, PROSE[code]?.(...args)));
};

/** Development only: whether kinetics itself is wired, on the seam or behind `./keyframes`. */
const hasKinetics = (seams: MotionKernelSeams): boolean => {
  const held = seams.seam('motion-kinetics') as MotionKinetics | undefined;
  return held !== undefined && (held.kind === 'kinetics' || held.next !== undefined);
};

/** What the wired modules give the compiler, read at each element so a module wired later is used from then on. */
export const vocabulary = (seams: MotionKernelSeams): MotionVocabulary => ({
  presets: seams.seam('motion-presets') as MotionVocabulary['presets'],
  lines: seams.seam('motion-preset-lines') as MotionVocabulary['lines'],
  ease: seams.seam('motion-springs') as MotionVocabulary['ease'],
  stagger: seams.seam('motion-stagger') as MotionVocabulary['stagger'],
});

/** The text a rule name hashes (`run` below builds the same one inline, for production). Development only. */
const textOf = (driver: MotionDriver, compiled: MotionCompiled): string =>
  driver.shape + (settings.allowUrls ? 1 : 0) + JSON.stringify(compiled);

/**
 * **Two different texts under one 64-bit name: refused and named, in DEVELOPMENT only** (2026-12-05). Marking the second
 * element would dress it in the first text's rules, a wrong animation nobody would trace. Production does not check: it
 * trusts the name (about 1 in 370 billion at ten thousand rules, contentHash.ts), because a collision is a pure function
 * of the motion texts, so a page that would collide in production collides the same way in development first, where
 * this names it. The one case development cannot show first is motion text built at runtime from data. Checking in
 * production too measured about +750 instructions per element that shares a motion (the held text is compared with a
 * fresh copy character by character) and +285 B kept per distinct motion, on v8. A name read back from a server sheet
 * holds `''` and adopts the first client text.
 */
const collides = (texts: Map<string, string>, name: string, text: string, element: Element): boolean => {
  const held = texts.get(name);
  if (held === text) return false;
  if (held === undefined || held === '') {
    texts.set(name, text);
    return false;
  }
  report(element, 'motion-rule-name-collision', [name]);
  return true;
};

/**
 * Compile, deliver, name, mark, and hand the element to the driver. Answers its teardown, or nothing when the
 * element cannot animate (the kernel then holds it, and runs this again only when the attribute is edited).
 *
 * `seams` is handed to the driver at each use (accepts, compiles, start, stop), never held by it: a driver looks up a seam
 * it needs (the tilt module's sources, kinetics) when an element needs it, so the order a page wires modules in never
 * matters.
 */
const run = (element: Element, parsed: Record<string, string>, words: MotionVocabulary, driver: MotionDriver, seams: MotionKernelSeams) => {
  /** The driver vets the keys it owns first (the scroll driver refuses the settings whose tier has not landed). */
  if (driver.accepts && !driver.accepts(parsed, (code, args) => report(element, code, args), seams)) return;
  /** Asked only for an element with keyframes: asking takes a place in the group, and a nested list's own setting is no item. */
  const step = parsed['keyframes'] === undefined ? null : words.stagger?.(element) ?? null;
  const compiled: MotionCompiled | null = compile(parsed, settings, words, step,
    (code, args) => report(element, code, args));
  if (!compiled) return;
  /** The driver's own fields, before the name (`MotionDriver.compiles`). */
  const own = driver.compiles?.(parsed, (code, args) => report(element, code, args), seams);
  if (own) Object.assign(compiled, own);
  const delivery = deliveryFor(element.getRootNode() as Document | ShadowRoot);
  if (!delivery) return;
  /**
   * Named so that equal names mean equal rules, even across two copies on one page (a widget's bundled host beside the
   * page's): **every input that changes what is written for the same compiled object is in the name.** That is the
   * driver's rule shape (`driver.shape`) and the URL setting, because `writeRule` refuses a fetching value again at
   * write time, on what the sheet serialized. The positioning setting is not: it refuses at compile, so it already
   * changes the compiled object.
   */
  const name = `vm${contentHash(driver.shape + (settings.allowUrls ? 1 : 0) + JSON.stringify(compiled))}`;
  if (!delivery.written.has(name)) {
    if (/*@__NOINLINE__*/ leavesOpen(compiled.when)) {
      if (__DEV__) report(element, 'motion-setting-selector', ['when']);
      return;
    }
    driver.rules(delivery, name, compiled, (parent, selector, declarations) =>
      writeRule(parent, selector, declarations, settings.allowUrls === true), settings.allowUrls === true);
    /** Written once its rules are: a rule that throws would leave the next element of the name marked, at rest for good. */
    delivery.written.add(name);
    if (__DEV__) delivery.texts!.set(name, textOf(driver, compiled));
  } else if (__DEV__ && collides(delivery.texts!, name, textOf(driver, compiled), element)) return;
  element.setAttribute('data-vm-motion', name);
  driver.start(element, compiled, lineOf(parsed) ?? 100, seams);
  return {
    destroy() {
      driver.stop(element, seams);
      element.removeAttribute('data-vm-motion');
    },
  };
};

/**
 * Hand an element to a driver that owns it whole (`MotionDriver.attach`): the driver parses the raw value itself, so
 * the host neither compiles it nor checks its keys, and every problem is reported once, by the driver.
 */
const attach = (element: Element, value: string, driver: Pick<MotionDriver, 'attach'>) => {
  const off = driver.attach!(element, value);
  return off && { destroy: off };
};

/**
 * Start an element under its driver. A key only kinetics plays (the driver's `needs` names it) hands the element to
 * kinetics whole, looked up now, never held, so wiring order never matters; without kinetics the CSS form plays what it
 * can (its `accepts` holds pin and anchor), and the element waits for kinetics to move to it.
 */
const begin = (element: Element, value: string, parsed: Record<string, string>, words: MotionVocabulary, driver: MotionDriver | MotionKinetics, seams: MotionKernelSeams) => {
  /** Kinetics itself (moving an element to it in `started`) owns the element whole. */
  if (driver.attach) return attach(element, value, driver);
  const kinetics = seams.seam('motion-kinetics') as MotionKinetics | undefined;
  const need = (driver as MotionDriver).needs?.(parsed);
  /** Whether it is kinetics' is kinetics' to say (`MotionKinetics.takes`), so a page without it carries none of the question. */
  if (kinetics?.takes(parsed, need, driver.kind as MotionDriver['kind'])) return attach(element, value, kinetics);
  if (__DEV__ && parsed['loop'] !== undefined) loopLeftOut(parsed, driver.kind as MotionDriver['kind'], seams, (code, args) => report(element, code, args));
  /** One caller, kept a call: pasted here as an IIFE it would build a function object per element (the host's no-arrow row). */
  const own = /*@__NOINLINE__*/ run(element, parsed, words, driver as MotionDriver, seams);
  return need ? hold(element, value, 'kinetics', own?.destroy) : own;
};

/**
 * Keep an element waiting for a module of `kind`, with the teardown of what plays it meanwhile (the CSS form, while it
 * waits for kinetics): the kernel holds THIS teardown for the element's life, so a late start puts its own in the slot.
 */
const hold = (element: Element, value: string, kind: Waiting['kind'], stop?: () => void) => {
  const slot: Waiting = { value, kind, stop };
  waiting.set(element, slot);
  return {
    destroy() {
      waiting.delete(element);
      slot.stop?.();
    },
  };
};

/** The directive: `data-vd-motion`, after state and split (45, the engine's own order). */
const directive = (seams: MotionKernelSeams) => ({
  name: 'motion',
  priority: 45,
  init(element: Element, value: string) {
    /** A split container's value is its pieces' template, not its own motion. A server pass serves the container, so its
     *  text waits at its start as one element; the pieces take over here, and with no split wired the text is simply shown. */
    if (element.hasAttribute('data-vd-split')) {
      if (__DEV__ && !seams.seam('motion-split')) report(element, 'motion-pack-unwired', ['', 'data-vd-split', 'split']);
      return element.removeAttribute('data-vm-motion');
    }
    const words = vocabulary(seams);
    const parsed = read(value, words, (code, args) => report(element, code, args));
    if (!parsed) return;
    /** One call, kept a call: pasted into init as an IIFE it built a function object per element (Chromium n1000 +4.9%, 2026-12-06). */
    const kind = /*@__NOINLINE__*/ kindOf(parsed);
    const driver = seams.seam(SEAM[kind]) as MotionDriver | undefined;
    if (driver) return begin(element, value, parsed, words, driver, seams);
    /** A call, kept a call: pasted, it was an arrow built per element in init (the host's no-arrow row). */
    if (/*@__NOINLINE__*/ isSetting(parsed)) return;
    /** Kinetics wired alone plays nothing: it adds to a scroll or pointer driver, so the page is told which to wire. */
    if (__DEV__) report(element, kind !== 'play' && hasKinetics(seams) ? 'motion-kinetics-without-driver' : 'motion-no-driver', [MODULE[kind]]);
    return hold(element, value, kind);
  },
});

/**
 * Wire the host into a kernel: the directive, and the `'motion'` seam. A driver wired late starts what waited through
 * it, and a module that reads a motion value (stagger reads its parent's) uses the host's own `object` reader, so it
 * carries no parser of its own.
 */
const connect = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  wired = seams;
  seams.directive(directive(seams));
  /**
   * `settings` rides the seam for the server pass (`serve.ts`): each bundle inlines its own copy of this module, so the
   * page's `motionHost({ … })`, called on the client bundle's copy, reaches a server bundle only through the seam.
   */
  seams.contribute('motion', { started, object, forced: __DEV__ ? forced : undefined, settings: () => settings });
};

/**
 * **A driver has arrived: start every element that waited for its kind.** Called by a driver wired after the host; a
 * driver wired with it, or before it, finds nothing waiting.
 */
const started = (driver: MotionDriver | MotionKinetics): void => {
  if (!wired) return;
  for (const [element, slot] of waiting) {
    /** Only its own kind: a play driver arriving never starts an element that asked to be scrubbed by scroll. */
    if (slot.kind !== driver.kind) continue;
    waiting.delete(element);
    /** An element the CSS form was playing while it waited for kinetics stops there first. */
    slot.stop?.();
    const words = vocabulary(wired);
    const parsed = read(slot.value, words, (code, args) => report(element, code, args));
    if (parsed) slot.stop = begin(element, slot.value, parsed, words, driver, wired)?.destroy;
  }
};

/**
 * **`motionHost` — bare, or `motionHost({ play, allowUrls, allowPositioning })`.** Wired bare, it takes the defaults; called with options, it
 * sets the page's and answers the connector. The kernel calls a connector with its seams, which carry the
 * `_$seams$` mark; that mark is how the two calls are told apart.
 */
export const motionHost = ((options: MotionHostOptions | MotionKernelSeams = {}): ((seams: MotionKernelSeams) => void) | void => {
  if ((options as MotionKernelSeams)._$seams$) return connect(options as MotionKernelSeams);
  /** Not named as motionHost()'s: motion() and motionLite() hand theirs on to it. */
  if (__DEV__) warnUnknownOptions('motion', 'host options', options, MOTION_HOST);
  settings = options as MotionHostOptions;
  return connect;
}) as MotionHost;

/**
 * The two call forms, typed apart: called with options, `motionHost` answers the connector; called by the kernel with its
 * seams, nothing. One union return left `wireDirectives([motionHost({ play: 0.6 }), intersection])`, the line this README
 * leads with, failing to compile in a strict project (`void` is not wirable). Types only: the emitted code is the same.
 */
type MotionHost = {
  (options?: MotionHostOptions): (seams: MotionKernelSeams) => void;
  (seams: MotionKernelSeams): void;
};

/**
 * **Show motion even while the system asks for less — in DEVELOPMENT only** (the force override is development-only,
 * 2026-11-30): the host's roots, and kinetics' elements through its `force` (the classic runtime's own
 * override, reached only from here, so production carries none of it). Kinetics wired later asks the host's
 * `forced()` when it connects.
 */
export const enableMotion = (): void => {
  if (__DEV__) {
    forceRoots();
    (wired?.seam('motion-kinetics') as { force?: () => void } | undefined)?.force?.();
  }
};
