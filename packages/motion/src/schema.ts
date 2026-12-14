import type { Band, InsertMap, PositionUnit, PropertyDef, Range, RawKeyframe, Refusal, SettingDef, Unit, Wirable, WirableFactory, WirableTree } from './types.js';
import { diagnostic, thrownMessage } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
/**
 * The single source of truth for the motion vocabulary.
 *
 * Everything that needs to know what is animatable derives from this file: the
 * object parser, GUI editor controls, and the docs. One definition, many
 * consumers, so they cannot drift.
 *
 * Ported from `@verajs/motion`'s schema in the phase-4 fold-in (design §16b).
 * What changed and what deliberately did not: the vocabulary now names object
 * KEYS rather than attributes — the whole animation lives in one
 * `data-vd-motion` value — so the attribute-prefix machinery is gone and
 * `parseKeyName` replaces `parseAttributeName` minus the prefix check. The
 * value grammar (keyframes, bands, positions, measures) is UNCHANGED — it
 * moved from attribute values to object values, byte for byte. `wireMotion`
 * is gone: vocabulary modules are engine CONNECTORS now, and they register
 * through `registerVocabulary` below, which keeps wireMotion's exact
 * flattening, factory, clash and shape-refusal behavior.
 *
 * Key grammar, inside `data-vd-motion="{ … }"`:
 *
 *   <property>: '<value>'            end value (sugar)
 *   <property>: '<pos> <value>, …'   keyframes: position then value
 *   <property>: '… ; [a-b]: …'       a width band, merged over the base
 *   <property>-<name>: '…'           the same, at a registered breakpoint
 *   <property>: { frames: '…', ease: '…' }   per-property easing (nested form)
 *   <setting>: '<value>'             element-level setting
 *
 * A position always carries a unit; a value may or may not. That one rule is
 * what keeps a lone number unambiguously a value, so the sugar and the list
 * form can coexist.
 *
 * Positions use standard CSS units — `%` `vh` `vw` `px` `rem`. `%` is a
 * percentage of the range `scroll` names, which is what CSS's own `animation-range` means by a
 * percentage of `cover`. Positions run 0-100, like CSS keyframes; the out-of-range spellings live
 * on `scroll` instead — see MIN_PERCENT.
 *
 * The category (transform / filter / …) is deliberately absent from the key:
 * `translate-y` is always a transform, so it is derived here rather than
 * repeated in every animation on the page.
 */

/** Re-exported so a module names one import, not two. */

/**
 * Page-level problems (a clash, a broken factory) reach the engine's
 * rejections through this seam rather than an import: motion is an
 * ADDITIVE bundle and must import nothing from the engine, so the engine's
 * `reject` arrives through the connector's seams at wiring time. Before
 * wiring, the fallback still speaks — a problem is never dropped.
 */
/**
 * **One motion problem as one console line** — the fallback reporter's and the server-written script's (`ssr.ts`), so
 * the format has one home. Development: the sentence from motion's own table, `[vera] motion: <subject> — … (code)`.
 * Production: the bare code with its arguments, `[vera] <code>: <subject> (<args>)` — the byte rule, measured
 * 2026-10-09 against the link form (+12 B on what was then vera-motion.min.js, where this ties the old line) and the bare code
 * without the arguments (16 B smaller, but production would stop naming what it already names).
 */
export const problemLine = (code: string, args: readonly string[], subject: string): string =>
  __DEV__
    ? diagnostic('motion', subject, code, PROSE[code]?.(...args))
    : `[vera] ${code}: ${subject}${args.length ? ` (${args.join(', ')})` : ''}`;
/** `cause` — what was thrown, when one caused the problem — rides beside the line on the '%s' path (one report, the
 *  error and its stack with it); it is console-only. */
let report: (code: string, args: readonly string[], element?: Element, cause?: unknown) => void = (code, args, element, cause) => {
  console.warn('%s', problemLine(code, args, element ? `<${element.localName}>` : 'the page'), ...(cause === undefined ? [] : [cause]));
};
export const setProblemReporter = (fn: typeof report): void => {
  report = fn;
};
/** A page-level problem — no element to hang it on. Codes, like everything else here. */
export const pageProblem = (code: string, args: readonly string[] = [], cause?: unknown): void => report(code, args, undefined, cause);
/** A problem WITH a culprit — the verify instrument's shape: on a page of fifty motions, the
 *  report is only actionable if it names which one the cascade squashed. The element rides the
 *  reporter seam as an optional third argument, so an element-less reporter is unaffected. */
export const elementProblem = (element: Element, code: string, args: readonly string[] = []): void =>
  report(code, args, element);

/**
 * **Keyframe positions are 0-100%, exactly like CSS `@keyframes`.**
 *
 * They used to run -300..300, on the reasoning that a value could extrapolate beyond the range. It
 * bought nothing: `'-50% 0, 150% 1'` produces 0.25 to 0.75 across the range, which is
 * `'0% 0.25, 100% 0.75'` said longer. What it COST was the ability to emit these as real CSS
 * keyframes without rescaling every position against a computed span — the obstacle that stood in
 * the way of handing the write path to the platform.
 *
 * The extrapolation range belongs on `scroll`, where it is a genuine capability: `scroll: '150%'`
 * means "begin when the element's top is half a viewport below the fold", which has no in-range
 * spelling. `place()` allows ±3 there and keeps doing so.
 *
 * One caveat, recorded rather than hidden: with a NON-LINEAR ease the two spellings are not exactly
 * equivalent, because sampling a cubic across a wider span is a different curve than that cubic
 * between remapped endpoints. Reachable by choosing a different easing, and not worth the rescaling.
 */
export const MIN_PERCENT = 0;
export const MAX_PERCENT = 100;

export const CATEGORIES = [
  'transform',
  'filter',
  'border',
] as const;


/**
 * Unit allowlist. A fixed list is a security boundary, not a convenience:
 * unit strings are never passed through from an authored value.
 */
export const UNITS = ['px', 'deg', '%', 'rem', 'em', 'vh', 'vw', ''] as const satisfies readonly Unit[];
/** BOTH directions pinned: the satisfies above refuses an array member outside the union; this
 *  refuses a union member missing from the array. The literal unions live in types.ts (which
 *  imports nothing), the runtime data here — drift is a compile error, not a review item. */
type _UnitsExhaustive = Unit extends (typeof UNITS)[number] ? true : never;
const _unitsExhaustive: _UnitsExhaustive = true;
void _unitsExhaustive;


/** Prefix a nested refusal with the key that contained it. */
export const at = (key: string, r: Refusal): Refusal => ({ ...r, where: r.where ? `${key}: ${r.where}` : key });

const LENGTH_UNITS = ['px', 'rem', 'em', '%', 'vh', 'vw'] as const;
const NO_UNITS = [''] as const;

export const PROPERTIES = [
  // transform
  { key: 'translate-x', category: 'transform', cssFunction: 'translateX', defaultUnit: 'px', units: LENGTH_UNITS, initial: 0 },
  { key: 'translate-y', category: 'transform', cssFunction: 'translateY', defaultUnit: 'px', units: LENGTH_UNITS, initial: 0 },
  { key: 'translate-z', category: 'transform', cssFunction: 'translateZ', defaultUnit: 'px', units: LENGTH_UNITS, initial: 0 },
  { key: 'rotate',      category: 'transform', cssFunction: 'rotate',     defaultUnit: 'deg', units: ['deg'], initial: 0 },
  { key: 'rotate-x',    category: 'transform', cssFunction: 'rotateX',    defaultUnit: 'deg', units: ['deg'], initial: 0 },
  { key: 'rotate-y',    category: 'transform', cssFunction: 'rotateY',    defaultUnit: 'deg', units: ['deg'], initial: 0 },
  { key: 'scale',       category: 'transform', cssFunction: 'scale',      defaultUnit: '',   units: NO_UNITS, min: 0, initial: 1 },
  { key: 'scale-x',     category: 'transform', cssFunction: 'scaleX',     defaultUnit: '',   units: NO_UNITS, min: 0, initial: 1 },
  { key: 'scale-y',     category: 'transform', cssFunction: 'scaleY',     defaultUnit: '',   units: NO_UNITS, min: 0, initial: 1 },
  { key: 'skew-x',      category: 'transform', cssFunction: 'skewX',      defaultUnit: 'deg', units: ['deg'], initial: 0 },
  { key: 'skew-y',      category: 'transform', cssFunction: 'skewY',      defaultUnit: 'deg', units: ['deg'], initial: 0 },

  // filter
  { key: 'opacity',    category: 'filter', cssFunction: 'opacity',    defaultUnit: '',  units: NO_UNITS, min: 0, max: 1, initial: 1 },
  { key: 'blur',       category: 'filter', cssFunction: 'blur',       defaultUnit: 'px', units: ['px', 'rem', 'em'], min: 0, initial: 0 },
  { key: 'brightness', category: 'filter', cssFunction: 'brightness', defaultUnit: '',  units: NO_UNITS, min: 0, initial: 1 },
  { key: 'contrast',   category: 'filter', cssFunction: 'contrast',   defaultUnit: '',  units: NO_UNITS, min: 0, initial: 1 },
  { key: 'saturate',   category: 'filter', cssFunction: 'saturate',   defaultUnit: '',  units: NO_UNITS, min: 0, initial: 1 },
  { key: 'grayscale',  category: 'filter', cssFunction: 'grayscale',  defaultUnit: '',  units: NO_UNITS, min: 0, max: 1, initial: 0 },

  // border
  /**
   * All four corners at once. Declared *before* the individual corners on
   * purpose: apply order follows this table, so writing the shorthand first
   * lets a specific corner override it, which is the way round CSS itself
   * works and the way an author expects.
   */
  { key: 'radius',              category: 'border', cssProperty: 'border-radius',              defaultUnit: 'px', units: LENGTH_UNITS, min: 0, initial: 0 },
  { key: 'radius-top-left',     category: 'border', cssProperty: 'border-top-left-radius',     defaultUnit: 'px', units: LENGTH_UNITS, min: 0, initial: 0 },
  { key: 'radius-top-right',    category: 'border', cssProperty: 'border-top-right-radius',    defaultUnit: 'px', units: LENGTH_UNITS, min: 0, initial: 0 },
  { key: 'radius-bottom-left',  category: 'border', cssProperty: 'border-bottom-left-radius',  defaultUnit: 'px', units: LENGTH_UNITS, min: 0, initial: 0 },
  { key: 'radius-bottom-right', category: 'border', cssProperty: 'border-bottom-right-radius', defaultUnit: 'px', units: LENGTH_UNITS, min: 0, initial: 0 },
] as const satisfies readonly PropertyDef[];

/**
 * Every pre-fold capability is accounted for: what is not in this table ships
 * as a vocabulary module (`path`, `frame`, the paint keys). Nothing is listed
 * here without an apply path — a key that parses cleanly and then does
 * nothing is a worse failure than a clear rejection.
 */

type PropertyName = (typeof PROPERTIES)[number]['key'];

const BY_KEY = new Map<string, PropertyDef>(
  PROPERTIES.map((p) => [p.key, p as PropertyDef])
);

/** The definition for a key name, or undefined if there is none. */
export const getProperty = (name: string): PropertyDef | undefined => BY_KEY.get(name);

/**
 * Declaration order, used to compose transform strings deterministically.
 *
 * CSS transform functions do not commute — `translate` then `rotate` is a
 * different result from `rotate` then `translate`. The table above is ordered
 * translate -> rotate -> scale -> skew, the usual convention, and this makes
 * that ordering authoritative regardless of the order keys appear in the
 * authored object.
 */
const ORDER = new Map<string, number>(PROPERTIES.map((p, index) => [p.key, index]));

/**
 * A property's index in `PROPERTIES`, which is the order it must be written to
 * the DOM in. CSS transform functions do not commute, so this is load-bearing
 * rather than cosmetic.
 */
export const propertyOrder = (property: PropertyDef): number =>
  ORDER.get(property.key) ?? Number.MAX_SAFE_INTEGER;

/**
 * Every property the runtime currently knows — built-ins and wired modules
 * alike. A function rather than an array because wiring happens at page load:
 * a value captured at import time would be the built-in table again, which is
 * the bug this exists to avoid.
 */
export const properties = (): readonly PropertyDef[] => [...BY_KEY.values()];

/** Whether a name is an animatable property. A type guard for GUI narrowing. */
export const isProperty = (name: string): name is PropertyName => BY_KEY.has(name);


/**
 * Every numeric setting carries bounds, for the same reason every property
 * does: an authored value is untrusted, and a number with no ceiling reaches
 * the DOM as one. Measured, before they existed: `speed="99999999"` produced
 * `transition-duration: 1e+08s`, freezing the element's transform and filter
 * permanently; `frame-pad="10000000"` made `padStart` allocate a 10 MB string
 * for every frame drawn.
 */
export const SETTINGS = [
  /**
   * How much the element resists the scroll position it is told to be at, in
   * seconds. `0` tracks scroll exactly. **This concept has one name here:
   * inertia** — not momentum, damping, smoothing, `scrub` or `lerp`.
   * An hour is already absurd; beyond it is an attack.
   */
  { key: 'inertia', type: 'number', min: 0, max: 3600 },
  /**
   * Pin the element to the viewport while its animation runs, then release
   * it. The value is the distance from the leading edge of the scrollport;
   * which edge follows the region's axis. Implemented as `position: sticky`,
   * which is correct by construction — the element never leaves the layout
   * flow, so content after it neither jumps when it attaches nor collapses
   * when it releases.
   */
  { key: 'pin', type: 'length' },
  /**
   * Depth for the 3D transform properties, as a distance from the viewer.
   * Without it `translate-z` is **inert** — measured: `translateZ(200px)`
   * leaves a 100x100 box at exactly 100x100 with no perspective ancestor, and
   * doubles it with one. Applied as the `perspective()` transform *function*
   * on the element itself, so an author needs no cooperation from the
   * surrounding markup.
   */
  /**
   * Strictly positive by its own parse: `perspective(0)` and negatives are invalid CSS, and an
   * invalid function silently drops the WHOLE transform declaration — the element loses its
   * animation with nothing said, which is the worst failure shape this grammar knows. The
   * setting is the SELF vanishing point (the function form); a shared-scene vanishing point is
   * the parent's `perspective` property, written as ordinary CSS.
   */
  { key: 'perspective', type: 'length', code: 'motion-setting-perspective',
    parse: (raw) => {
      const m = /^(\d*\.?\d+)(px|rem|em|vh|vw)?$/.exec(raw.trim());
      return m && Number(m[1]) > 0 ? `${m[1]}${m[2] ?? 'px'}` : null;
    } },
  /** Per-category overrides, so one element can move fast and fade slowly. */
  { key: 'transform-inertia', type: 'number', min: 0, max: 3600 },
  { key: 'filter-inertia', type: 'number', min: 0, max: 3600 },
  /**
   * The shape of the *inertia* — the CSS timing function of the transition
   * that carries the element to where scroll says it should be. Compositor
   * side; nothing in JS evaluates it. Because the runtime rewrites that
   * transition's target every frame, only the first ~17% of the curve is ever
   * traversed, so what this really controls is how stiffly the element
   * chases. Measured at `inertia: 0.1`: `ease-in` trails by 113px mid-scroll,
   * the default by 8px.
   */
  { key: 'inertia-ease', type: 'easing' },
  /**
   * The shape of the *curve* — the relationship between scroll position and
   * value. `linear` by default. This cannot be handed to CSS: a transition
   * runs on a timer and has no way to ask where the scrollbar is, and the one
   * CSS mechanism that does know (`animation-timeline`) cannot be damped.
   * Applies per segment, as `@keyframes` does — and per PROPERTY when the
   * nested value form carries its own `ease`, which overrides this one for
   * that property alone (the fold-in's addition; the curve engine always
   * supported it).
   */
  { key: 'ease', type: 'easing' },
  /**
   * **The RANGE an animation's percentages are measured across** (Brian, 2026-09-08).
   *
   * A percentage was a fraction of one fixed thing — the element's own transit — so where `35%`
   * landed on screen depended on the element's height AND the viewport's, and *"fade in at 60% down
   * the screen"* had no portable spelling at all: measured, it is 18.8% in an 800px viewport and
   * 21.1% in a 1000px one. Naming the ends fixes that. Percentages stay a fraction of the range;
   * the range becomes something you can say out loud.
   *
   * **`scroll` names where the animation begins and ends. Scrubbing spreads it across that span;
   * playing runs it at each end.** One sentence, two modes, the same two positions — which is why
   * this is one key and not the `start`/`end` pair it replaces. `scroll:` and `play:` then read as
   * two answers to one question, where `start`/`end`/`play` left the relationship invisible.
   *
   * Each half is `"<edge> <viewport position>"` — the element edge, and where in the viewport it
   * sits when that end is reached — or ONE token for the leading edge. Defaults are `start bottom`
   * and `end start`: the element's own transit, scaled to its height.
   *
   *   scroll: '70%, 50%'          top from 70% down the screen to 50% — a fixed slice, any height
   *   scroll: 'top 60%'           begins when this element's top is 60% down; default end
   *   scroll: 'top top, bottom bottom'   the span a sticky element is pinned for
   *   anchor: '#section'          measure against a section instead, for a sticky child
   *   anchor: 'closest(.card)'    measure against the nearest ANCESTOR matching it — what a
   *                               component inside a repeated section needs, where `#section`
   *                               would resolve every copy to the first one on the page
   *
   * With `play`, the two halves are the two EVENTS rather than the ends of a span: in at the first,
   * out (reversed) at the second. One half means one threshold, crossed both ways.
   */
  { key: 'anchor', type: 'selector', parse: (raw) => parseAnchor(raw) },
  { key: 'scroll', type: 'range', parse: (raw) => parseScrollRange(raw) },
  /**
   * **Seconds, and its presence is what makes this a play rather than a scrub.** Seconds because
   * `inertia` is seconds; two durations in one object differing by 1000x with neither carrying a
   * unit is a bug factory.
   *
   * A play runs its keyframes over time when a threshold is crossed; a scrub tracks scroll
   * position. `inertia` names the same transition a play's duration does, so the two together are a
   * contradiction and are refused rather than silently ranked.
   */
  { key: 'play', type: 'number', min: 0, max: 3600 },
  /**
   * **Writes this element's progress to a custom property, so CSS can read it.** Names the property
   * rather than taking a boolean, which is what makes it usable: the author picks a name their own
   * stylesheet already talks about, and there is no framework-chosen identifier to collide with.
   *
   *   data-vd-motion="{ scroll: '70%, 30%', progress: '--p' }"
   *   .bar { transform: scaleX(var(--p, 0)) }
   *
   * **Opt-in on purpose.** It is one `setProperty` per element per frame, which is nothing for one
   * element and measurable for three hundred — so a page that does not read it does not pay for it.
   *
   * The point of it is reach rather than convenience: the animatable-property table is a closed
   * list, and a progress value in CSS is not. Gradients, `box-shadow`, `clip-path`, a color mix,
   * anything `calc()` can touch — all of it becomes reachable without this package growing a
   * vocabulary entry for each. It is also the seam pointing TOWARD the platform: a page can move its
   * visual layer into CSS while keeping the range naming, `anchor`, gating and regions from here.
   */
  { key: 'progress', type: 'string', code: 'motion-setting-progress',
    parse: (raw) => (/^--[\w-]+$/.test(raw.trim()) ? raw.trim() : null) },
  /**
   * **A fourth way to drive the same timeline `scroll` drives** (SPEC-POINTER): the pointer's
   * position becomes the progress. `'x' | 'y' | 'distance'`, or a SOURCE CHAIN —
   * `pointer: 'x, scroll'`, the font-family idiom, first-available-wins — whose entries may end
   * in `scroll` as the fallback for coarse-pointer devices. Deliberately RUNTIME vocabulary:
   * it never joins the marker hash, so a scroll element and a pointer element with identical
   * keyframes share one rule. Shape only here (known words); the named refusals — duplicates,
   * a rest token, scroll leading — live with the other combination checks in parse.
   */
  { key: 'pointer', type: 'string', code: 'motion-setting-pointer',
    parse: (raw) => {
      const tokens = raw.trim().split(/[\s,]+/).filter(Boolean);
      if (!tokens.length) return null;
      for (const token of tokens) {
        if (token !== 'x' && token !== 'y' && token !== 'distance' && token !== 'scroll' && token !== 'rest') return null;
      }
      return tokens.join(', ');
    } },
  { key: 'run-once', type: 'boolean' },
  /**
   * **Where the element rests under reduced motion** (a visitor's `prefers-reduced-motion: reduce`): `'start'`, `'end'`
   * or a progress from 0 to 1. With no `hold`, a transition or a play rests at its end, and a scrub rests where it would
   * be with the element centered in the viewport. Runtime vocabulary only: it never joins the marker hash, because the
   * rest is written per element (an inline `--vm-rest`, or the hold-start attribute for a transition), so two elements
   * differing only in `hold` share every rule. A unit (`'50%'`, `'0.5s'`), a number outside 0–1 or any other word is
   * refused by name, and the element keeps its default rest.
   */
  { key: 'hold', type: 'string', code: 'motion-setting-hold',
    parse: (raw) => {
      const word = raw.trim();
      if (word === 'start') return 0;
      if (word === 'end') return 1;
      const number = cssNumber(word);
      return number !== null && number >= 0 && number <= 1 ? number : null;
    } },
  /**
   * The THIRD destination for the element's number: a registered JavaScript function, for
   * everything CSS cannot do at all — a canvas frame, text content, WebGL, audio. The attribute
   * NAMES the function (`wireFunctions({ drawFrame: (el, p) => … })` registers it from page code) and
   * never contains one: attribute text is CMS-editable, and a value that could carry a function
   * body would hand it the whole DOM API. The escape hatch, not the road — a motion function is a per-frame
   * JS call, the cost the generated path exists to remove.
   */
  { key: 'function', type: 'string', code: 'motion-setting-function',
    parse: (raw) => (/^[A-Za-z_$][\w$-]*$/.test(raw.trim()) ? raw.trim() : null) },
  /**
   * **Gates the animation; it does not replace the driver.** While the element matches, it animates
   * normally — scrubbing on scroll, or playing if `play` is set; while it does not, it rests at its
   * start. A list is allowed — `when` is evaluated with `matches()`, where `a, b` means "either".
   *
   * It used to REPLACE the scroll driver, jumping the element end-to-end on a match. That was one
   * key answering two independent questions — *under what condition is this active* and *what drives
   * the progress* — and one key cannot express two orthogonal choices. The old behavior is still
   * expressible and now says so out loud: `when: '.open', play: 0.6`.
   */
  { key: 'when', type: 'selector', parse: (raw) => parseSelector(raw, true) },
  /**
   * Offsets each animated descendant's keyframes by `index x value`, so a row
   * of cards arrives one after another instead of in unison. It goes on the
   * **parent**, which is the only place it can: the whole point is the
   * relationship between siblings. `%` by default, and any position unit is
   * accepted — the offset is normalized against geometry exactly as a
   * keyframe position is.
   */
  { key: 'stagger', type: 'offset' },
  { key: 'will-change', type: 'boolean' },
  { key: 'transform-origin', type: 'origin' },
] as const satisfies readonly SettingDef[];

const BY_SETTING = new Map<string, SettingDef>(
  SETTINGS.map((setting) => [setting.key, setting as SettingDef])
);

/** Every setting the runtime currently knows, modules included. */
export const settings = (): readonly SettingDef[] => [...BY_SETTING.values()];

/** The definition for a setting name, or undefined. Includes anything wired. */
export const getSetting = (name: string): SettingDef | undefined => BY_SETTING.get(name);
/** Whether a name is an element-level setting rather than an animatable property. */
export const isSetting = (name: string): boolean => BY_SETTING.has(name);

/**
 * The property a RETIRED `property-breakpoint` key named — detection only, so the refusal can say
 * what to write instead. The form is no longer parsed.
 *
 * It expressed exactly what a width band expresses and nothing more, in a second grammar: bands
 * already cover the no-base "only on small screens" shape, and now take the same registered names.
 * It was also the form that silently lost a value when one variant was written without its siblings.
 *
 * Retiring it deletes a hazard with it. A key had to be split on its LAST `-` and matched
 * exact-name-first, because several property names end in something that could be an alias —
 * `rotate-x`, `path-rotate`, `frame-ext` — so registering a breakpoint called `x` made `rotate` at
 * that band unwritable. A band carries its name in brackets and cannot collide with a property name
 * at all.
 */
export const retiredSuffix = (
  name: string,
  breakpoints?: ReadonlyMap<string, Range>
): { property: string; band: string } | null => {
  const cut = name.lastIndexOf('-');
  if (cut < 0 || !breakpoints) return null;
  const band = name.slice(cut + 1);
  const property = name.slice(0, cut);
  return breakpoints.has(band) && BY_KEY.has(property) ? { property, band } : null;
};

/**
 * Says so when a registration replaces one that was already there.
 *
 * The registry is a `Map` keyed by name, so the last writer wins — and a
 * module registering `opacity` silently replaced the built-in page-wide.
 * Reported rather than refused: replacing a built-in deliberately is a thing
 * this vocabulary invites third parties to do, and a refusal would decide
 * that for them. What is not acceptable is doing it by accident and never
 * finding out.
 *
 * **Identity, not equality.** Wiring one module twice re-registers the *same*
 * descriptor objects, which is idempotent and not a clash. A factory called
 * twice makes new ones, and those do clash: two `sequence()` instances each
 * keep their own drawer state and only one of them is reachable.
 */
const clash = (prior: unknown, next: unknown, kind: string): void => {
  if (prior && prior !== next) {
    pageProblem('motion-vocabulary-replaced', [(next as { key: string }).key, kind]);
  }
};

/**
 * Installs vocabulary modules, first-party or third-party — the registration
 * half of what `wireMotion` used to be. The public door is `wireDirectives`:
 * each vocabulary module is an engine CONNECTOR whose body calls this, so
 * `wireDirectives([motion, paint, sequence({ allowedOrigins })])` reads like
 * every other wiring on the page. The flattening, the optional-call factory
 * allowance, the not-a-module refusal and the clash report are wireMotion's
 * own, kept exactly.
 */
export const registerVocabulary = (item: WirableTree): void => {
  for (const one of ([item] as unknown[]).flat(Infinity) as Wirable[]) {
    /**
     * A module that takes options is a factory, and calling it is optional.
     * A factory that throws — bad options, a bug in a third-party module —
     * costs the page that module, not the page.
     */
    if (typeof one === 'function') {
      try {
        registerVocabulary((one as WirableFactory)());
      } catch (error) {
        pageProblem('motion-vocabulary-factory-threw', [thrownMessage(error)]);
      }
      continue;
    }

    /** Something that is not a descriptor at all — a default import of a named
     *  export is `undefined`, which is the ordinary way to get this wrong. */
    if (!one || typeof one !== 'object' || !('on' in one || 'key' in one)) {
      pageProblem('motion-not-a-module', [String(one)]);
      continue;
    }

    /**
     * A descriptor is anything that names an insert point, and that is tested
     * first — a module may one day be both, and testing the other way round
     * would silently install it as the wrong thing.
     */
    if ('on' in one) {
      const chain = INSERTS.get(one.on) ?? [];
      /** By identity, so wiring one module twice is a no-op here too. */
      if (!chain.includes(one.fn)) chain.push(one.fn);
      INSERTS.set(one.on, chain);
    }
    /**
     * A setting declares a `type`; a property declares a `category`. That is
     * the whole distinction, and it is checked rather than guessed. **Both is
     * not a third kind, it is a mistake**, and resolving it by which line
     * comes first is the worst of the three options.
     */
    else if ('type' in one && 'category' in one) {
      pageProblem('motion-setting-and-property', [one.key]);
    }
    else if ('type' in one) {
      clash(BY_SETTING.get(one.key), one, 'setting');
      BY_SETTING.set(one.key, one);
    }
    /**
     * And a property has to be able to write something. With no `cssProperty`,
     * no `cssFunction` and no `apply`, it parses values and puts them nowhere:
     * the key is accepted, nothing is reported, and nothing moves.
     */
    else if (!('cssProperty' in one) && !('cssFunction' in one) && !('apply' in one)) {
      pageProblem('motion-property-writes-nothing', [one.key]);
    }
    else {
      clash(BY_KEY.get(one.key), one, 'property');
      BY_KEY.set(one.key, one);
      if (!ORDER.has(one.key)) ORDER.set(one.key, ORDER.size);
    }
  }
};


/**
 * A chain per insert point, not one function. Two modules commonly want the
 * same point — `split` and `sequence` both need a `teardown` — and a single
 * slot meant the second silently replaced the first.
 */
const INSERTS = new Map<keyof InsertMap, InsertMap[keyof InsertMap][]>();

/**
 * Everything wired into an insert point, in the order it was wired. A
 * notification point (`prepare`, `release`, `teardown`) runs every entry; a
 * resolver (`easing`) takes the first that answers.
 */
export const insert = <K extends keyof InsertMap>(name: K): InsertMap[K][] =>
  (INSERTS.get(name) ?? []) as InsertMap[K][];

/** Units a keyframe POSITION may use. All standard CSS — nothing to learn. */
export const POSITION_UNITS = ['%', 'vh', 'vw', 'px', 'rem'] as const;


/** Absolute positions are capped so a typo cannot ask for a kilometre of scroll. */
const MAX_ABSOLUTE_POSITION = 100000;

/**
 * Caps on how many things one value may declare. Property *values* are
 * range-checked; the *counts* were once unbounded, which is the same hole one
 * level up: measured, 200,000 keyframes in a single value parse in 92 ms and
 * produce a curve `evaluate` then scans on every frame. Ten is a busy
 * animation; these are generous by two orders of magnitude and still bound
 * the work.
 */
export const MAX_KEYFRAMES = 256;
export const MAX_BANDS = 32;


/**
 * Parses a range prefix: `[200-500]` closed, `[500+]` open at the top. There
 * is no `[-500]` form — an open bottom is `[0-500]`, which is one character
 * longer and cannot be misread as negative five hundred.
 */
export const parseRange = (
  raw: string,
  breakpoints?: ReadonlyMap<string, Range>
): Range | null => {
  const closed = /^\[\s*(\d+)\s*-\s*(\d+)\s*\]$/.exec(raw);
  if (closed) {
    const min = Number(closed[1]);
    const max = Number(closed[2]);
    return max >= min ? { min, max } : null;
  }
  const open = /^\[\s*(\d+)\s*\+\s*\]$/.exec(raw);
  if (open) return { min: Number(open[1]), max: Infinity };
  /**
   * **A registered name, which is the form to write.** `[mobile]` says what the band is FOR where
   * `[0-640]` says only what it measures, and the numbers then live in one place — the `breakpoints`
   * option — instead of being retyped at every call site and drifting.
   *
   * This is also the mechanism that let the key-suffix form (`translate-x-mobile`) be retired: it
   * expressed exactly this and nothing more, in a second grammar, and it silently lost a value when
   * one variant was written without its siblings.
   */
  const named = /^\[\s*([a-z][\w-]*)\s*\]$/i.exec(raw);
  /** Matched exactly as registered, the way the suffix form did — case-folding here would accept
   *  `[Mobile]` for a `mobile` registration and leave the reverse an unexplained refusal. */
  return named ? breakpoints?.get(named[1]!) ?? null : null;
};

/**
 * What parsing one property's keyframe list yields: the stops, plus the two answers a caller
 * cannot recover by looking at them.
 *
 * **A non-empty `rejected` means `keyframes` is empty.** One malformed entry refuses the whole
 * list for that property (see `parseKeyframeList`) rather than dropping itself, so this is never
 * a partial curve somebody downstream has to re-time around a hole — and a caller that ignores
 * `rejected` gets nothing rather than a curve the engine guessed at. Other properties on the
 * element are untouched either way.
 */
type KeyframeList = {
  readonly keyframes: readonly RawKeyframe[];
  /** True if any position uses a unit that depends on geometry (anything but `%`). */
  readonly geometryDependent: boolean;
  /** Entries that failed validation, for diagnostics. */
  readonly rejected: readonly Refusal[];
};

/**
 * Parses a keyframe position — a number with a mandatory unit. The unit is
 * mandatory, and that single rule is what lets a bare number stay
 * unambiguously a *value*, so `opacity: '0'` can keep meaning "animate to 0"
 * alongside the list form.
 */
/**
 * `"<edge> <viewport position>"` → `"<edgeFraction> <viewportFraction>"`.
 *
 * Both halves accept the words a person says — `top`, `center`, `bottom` — and the viewport half
 * also accepts a percentage or a fraction, because "60% down" is the whole reason this exists.
 * Stored as two numbers in a string so a setting stays a plain value.
 */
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
 * **THE CSS `<number>` SHAPE, because `Number()` is not it.**
 *
 * JS accepts spellings CSS has never had, and a grammar that compiles to CSS must not: measured,
 * `scroll: '0x1'` parsed as 1, `'0b1'` as 1, `'0o2'` as 2 and `'0x1%'` as 0.01, and the same values
 * reached `inertia` and `play` through the shared number reader. The PHP twin would have to
 * reproduce JS's numeric quirks to stay byte-identical, which is the wrong direction for a parity
 * contract — the platform decides this, not the language the first engine happened to be written in.
 *
 * The shape is CSS's: optional sign, digits with an optional fraction OR a leading-dot fraction,
 * optional exponent. `'1e-1'` and `'+.5'` stay legal because CSS has them.
 *
 * **`'1.'` becomes illegal**, and that is deliberate rather than incidental: a trailing dot with no
 * fraction is not a CSS number, and the old `\d+\.?\d*` accepted it. Measured as the only spelling
 * this refuses that `Number()` would have taken and CSS would not.
 */
export const CSS_NUMBER = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/** The value of an authored number, or `null` unless it is spelled the way CSS spells one. */
export const cssNumber = (raw: string): number | null =>
  CSS_NUMBER.test(raw) ? Number(raw) : null;

/**
 * Rounds to a sane precision before it reaches the DOM. Sub-pixel noise past three decimals cannot
 * be rendered, and shorter strings mean less parsing.
 *
 * **Exported for generation and for parsing, and there must never be a second one:** the SAME
 * rounding has to name identical animations identically, or the content hash splits on formatting
 * noise two writers never intended to differ on. It lives HERE rather than in `apply.ts` because
 * `apply` and `generate` both import this module, so this is the only home that creates no cycle.
 *
 * **`-0` cannot escape**, and that matters across the PHP twin: `Math.round(-0.4)` is `-0`, but
 * `String(-0)` is `'0'` in JS while PHP casts `-0.0` to the string `'-0'`. Pinning formatted STRINGS
 * in the shared corpus is what keeps the two honest — the number form is exactly where `-0` hides,
 * since it serializes as `0` yet `Object.is(-0, 0)` is false.
 */
export const format = (value: number): string => String(Math.round(value * 1000) / 1000);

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

export const parsePosition = (
  raw: string
): { position: number; positionUnit: PositionUnit } | null => {
  const match = /^(-?(?:\d+\.?\d*|\.\d+))(%|vh|vw|px|rem)$/.exec(raw);
  if (!match) return null;

  const position = Number(match[1]);
  const positionUnit = match[2] as PositionUnit;
  if (!Number.isFinite(position)) return null;

  if (positionUnit === '%') {
    return position >= MIN_PERCENT && position <= MAX_PERCENT
      ? { position, positionUnit }
      : null;
  }
  return Math.abs(position) <= MAX_ABSOLUTE_POSITION ? { position, positionUnit } : null;
};

/**
 * Parses a stagger offset — a position whose unit may be left off. The unit
 * is optional here and mandatory on a keyframe position, and the difference
 * is deliberate: a keyframe entry has to stay unambiguous against a bare
 * *value* sharing the same key, and a stagger has nothing to be ambiguous
 * with. `stagger: '8'` is what someone writes first, and it means what they
 * expect.
 */
export const parseOffset = (raw: string): string | null => {
  const value = raw.trim();
  const parsed = parsePosition(/[a-z%]$/.test(value) ? value : `${value}%`);
  return parsed ? `${parsed.position}${parsed.positionUnit}` : null;
};

/**
 * Splits a value into its base keyframes and any banded overrides.
 *
 * ```
 *   "0% 0px, 100% 50px"                              base only
 *   "0% 0px, 100% 50px; [0-500]: 100% 20px"          base plus one band
 *   "0% 0px, 100% 50px; [900+]: 100% 200px"          open at the top
 * ```
 *
 * A value with no `[` takes the existing path untouched — one `indexOf`,
 * which measured at **3 ns** against the 475 ns the parse already costs.
 * Bands **merge** onto the base rather than replacing it: an override at a
 * position the base already has replaces that value, and one at a new
 * position is added. That is what makes `[0-500]: 100% 20px` mean "same
 * animation, less travel on a phone" rather than "throw away the start
 * keyframe".
 */
export const parseBandedList = (
  raw: string,
  property: PropertyDef,
  breakpoints?: ReadonlyMap<string, Range>
): { base: KeyframeList; bands: readonly Band[]; rejected: readonly Refusal[] } => {
  if (!raw.includes('[')) {
    /**
     * A trailing `;` is the band separator with no band after it — one
     * character of CSS muscle memory. It used to reach `parseKeyframeList`
     * attached to the last value, so `"0% 0px, 100% 40px;"` lost its end
     * keyframe and the element sat at `translateY(0px)` for good.
     */
    const base = parseKeyframeList(raw.trim().replace(/;+$/, ''), property);
    /** The base's own rejects travel with it, or a bad keyframe reports nothing. */
    return { base, bands: [], rejected: base.rejected };
  }

  const rejected: Refusal[] = [];
  const bands: Band[] = [];
  let base: KeyframeList | null = null;

  for (const chunk of raw.split(';')) {
    if (bands.length >= MAX_BANDS) {
      rejected.push({ code: 'motion-too-many-bands', args: [String(MAX_BANDS)] });
      break;
    }
    const trimmed = chunk.trim();
    if (trimmed === '') continue;

    if (!trimmed.startsWith('[')) {
      /** An unbracketed segment is the base. A second one is a mistake. */
      if (base) rejected.push({ code: 'motion-second-base', args: [trimmed] });
      else {
        base = parseKeyframeList(trimmed, property);
        rejected.push(...base.rejected);
      }
      continue;
    }

    const close = trimmed.indexOf(']');
    const colon = trimmed.indexOf(':', close);
    const range = close < 0 || colon < 0 ? null : parseRange(trimmed.slice(0, close + 1), breakpoints);
    /**
     * Anything between the `]` and the `:` is a segment the grammar has no
     * reading for — `[0-500]x: …` — and it used to vanish: the range parsed,
     * the junk was skipped, and the band applied as if the value were clean.
     * When in doubt, reject.
     */
    if (!range || trimmed.slice(close + 1, colon).trim() !== '') {
      rejected.push({ code: 'motion-band-bad', args: [trimmed] });
      continue;
    }

    const list = parseKeyframeList(trimmed.slice(colon + 1), property);
    rejected.push(...list.rejected);
    if (list.keyframes.length) {
      bands.push({ ...range, keyframes: list.keyframes, geometryDependent: list.geometryDependent });
    }
  }

  return {
    base: base ?? { keyframes: [], geometryDependent: false, rejected: [] },
    bands,
    rejected,
  };
};

/**
 * Splits on commas that are not inside parentheses. A numeric value never
 * contains a comma, but a property module supplying its own parser can be
 * handed anything CSS accepts — `linear-gradient(red, blue)` — and a plain
 * split tears those into pieces that parse as neither a position nor a
 * value. Depth-counting rather than a regex: nesting is unbounded and a
 * regex that matches balanced parens is not one worth maintaining here.
 * Capped here rather than only where the keyframes are counted, so the
 * allocation itself is bounded.
 */
const splitTopLevel = (raw: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    if (out.length > MAX_KEYFRAMES) break;
    const c = raw[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) {
      out.push(raw.slice(start, i));
      start = i + 1;
    }
  }
  out.push(raw.slice(start));
  return out;
};

/**
 * Why a keyframe entry was refused, in the words its own declaration
 * provides. **Derived from the property's own declarations, never
 * re-checked** — it reads `units`, `min` and `max`, the same fields
 * `parseMeasure` reads, so a bound that changes cannot leave a hint behind
 * saying the old one.
 */
/**
 * Why a measure was refused, as a CODE and its values — the words live in `diagnostics.ts` like
 * every other pack's. This returned a composed sentence with a `__DEV__` short form beside it,
 * which is the shape the table replaces: the short form still shipped, and neither form could be
 * addressed by a docs page.
 */
const whyRefused = (raw: string, property: PropertyDef): Refusal => {
  const measure = /^\s*(-?(?:\d+\.?\d*|\.\d+))(px|deg|%|rem|em|vh|vw)?\s*$/.exec(raw);
  const unit = (measure?.[2] ?? '') as Unit;
  if (measure && unit !== '' && !property.units.includes(unit)) {
    const takes = property.units.filter(Boolean);
    return { code: 'motion-bad-unit', args: [property.key, unit, takes.length ? takes.join(', ') : ''] };
  }
  const value = measure ? Number(measure[1]) : NaN;
  if (Number.isFinite(value) && (
    (property.min !== undefined && value < property.min) ||
    (property.max !== undefined && value > property.max))) {
    return { code: 'motion-out-of-range', args: [property.key, String(property.min ?? '\u2212\u221E'), String(property.max ?? '\u221E')] };
  }
  if (Number.isFinite(value) && Math.abs(value) > MAX_MEASURE) {
    return { code: 'motion-past-bound', args: [String(value), String(MAX_MEASURE)] };
  }
  return { code: 'motion-bad-value', args: [] };
};

/**
 * Parses one comma-separated keyframe list: `"0% 0px, 30% 45px, 100% 400px"`.
 *
 * A lone token is the end value — the sugar that keeps the common case short.
 * Two tokens are a position and a value.
 *
 * **A malformed entry refuses the whole list for that property**, and the refusal names the entry.
 * It used to drop only itself and let the rest animate, which reads as forgiving and is not: the
 * survivors then had to be re-timed around the hole, and every way of doing that is the engine
 * guessing at an intent the author never expressed. `'0, bad, 1, 0'` either retimed three stops
 * into halves or left a gap; `'0, 50% bad, 1'` spread a list whose author had written a position.
 * Refusing removes the guess rather than choosing between its wrong answers — other properties on
 * the element are untouched.
 */
export const parseKeyframeList = (raw: string, property: PropertyDef): KeyframeList => {
  const keyframes: RawKeyframe[] = [];
  const rejected: Refusal[] = [];
  let geometryDependent = false;
  /**
   * How many entries arrived WITHOUT a position, counted as they are created rather than inferred
   * afterwards. A stored `100%` is ambiguous once written — it is equally the lone-value sugar and
   * an author's explicit `100%` — so the only place that knows is the branch that made it.
   */
  let bare = 0;

  /**
   * A value written with nothing in it is a mistake worth naming: someone
   * meant to say something and did not. Named, not echoed — pushing the raw
   * value reported the empty string, a complaint with no text in it.
   */
  if (raw.trim() === '') {
    return { keyframes, rejected: [{ code: 'motion-no-keyframes', args: [] }], geometryDependent };
  }

  const before = rejected.length;

  for (const entry of splitTopLevel(raw)) {
    if (keyframes.length >= MAX_KEYFRAMES) {
      rejected.push({ code: 'motion-too-many-keyframes', args: [String(MAX_KEYFRAMES)] });
      break;
    }
    const trimmed = entry.trim();
    /**
     * An empty segment is a separator someone typed twice, or one left at the
     * end — `"0% 0px, 100% 40px,"`, which is what anyone used to CSS writes.
     * It carries no keyframe either way, so there is nothing to refuse and
     * nothing useful to say about it.
     */
    if (trimmed === '') continue;

    /**
     * Split at the **first** run of whitespace, not every run. A position
     * never contains a space, and everything after it is the value — which
     * for a numeric property is one token, and for a property module
     * supplying its own parser may be an entire CSS value: `linear-gradient(
     * red, blue)`, `0 2px 8px rgb(0 0 0 / 0.3)`.
     */
    const cut = trimmed.search(/\s/);
    const hasPosition = cut > 0;
    const rawValue = hasPosition ? trimmed.slice(cut + 1).trim() : trimmed;
    const measure = parseMeasure(rawValue, property);
    if (!measure) {
      /** The measure's own refusal, with the segment it came from carried alongside. */
      { const why = whyRefused(rawValue, property); rejected.push({ code: why.code, args: [trimmed, ...why.args] }); }
      continue;
    }
    const { value, unit, text } = measure;
    const textField = text !== undefined ? { text } : {};

    if (!hasPosition) {
      bare++;
      keyframes.push({ position: 100, positionUnit: '%', value, unit, ...textField });
      continue;
    }

    const position = parsePosition(trimmed.slice(0, cut));
    if (!position) {
      /**
       * **The first token is not a position — so this is probably a MULTI-TOKEN VALUE.**
       *
       * The lone-value sugar ("animate TO this") only ever worked for single-token values,
       * because any whitespace commits the entry to the position branch. So
       * `shadow: '0 2px 8px rgba(0,0,0,.3)'` — the most natural way anyone writes a box-shadow —
       * was refused, and refused with a message about POSITIONS, which names the wrong half of
       * the value. Retrying the whole entry as a value restores the sugar for exactly the
       * properties that need it most (a module's own parser can accept any CSS value), and only
       * falls through to the position diagnostic when nothing reads the entry at all.
       */
      const whole = parseMeasure(trimmed, property);
      if (whole) {
        /** A multi-token value that read whole is still POSITIONLESS — `shadow: '0 2px 8px #0003,
         *  0 1px 2px #0002'` is a from→to pair like any other. */
        bare++;
        keyframes.push({ position: 100, positionUnit: '%', value: whole.value, unit: whole.unit,
          ...(whole.text !== undefined ? { text: whole.text } : {}) });
        continue;
      }
      rejected.push({ code: 'motion-bad-position', args: [trimmed, String(MIN_PERCENT), String(MAX_PERCENT)] });
      continue;
    }
    if (position.positionUnit !== '%') geometryDependent = true;
    keyframes.push({ ...position, value, unit, ...textField });
  }

  /**
   * **AN ALL-BARE LIST IS A SEQUENCE, SPREAD EVENLY** — `'0, 1'` is `'0% 0, 100% 1'`, and
   * `'0, 1, 0, 1'` is 0%, 33.333%, 66.667%, 100%. Writing the positions when there are only two
   * stops is a formality, and a longer bare list has exactly one sensible reading.
   *
   * Three rules, each load-bearing and each agreed with omni's twin:
   *
   * - `i * 100 / (N - 1)`, in that order. The algebraically identical `(i / (N - 1)) * 100`
   *   differs in the last few significant digits — measured, 4 965 of ~20 000 positions across
   *   N = 3..200 — and while the house formatter erases every one of those differences, a RAW
   *   position compared or hashed between engines would not.
   * - The endpoints are COMPUTED like every other stop, not special-cased. `i * 100 / last` is
   *   exact at both ends for every divisor this can see — `0 * 100 / n` is 0 and `n * 100 / n` is
   *   100 in IEEE-754 for all n in 1..4096, and MAX_KEYFRAMES is 256 — so the ternaries that used
   *   to pin them were guarding against a rounding error that cannot occur.
   * - Positions stay raw here. Rounding happens once, at emission, through `format`.
   *
   * ONLY when every entry was positionless. One explicit position anywhere keeps today's rule, so
   * `'0% 0, 1'` is still 0%→100% and `'50% .5, 1, 0'` is still the duplicate refusal below.
   */
  /**
   * **ONE MALFORMED ENTRY REFUSES THE WHOLE LIST.** The refusal above still names the entry, so the
   * author is told exactly what failed — what does not happen is the engine animating a list it had
   * to guess at.
   *
   * **The distinction this rests on is API versus recovery, not strict versus forgiving.** The
   * grammar assumes plenty and should: `'0, 1'` meaning 0%→100%, a lone value meaning "animate to
   * this", `data-vd-motion="fade-up"` naming a preset. Those are not the engine inferring an
   * intent — they are shorthand spellings of the documented API, and an author can read the rule,
   * predict the result and rely on it. Recovering from a malformed entry is none of those: it is
   * undocumented, invisible, and the animation it produces depends on WHICH entry broke. That is
   * the only kind of assumption this engine refuses to make (the owner's rule, 2026-09-14).
   *
   * It is also what makes the rule below safe to state simply. When a refused entry merely dropped
   * itself, the survivors had to carry the AUTHORED index of the entry they came from — otherwise
   * `'0, bad, 1, 0'` retimed the survivors into halves, and `'0, 50% bad, 1'` spread a list whose
   * author had written a position. Both of those were bugs of interpretation, and neither can exist
   * when there is nothing left to interpret.
   */
  if (rejected.length > before) keyframes.length = 0;

  /**
   * An all-positionless list is a SEQUENCE, spread evenly: `'0, 1'` is `'0% 0, 100% 1'` and
   * `'0, 1, 0, 1'` is 0%, 33.333%, 66.667%, 100%. Only when EVERY entry is positionless — one
   * explicit position anywhere keeps the old rule, so `'0% 0, 1'` is still 0%→100%.
   *
   * `i * 100 / (n - 1)`, in that order, and the ends need no pinning: the expression is EXACT at
   * both of them for every list length the parser can produce (checked for every divisor to 4096;
   * `MAX_KEYFRAMES` is 256). The algebraically identical `(i / (n - 1)) * 100` is NOT — it differs
   * in the last significant digits — and while the house formatter erases that, a raw position
   * compared or hashed between engines would not.
   *
   * Positions stay raw. Rounding happens once, at emission, through `format`.
   */
  if (bare === keyframes.length && keyframes.length >= 2) {
    const last = keyframes.length - 1;
    for (let i = 0; i <= last; i++) {
      /** REPLACED, not mutated: a keyframe's fields are readonly, and they are readonly because
       *  band merging holds references to them. Every entry here was pushed with `'%'` already. */
      keyframes[i] = { ...keyframes[i]!, position: (i * 100) / last };
    }
  }

  /**
   * **STOPS ARE SORTED BY POSITION, because `@keyframes` does not care what order they were written
   * in and neither should this.**
   *
   * Authored out of order, the emitted rule was WRONG, not merely unsorted: measured,
   * `opacity: '100% 1, 0% 0'` produced `0% { opacity(1) } 100% { opacity(1) }` — a constant, with
   * the authored `0` gone — while `'0% 0, 100% 1'` produced the fade. The selectors came out sorted
   * and the VALUES did not follow them, so no engine could rescue it: CSS was handed a well-formed
   * rule that said the wrong thing.
   *
   * Sorting is not the engine guessing an intent. CSS `@keyframes` is order-independent by
   * specification and vera compiles to it, so an explicit position has exactly one meaning wherever
   * it appears in the list. Refusing out-of-order lists would have made this grammar stricter than
   * the language it targets, for no safety gained.
   *
   * **STABLE, and that is load-bearing for the duplicate rule below**, which pins the LAST writer
   * for a repeated position. Equal positions keep their authored order through a stable sort
   * (guaranteed since ES2019), so `'50% a, 50% b'` still refuses with `b` as the later one.
   *
   * **Skipped entirely when positions carry MIXED UNITS, and that case is COVERED ELSEWHERE — do
   * not "simplify" this into an unconditional sort.** A `%` and a `px` position cannot be ordered
   * without geometry: which comes first depends on the scroll window, which this parser cannot see.
   * Sorting them here by raw number would invent a sequence nobody wrote — `400px` would sort after
   * `100%` on the arithmetic alone.
   *
   * Such a list is geometry-dependent, and `percentized` in `generate.ts` normalizes every position
   * into `%` against the measured window and THEN sorts, which is the only point where the order is
   * knowable. Measured: `'400px 1, 0% 0'` and `'0% 0, 400px 1'` emit the identical rule, as do the
   * three-stop mixed lists in either direction. So the guard narrows this sort to the lists it can
   * order correctly; it does not leave the rest unsorted.
   *
   * A CONSEQUENCE WORTH KNOWING: two authorings differing only in stop ORDER now produce identical
   * stops, so they share one generated rule NAME where they previously had two. That is correct —
   * they are the same animation — and it is pinned in the corpus rather than left to be discovered.
   */
  if (keyframes.length > 1) {
    const unit = keyframes[0]!.positionUnit;
    if (keyframes.every((k) => k.positionUnit === unit)) {
      keyframes.sort((a, b) => a.position - b.position);
    }
  }

  /**
   * DUPLICATE POSITIONS are a contradiction, not an omission (the mixed-units rule's sibling).
   * The LAST writer is pinned — matching the band merge's replace semantics — and the author is
   * TOLD.
   *
   * **Its motivating example is no longer one of its cases.** The rule was written because the
   * grammar's own author wrote `'0deg, 360deg'` meaning from→to, both lone values landed at 100%,
   * and the animation silently degenerated to one frame. That list is now SPREAD above and is
   * ordinary valid syntax, so what reaches here is only a genuine contradiction: an explicit
   * position repeated, or a positionless stop colliding with an explicit 100%. The cases in the
   * twin's refusal-order corpus that were the old reading have been
   * cleared; what remains is the explicit-duplicate case, `'50% 10px, 50% 40px, 100% 0px'`.
   */
  for (let i = keyframes.length - 1; i >= 0; i--) {
    const k = keyframes[i]!;
    const later = keyframes.findIndex((other, j) =>
      j > i && other.position === k.position && other.positionUnit === k.positionUnit);
    if (later !== -1) {
      rejected.push({ code: 'motion-duplicate-position', args: [`${k.position}${k.positionUnit}`] });
      keyframes.splice(i, 1);
    }
  }

  /**
   * A list whose every segment was empty is the empty-value mistake wearing a
   * separator: `translate-y: ','` carries no keyframe, refuses nothing, and
   * so reported nothing at all.
   */
  if (!keyframes.length && !rejected.length) rejected.push({ code: 'motion-no-keyframes', args: [] });

  return { keyframes, geometryDependent, rejected };
};

/** The largest magnitude any authored value may have — see `parseMeasure`. */
const MAX_MEASURE = 1e9;

/**
 * The tokens `contained` walks: a `url(` with no quote right after it, a name that holds an escape (its `(` captured), a
 * string (with its escapes and continuations), a closed comment, an open one, or one character that can carry a value out
 * of where it was written. A hex escape takes up to two white space characters here where CSS takes one: that can only
 * refuse more, and it covers CRLF. `url(` takes no white space before its quote, so none of JS's `\s` is asked about.
 */
const TOKEN = /url\((?!["'])|(?:\\(?:[\da-f]+\s{0,2}|.)[\w\x80-\uffff-]*)+(\()?|(["'])(?:\\[^]|(?!\2)[^\\\n\r\f])*\2|\/\*[^]*?\*\/|\/\*|[()[\]{}<;!"'\\]/gi;

/**
 * **Whether `text` stays inside the declaration or the selector it is written into.** Not a CSS parser: every quote,
 * bracket, comment and escape must close, in order; `{`, `}` and `<` may stand only inside a string, a comment or an
 * escape, and `;` and `!` also inside brackets, where they belong to that block. Two callers need it, and neither has
 * another answer: the server writes rules as text and has no `CSS.supports`, and the client's text fallback joins many
 * rules into one sheet, where `CSS.supports` accepts `red /*` and an unclosed `rgb(1 2 3` and each swallows the rule
 * after it (Chromium 159, Firefox 159 and WebKit 27.2, 2026-12-03). One check for both, so a value is refused or kept
 * on both sides and a server render hydrates to the same rules.
 *
 * **An unquoted `url(` is refused, and so is a function name with an escape in it.** Inside `url(` CSS has no strings and
 * no comments, and it ends at the first `)`, so what this walk would take for a string's inside is live text; `u\72l(`
 * spells the same name. Quote the address: `url("a.png")`.
 *
 * **One walk that stops at the first refusal**: a text row of a page's own vocabulary has no length limit, and removing
 * closed brackets in passes is quadratic on nested ones (200,000 characters take about 10 ms this way).
 */
export const contained = (text: string): boolean => {
  const open: string[] = [];
  /** `exec` and not `matchAll`, which makes a new regular expression and an iterator for every value (2 to 11 times slower). */
  TOKEN.lastIndex = 0;
  for (let found = TOKEN.exec(text); found; found = TOKEN.exec(text)) {
    const token = found[0];
    if (token === '(') open.push(')');
    else if (token === '[') open.push(']');
    else if (token === ')' || token === ']') {
      if (open.pop() !== token) return false;
    } else if (token.length < 2 ? !open.length || !';!'.includes(token) : found[1] || token === '/*' || /^u/i.test(token)) return false;
  }
  return !open.length;
};

/**
 * Parses and validates an authored VALUE, returning both the number and the
 * unit it was written in. This is the function a GUI validates a control's
 * input with.
 *
 * Authored values are untrusted input — in a CMS anyone who can edit a block
 * can set them. The pattern is deliberately strict so nothing resembling
 * `calc()`, `url()`, or a CSS function can reach a style property. An
 * unparseable or out-of-range value returns null and the caller drops the
 * animation, leaving content in its natural state.
 */
export const parseMeasure = (
  raw: string,
  property: PropertyDef
): { value: number; unit: Unit; text?: string } | null => {
  if (property.parseText) {
    /** A module wrote this too — a throw is the same answer as null, as below. */
    let text: string | null = null;
    try { text = property.parseText(raw); } catch { /* refused */ }
    return typeof text === 'string' && contained(text) ? { value: 0, unit: '', text } : null;
  }
  if (property.parse) {
    /**
     * A module wrote this, and a throw here is the same answer as `null`.
     * A finite number or a refusal — nothing else crosses: a module
     * returning NaN, Infinity or (from JavaScript) a string produced three
     * silent shapes, every one a style write the CSSOM drops or corrupts.
     */
    let slot: number | null = null;
    try { slot = property.parse(raw); } catch { /* refused, like any bad value */ }
    return typeof slot === 'number' && Number.isFinite(slot) ? { value: slot, unit: '' } : null;
  }
  const match = /^\s*(-?(?:\d+\.?\d*|\.\d+))(px|deg|%|rem|em|vh|vw)?\s*$/.exec(raw);
  if (!match) return null;

  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  /**
   * A magnitude past anything this library can write *meaningfully*. What
   * breaks past the bound is arithmetic and saturation: `format()` multiplies
   * by 1000 before rounding, which exceeds 2^53 above ~9e12, and Chromium
   * clamps a transform's translation near 3.36e7px. A billion leaves twelve
   * orders of magnitude of headroom for an overshooting curve, and no layout
   * is a billion pixels.
   */
  if (Math.abs(value) > MAX_MEASURE) return null;

  const authored = (match[2] ?? '') as Unit;
  if (authored !== '' && !property.units.includes(authored)) return null;

  if (property.min !== undefined && value < property.min) return null;
  if (property.max !== undefined && value > property.max) return null;

  return { value, unit: authored === '' ? property.defaultUnit : authored };
};

/**
 * Validates a CSS selector from an authored value.
 *
 * A selector reaching `matches()` or `querySelector()` is **parsed, not
 * evaluated** — it is not an injection sink. The two things that genuinely
 * matter are that it parses at all (a malformed one throws) and that it is
 * not pathological. So validation is: ask the browser's own parser, and
 * refuse the two shapes that cause trouble — selector lists where the caller
 * is `querySelector` (first-match-of-any is not what `a, b` reads as), and
 * `:has()`, which can be genuinely expensive and may run on every mutation.
 *
 * @param lists whether a comma-separated list is meaningful for this caller
 */
/**
 * The `closest(` wrapper, in ONE place. The parser writes it and the runtime reads it back off the
 * stored setting, so the two would otherwise agree by coincidence across a module boundary.
 */
export const CLOSEST_OPEN = 'closest(';

/**
 * `anchor`, which is TWO spellings of one idea: measure against some other element.
 *
 * - `self` — the element's own transit.
 * - `closest(<selector>)` — the nearest ANCESTOR matching it, `Element.closest`. What a component
 *   inside a repeated section needs, where the section has no id to point at and every copy would
 *   otherwise resolve to the first one on the page.
 * - anything else — a selector, resolved with `querySelector`.
 *
 * **A selector LIST is refused for the plain form and allowed inside `closest()`**, and the
 * difference is not a nicety: `querySelector('.a, .b')` returns whichever matches FIRST IN DOCUMENT
 * ORDER, so `.a, .b` reads like "either" and silently means "whichever the page happens to put
 * first" — recovery, not API. `Element.closest('.a, .b')` walks up from this element and returns
 * the nearest ancestor matching EITHER, which is unambiguous and is the same rule `when` already
 * relies on with `matches()`. The test is not "does a comma appear" but *"does the resolution pick
 * one arbitrarily, or does it mean any?"*
 */
export const parseAnchor = (raw: string): string | null => {
  const value = raw.trim();
  if (value === 'self') return 'self';
  if (value.startsWith(CLOSEST_OPEN) && value.endsWith(')')) {
    const inner = parseSelector(value.slice(CLOSEST_OPEN.length, -1), true);
    return inner === null ? null : `${CLOSEST_OPEN}${inner})`;
  }
  return parseSelector(value);
};

export const parseSelector = (raw: string, lists = false): string | null => {
  const value = raw.trim();
  if (value === '' || value.length > 200) return null;
  if (!lists && value.includes(',')) return null;
  if (/:has\(/i.test(value)) return null;

  try {
    document.createDocumentFragment().querySelector(value);
  } catch {
    return null;
  }
  return value;
};

/**
 * Exported so the easings module can be tested against the exact list the
 * pack accepts. The two are separate concerns: the pack validates the
 * vocabulary and the module implements it, so a keyword added here and not
 * there passes validation and then silently animates linear.
 */
export const EASING_KEYWORDS = [
  'linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'step-start', 'step-end',
] as const;

const NUM = String.raw`-?(?:\d+\.?\d*|\.\d+)`;
const CUBIC_BEZIER = new RegExp(`^cubic-bezier\\(\\s*${NUM}\\s*(?:,\\s*${NUM}\\s*){3}\\)$`);
const STEPS = /^steps\(\s*([1-9]\d*)\s*(?:,\s*(jump-(?:start|end|none|both)|start|end)\s*)?\)$/;

/**
 * Validates a CSS timing function, for either easing slot.
 *
 * This one matters more than it looks. The value is interpolated into the
 * `transition` shorthand — `transform 0.1s <ease>` — and the shorthand takes
 * a comma-separated list, so an unvalidated value can append a whole second
 * entry. Measured, before this existed: `ease="linear, all 9999s linear"`
 * produced a computed `transition-property: filter, all` at `9999s`, which
 * freezes every animatable property on the element against any later change,
 * by anyone. So: an allowlist of the keywords, plus the two functional
 * forms, and nothing else.
 */
export const parseEasing = (raw: string, allowSpring = false): string | null => {
  const value = raw.trim();
  if ((EASING_KEYWORDS as readonly string[]).includes(value)) return value;
  /**
   * `spring` / `spring(<bounce 0..0.95>)` — OURS, not CSS's (no such function exists yet):
   * generation synthesizes it to `linear()` control points, emitted as a fallback PAIR so an
   * engine without linear() keeps a sane curve (a shorthand carrying it would invalidate
   * whole). Gated per call site: `ease` and member eases take it; `inertia-ease` refuses in v1
   * (its curve is written inline, where the declaration-pair trick has nowhere to live). When
   * CSS ships a native spring(), this becomes a cede-table row: synthesis stands down.
   */
  if (allowSpring) {
    const spring = /^spring(?:\(\s*(0|0?\.\d+)\s*\))?$/.exec(value);
    if (spring) {
      const bounce = spring[1] === undefined ? 0.25 : Number(spring[1]);
      return bounce <= 0.95 ? (spring[1] === undefined ? 'spring' : `spring(${bounce})`) : null;
    }
  }
  if (CUBIC_BEZIER.test(value)) {
    /**
     * The **x** co-ordinates, which CSS bounds to 0-1. `cubic-bezier(2, 0,
     * 3, 1)` passed the shape test and was handed to `inertia-ease`
     * verbatim, where it builds a shorthand the CSSOM refuses whole, leaving
     * **no transition at all** and inertia silently off. `y` is deliberately
     * not bounded: a control point above 1 or below 0 is legal and is
     * exactly how a springy curve overshoots and settles back.
     */
    const [x1, , x2] = value.slice(13, -1).split(',').map(Number);
    if (x1! < 0 || x1! > 1 || x2! < 0 || x2! > 1) return null;
    return value;
  }

  /**
   * A step count is a positive integer, and `jump-none` spreads its jumps
   * across `count - 1` intervals — so a single step leaves nothing to divide
   * by. Chromium, Firefox and WebKit all reject `steps(0)` and `steps(1,
   * jump-none)`; measured rather than read off the spec.
   */
  const stepped = STEPS.exec(value);
  if (stepped) return stepped[2] === 'jump-none' && stepped[1] === '1' ? null : value;
  return null;
};

/**
 * Validates a CSS `transform-origin` — and the real grammar, not "one to
 * three keywords or lengths": CSS has two two-value forms — `[left|center|
 * right|<len>] [top|center|bottom|<len>]`, or two keywords in *either* order
 * with one per axis — and a third value that must be a length. Verified
 * against `CSS.supports` in a browser, form by form: `10px top` is legal and
 * `top 10px` is not, which is the kind of asymmetry a summary loses.
 */
const ORIGIN_KEYWORDS = ['left', 'center', 'right', 'top', 'bottom'];
const ORIGIN_LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(px|rem|em|%|vh|vw)?$/;

export const parseOrigin = (raw: string): string | null => {
  const parts = raw.trim().split(/\s+/);
  if (parts.length < 1 || parts.length > 3 || parts[0] === '') return null;
  for (const part of parts) {
    if (!ORIGIN_KEYWORDS.includes(part) && !ORIGIN_LENGTH.test(part)) return null;
  }

  const isLength = (part: string): boolean => ORIGIN_LENGTH.test(part);
  const horizontal = (part: string): boolean =>
    isLength(part) || part === 'center' || part === 'left' || part === 'right';
  const vertical = (part: string): boolean =>
    isLength(part) || part === 'center' || part === 'top' || part === 'bottom';

  if (parts.length > 1) {
    const [a, b, c] = parts as [string, string, string?];
    const positional = horizontal(a) && vertical(b);
    /** Keywords only, one per axis, in either order. */
    const named =
      !isLength(a) && !isLength(b) &&
      ((horizontal(a) && vertical(b)) || (vertical(a) && horizontal(b)));
    if (!positional && !named) return null;
    if (c !== undefined && !isLength(c)) return null;
  }

  return parts.join(' ');
};


