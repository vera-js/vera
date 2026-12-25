/**
 * Motion's shared types — the import-graph ROOT.
 *
 * This module imports nothing from inside motion (CODE-PRINCIPLES §1, Types): every arrow points
 * in, none point out, so no import cycle can pass through here. Cross-file and public types belong
 * in this file; a type one file uses stays in that file, unexported.
 *
 * Seeded by the write-path build (registry first); the vocabulary types spread across `schema.ts`,
 * `parse.ts`, `runtime.ts` and `region.ts` migrate here stage by stage as the rewrite reshapes
 * them — each moves once, when it changes anyway, rather than twice.
 */

/** A tree generated rules are delivered into. Keyframe names resolve per tree scope (measured:
 *  `tests/browser/keyframes-tree-scope.test.js`), so this is the registry's unit of adoption. */
export type SheetRoot = Document | ShadowRoot;

/**
 * One generated element's variable, as the driver sees it — the NARROW slice, deliberately: the
 * driver ticks potentially every frame, and handing it the whole runtime element would couple the
 * hot loop to everything. Mutated in place, one allocation per element for its whole life.
 *
 * `written` is null until the first write, which is how "paint the initial state immediately"
 * and "chase from where you are" stay distinguishable without a flag.
 */
export type Driven = {
  readonly node: HTMLElement;
  /** The custom property this element's animation seeks by — `--vm-p`, or the author's rename. */
  readonly varName: string;
  written: number | null;
  target: number;
  /** `idle` writes land immediately; `chase` eases toward target; `ramp` is a play's clock. */
  mode: 'idle' | 'chase' | 'ramp';
  /** Chase time-constant, seconds — derived from `inertia` (≈settled at 3τ). */
  tau: number;
  rampFrom: number;
  rampStart: number;
  rampDuration: number;
  /**
   * The element's contained tick closure, or null — called with every value this slice writes,
   * so a tick sees exactly the number CSS sees, at the same moment, post-chase and post-ramp.
   * Pre-bound by the runtime (containment and reporting live there); the loop just calls it.
   */
  readonly run: ((progress: number) => void) | null;
  /**
   * Called once when a RAMP reaches its target, or null. Set only on a run-once play's base variable: such a play
   * completes when its ramp arrives, not when its threshold is crossed, so a scroll back mid-ramp still reverses it
   * (omni's play lane latches at `t >= 1` the same way). The runtime checks the target was the end.
   */
  readonly ended: (() => void) | null;
  /** Who waits for this ramp to be over, or null while nobody does: called once, when it arrives or is stopped (`arrival`). */
  told: (() => void)[] | null;
};

/** Value units the grammar accepts — LITERAL here (types.ts imports nothing); the runtime
 *  arrays in schema are pinned to these unions in both directions by satisfies + an
 *  exhaustiveness assertion, so drift is a compile error. */
export type Unit = 'px' | 'deg' | '%' | 'rem' | 'em' | 'vh' | 'vw' | '';

/**
 * Units a keyframe's POSITION may carry — a different set from `Unit` on purpose, because a
 * position is a place on the timeline and `deg` or `em` mean nothing there.
 *
 * `%` is the only one that resolves without touching the page (a fraction of the scroll range the
 * element names); every other unit has to be measured against geometry, which is what makes a
 * curve `geometryDependent` and what commits it to being rebuilt on every resize. A position
 * always carries one of these, and that single rule is what keeps a bare number unambiguously a
 * VALUE — it is why `opacity: '0'` can go on meaning "animate to 0" beside the list form.
 */
export type PositionUnit = '%' | 'vh' | 'vw' | 'px' | 'rem';

/**
 * How a property reaches the DOM, which decides how it is WRITTEN rather than what it means.
 * `transform` and `filter` members compose into one function list each — order is load-bearing
 * there, since CSS transform functions do not commute, hence `propertyOrder` — and can carry
 * their own seek variable when a category smooths at its own inertia. Everything else, `border`
 * included, is a plain declaration; `border` is a name for that group rather than a behavior.
 *
 * A wired module may name a category of its own (`paint`, `svgPath`), which is why
 * `PropertyDef.category` widens this to any string: an unrecognized one is simply written as a
 * plain property. The category is never spelled in an authored key — `translate-y` is always a
 * transform, so it is derived once from the vocabulary instead of repeated on every element.
 */
export type Category = 'transform' | 'filter' | 'border';

/**
 * One authored stop, parsed and no further. The position is still in the unit it was written in
 * and the value in the property's, because normalizing a position needs the element's box and
 * the viewport — readings parse has no business taking. The runtime builds the curve from these
 * and rebuilds it whenever the page is measured.
 */
export type RawKeyframe = {
  /** In `positionUnit`, NOT yet normalized to a timeline fraction. */
  readonly position: number;
  readonly positionUnit: PositionUnit;
  readonly value: number;
  /** The value's own unit, from the property's allowlist. */
  readonly unit: Unit;
  /**
   * A TEXT-valued keyframe (8c): the validated CSS text of a `parseText` property — a color, a
   * gradient, a shadow. Present only for those; `value`/`unit` are 0/'' placeholders then. Text
   * values are declared at their AUTHORED stops only and the browser interpolates between them —
   * which is the entire point: the slot-and-step machinery this replaces existed because numeric
   * curves could not carry a string, not because stepping was wanted.
   */
  readonly text?: string;
};

/**
 * A viewport-width range, in CSS pixels. `max` is `Infinity` for an open end.
 * **The range is the primitive.** A registered name like `mobile` is an alias
 * that resolves to one of these at parse time, so the runtime only ever deals
 * in ranges and a name costs nothing once parsed.
 */
export type Range = {
  readonly min: number;
  readonly max: number;
};

/** Keyframes that apply only inside a range. */
export interface Band extends Range {
  readonly keyframes: readonly RawKeyframe[];
  readonly geometryDependent: boolean;
}

/**
 * A refusal, on its way to the engine's registry: a CODE and the runtime values its sentence needs.
 *
 * Motion used to pass composed sentences instead, which is why its prose shipped to production
 * while every other pack's folded away — and why no docs page or inspector row could address one
 * of its refusals, since they all arrived under a single `motion-refused` code. `where` is the key
 * path a nested refusal accumulates (`opacity`, then `opacity: 40%`), carried separately so the
 * table can render it without every caller composing the prefix itself.
 */
export type Refusal = {
  readonly code: string;
  readonly args: readonly string[];
  /** The key path a NESTED refusal accumulates — `opacity`, then `opacity: [0 50%]`. Carried apart
   *  from `args` so one place renders the prefix instead of every caller composing it. */
  readonly where?: string;
};

/**
 * One animatable key in the vocabulary. A built-in and anything a wired module contributes are
 * the SAME shape, which is what makes a module indistinguishable from a built-in everywhere
 * downstream — `from` is the only field that tells them apart, and it exists for a GUI rather
 * than for the runtime.
 *
 * **A definition must be able to write something.** `registerVocabulary` refuses one carrying
 * neither `cssFunction` nor `cssProperty` (`motion-property-writes-nothing`): a key that parses
 * values and puts them nowhere is accepted in silence and moves nothing, which is the worst
 * failure this table can produce. `cssFunction` makes it a member of the transform or filter
 * list; `cssProperty` makes it a plain declaration. `parse` and `parseText` decide how the
 * authored value is READ — text properties still name their `cssProperty`.
 *
 * A definition also declares `category` where a `SettingDef` declares `type`, and that is the
 * whole distinction between the two at registration time; carrying both is refused as a mistake
 * rather than resolved by which field is read first.
 */
export type PropertyDef = {
  /** Key spelling, kebab-case: `translate-y`. */
  readonly key: string;
  readonly parse?: (raw: string) => number | null;
  /**
   * A TEXT property's validator (8c): the authored value in, the validated CSS text out (or null,
   * refused). The text lands in generated keyframes at its authored stops and the BROWSER
   * interpolates — which retired both imperative writers this slot has held: `apply(node, value)`
   * (stage 6) and the `css(value)` slot-formatter that briefly replaced it. Text properties ride
   * the generated path only; the inline path refuses them by name.
   */
  readonly parseText?: (raw: string) => string | null;
  /**
   * Derived for built-ins, and free-form for a module — the union keeps
   * autocomplete for the known values while letting a module name its own
   * group for the GUI to render. Only transform, filter and image change
   * behavior; everything else is a plain cssProperty write.
   */
  readonly category: Category | (string & {});
  /** For transform/filter functions: `translateY`, `blur`. */
  readonly cssFunction?: string;
  /** For plain CSS properties: `border-top-left-radius`. */
  readonly cssProperty?: string;
  readonly defaultUnit: Unit;
  readonly units: readonly Unit[];
  readonly min?: number;
  readonly max?: number;
  /** Value when the element is not animating — its resting state. */
  readonly initial: number;
  /**
   * The import specifier of the module that contributes this key, and
   * **absent for core's own** — `getProperty('background')?.from` answers
   * `'not wireable yet (returns as a lean motion module)'` for the paint rows, `getProperty('opacity')
   * ?.from` answers nothing. A GUI editor is the reason it exists: a panel
   * iterating the vocabulary could describe a key completely and still not
   * tell an author what to wire to make it work.
   */
  readonly from?: string;
  /**
   * The values are not on a number line — each is a slot in the module's own
   * table, so the runtime holds one until the next keyframe rather than
   * interpolating towards it. Interpolating produced a value between two
   * slots, and `Math.floor` of that is somebody else's.
   */
  readonly discrete?: boolean;
  /**
   * Per-element wiring for a property that needs more than a write path —
   * `path` resolves its `<path>` into an `offset-path` here, `frame` owns its
   * drawer teardown. Runs at the motion directive's activation for every
   * element whose object carries this property; a returned function is the
   * teardown, and the engine's rebuild-on-edit is what replaced the whole
   * `prepare`-insert staleness machinery: an edited selector or frame-url
   * re-resolves because the element re-activates. The fold-in's replacement
   * for three of the five insert points.
   */
  readonly setup?: (
    node: HTMLElement,
    settings: Readonly<Record<string, string | number | boolean>>,
    reject: (code: string, args?: readonly string[]) => void
  ) => void | (() => void);
};

/**
 * Element-level settings. Kept in a namespace disjoint from property names so
 * an object key resolves unambiguously; a test enforces that.
 */
export type SettingDef = {
  /**
   * A module's own validator, given the raw authored text. Returning null
   * rejects it, exactly as a built-in type would. This is what lets a module
   * own the settings that configure it without the runtime knowing their
   * shape — `frame-url` validates an origin policy the runtime does not carry.
   */
  readonly parse?: (raw: string) => string | number | boolean | null;
  /** A built-in `parse` setting's OWN refusal code. Without one, a parse refusal falls to
   *  `motion-setting-module-refused` — right for a third-party module, wrong for a setting this
   *  pack ships: "the module that owns it" is us, and the author deserves the actual grammar. */
  readonly code?: string;
  /** The wiring specifier that contributes this setting; absent for core's own. */
  readonly from?: string;
  readonly key: string;
  readonly type:
    | 'number' | 'boolean' | 'string' | 'url' | 'selector' | 'length'
    /** A CSS timing function. Validated by grammar, not passed through. */
    | 'easing'
    /** A CSS transform-origin. Validated by grammar, not passed through. */
    | 'origin'
    /** A keyframe-position offset: a number with an optional unit, `%` by default. */
    | 'offset'
    /** `"<edge> <viewport position>"` — one end of the range percentages are measured across. */
    | 'alignment'
    /** One or two alignments, comma-separated: the span a scrub crosses, or a play's two events. */
    | 'range';
  /** Bounds for `number`. A setting without them is unbounded, which is a bug. */
  readonly min?: number;
  readonly max?: number;
  readonly allowed?: readonly string[];
};

/**
 * One registration, in any of the shapes `registerVocabulary` accepts.
 *
 * They are told apart **structurally**, not by a tag: `on` names an insert point, `type` a
 * setting, `category` a property, and a function is a factory to call. That is what lets a module
 * be written as a plain object literal with no ceremony in it — and it is why something that is
 * none of the four is reported by name (`motion-not-a-module`) rather than ignored, since a
 * default import of a named export is `undefined` and that is the ordinary way to get this wrong.
 */
export type Wirable = PropertyDef | SettingDef | Insert | WirableFactory;

/** A module that takes options; calling it is optional. */
export type WirableFactory = () => WirableTree;

/**
 * What `registerVocabulary` accepts: a descriptor, a factory, or any nesting
 * of arrays of them. Recursive on purpose, because the nesting is real — a
 * module is usually itself a list.
 */
export type WirableTree = Wirable | readonly WirableTree[];

/**
 * What an insert point is called, and what it must be. A typed map rather
 * than bare strings because a misspelled insert point that silently never
 * fires is the failure this mechanism is most likely to produce. These are
 * MOTION's internal seams — the directives engine's own inserts are a different
 * system; these fire from the motion directive's lifecycle.
 */
export type InsertMap = {
  /**
   * Turns a preset NAME into the motion value it stands for, or null if this pack does not know it.
   * The presets module — and, deliberately, anyone else's: the shipped table is one registration on
   * this point and carries no privilege over a third party's.
   *
   * Unlike the four below, this chain's links RETURN a value, so a resolver that
   * throws or answers nonsense has to be contained per link rather than per page.
   */
  preset: (name: string) => Readonly<Record<string, unknown>> | null;
  /**
   * Runs over a root **before** its elements are collected, so a module can
   * change the DOM the runtime is about to read. `split` uses it: the pieces
   * it creates are then found by the ordinary scan, and nothing downstream
   * knows they were not written by hand. `enabled` says whether anything will
   * actually animate — false under reduced motion, or while disabled; a
   * module that rewrites the DOM should do nothing then.
   */
  prepare: (root: ParentNode, enabled: boolean) => void;
  /**
   * One element is leaving — removed from the page, or the region is being
   * cleared. A module holding anything keyed by that node releases it here.
   */
  release: (node: Element) => void;
  /**
   * A region is being torn down. `owns` says whether a node belongs to the
   * region doing the tearing down, and a module **must** consult it — wiring
   * is page-level while regions are not, so without it one region's teardown
   * reaches every other region's state.
   */
  teardown: (owns: (node: Node) => boolean) => void;
  /**
   * **Nothing is animating this page any more** — the last live region has
   * been torn down. A module holding state for the *page*, rather than for an
   * element or a region, drops it here. Fires *after* `teardown`, so a module
   * can rely on its per-element work having already run.
   */
  forget: () => void;
};

/**
 * A registration on one of the pack's insert points — a DISCRIMINATED pair rather than
 * `{ on: string; fn: Function }`, so `on` fixes `fn`'s signature: a handler taking a node
 * type-checks against `release` and not against `forget`. The looser shape would accept exactly
 * the misspelling and the wrong-arity mistake this mechanism exists to catch, both of which fail
 * by a callback quietly never running.
 *
 * Registration is by identity within each point's chain, so wiring the same module twice installs
 * it once.
 */
export type Insert = {
  [K in keyof InsertMap]: { readonly on: K; readonly fn: InsertMap[K] };
}[keyof InsertMap];

/**
 * One PROPERTY's animation on one element: the validated curve, still in authored units, plus
 * everything needed to resolve it later and nothing that would have to be re-derived.
 *
 * The property is carried by reference rather than by key, so a wired module's definition and a
 * built-in are literally the same object here and nothing downstream looks either up again. One
 * unit governs the whole curve — the first keyframe that names one sets it, and a later keyframe
 * naming a different one is a refusal, not a conversion: values along a curve are interpolated
 * against each other, so a curve running from `rem` to `vh` means nothing.
 */
export type ElementMotion = {
  readonly property: PropertyDef;
  readonly unit: Unit;
  /**
   * Positions are still in their authored units. Normalizing them needs the
   * element's size and the viewport, which parse has no business knowing —
   * so the curve is built by the runtime and rebuilt on resize when any
   * position depends on geometry.
   */
  readonly keyframes: readonly RawKeyframe[];
  /**
   * Width-ranged overrides that merge onto the base. From an inline
   * `[0-500]: …` or from a `-name` key suffix whose range was registered on
   * the region — both resolve to a range here, so the runtime only ever
   * deals in ranges and never in names.
   */
  readonly bands: readonly Band[];
  /** True when a position uses anything but `%`, so the curve must be rebuilt on resize. */
  readonly geometryDependent: boolean;
  /**
   * This property's own curve shaper, from the nested value form —
   * `opacity: { frames: '…', ease: 'ease-in' }` — overriding the element's
   * `ease` for this property alone. The fold-in's addition: the curve engine
   * always took an ease per curve; the old attribute grammar had nowhere to
   * write one. Resolved by the runtime through the easings module, exactly
   * as the element-level value is; carried here as the validated STRING.
   */
  readonly ease?: string;
};

/**
 * What the region lends the parse pass. Everything here is a fact parse cannot derive from the
 * attribute in front of it — what this site's breakpoint names mean, where the diagnostics of an
 * element that is dropped WHOLE should go, and the inertia an element inherits when it names
 * none.
 *
 * Every field is optional, and that is what lets `parseMotion` serve a caller with no region at
 * all: the server pass hands only `dropped`, the parity door (`fromAttribute`) hands `{}`. A parse with
 * no context still validates identically; it just has no names to resolve and nowhere to put the
 * one refusal that needs the region's own value.
 */
export type ParseContext = {
  /**
   * Named width ranges, so `opacity-mobile` can mean whatever this site
   * calls mobile. A name is only ever an alias for a range.
   */
  readonly breakpoints?: ReadonlyMap<string, Range>;
  /**
   * Where diagnostics go for an element that is dropped entirely. An element
   * whose *every* animation failed to validate has no `ParsedElement` to
   * carry its `rejected` list, so the reasons used to be discarded — and
   * that is precisely the element someone is debugging when they ask why
   * nothing is animating.
   */
  readonly dropped?: DroppedElement[];
  /**
   * The region's own `inertia`, for the one refusal that cannot be decided
   * from an element's value alone: `inertia-ease` with nothing to ease. An
   * element that writes neither `inertia` nor a category override inherits
   * this, and at 0 there is no transition for the easing to shape.
   */
  readonly inertia?: number;
};

/**
 * One element's diagnostics. `node` is `null` for a problem with the
 * *configuration* rather than with an element — a region option the runtime
 * refused and fell back on. Consumers iterating this must expect the null;
 * there is at most one such entry, and it sorts first.
 */
export type RejectedElement = {
  readonly node: Element | null;
  readonly rejected: readonly Refusal[];
};

/** The same, for an element rather than for the configuration. */
export interface DroppedElement extends RejectedElement {
  readonly node: Element;
}

/**
 * One element validated and not yet measured — the entire handoff from parse to everything
 * downstream, and the unit both the runtime and the server generator work from, which is what
 * keeps the two passes honest about producing the same CSS.
 *
 * Carrying `rejected` beside the animations is deliberate: an element whose value was PARTLY
 * valid still animates the parts that were, and these are what a console line or a GUI panel
 * reports about the rest. An element where nothing validated has no `ParsedElement` at all — its
 * reasons go to `ParseContext.dropped`, because that is precisely the element somebody is staring
 * at when they ask why nothing is animating.
 */
export type ParsedElement = {
  readonly node: Element;
  readonly animations: readonly ElementMotion[];
  readonly settings: Readonly<Record<string, string | number | boolean>>;
  /**
   * How far this element's keyframes shift, from a `stagger` on an ancestor.
   * Left in its authored unit rather than resolved here, for the same reason
   * keyframe positions are: `40px` of stagger and a `50%` keyframe normalize
   * against different quantities, so they can only be added once both are
   * timeline fractions. The runtime does that.
   */
  readonly stagger?: { readonly position: number; readonly positionUnit: PositionUnit };
  /**
   * A PLAYED stagger's delay on the way back, in the same unit: the members after this one, so the group leaves in
   * mirrored order. A play's offsets are TIMES (a share of `play`), never a shift of its keyframes.
   */
  readonly staggerBack?: { readonly position: number; readonly positionUnit: PositionUnit };
  /** Values the schema could not accept, for diagnostics. Empty on a clean parse. */
  readonly rejected: readonly Refusal[];
};

/**
 * Geometry: every reading the runtime takes from the page.
 *
 * Two rules hold across the file. Readings are **transform-immune by construction** — layout
 * metrics (`offsetTop`, `offsetWidth`), never visual boxes, so an element's own animation can
 * never feed back into its own timeline. And anything sticky is **stood down for the length of a
 * reading and put back** — both `offsetTop` and a rect follow sticky positioning, which turns a
 * question about the element's slot into one about where the page happens to be scrolled.
 */
export type WindowSize = {
  /** Scroll offset at the leading edge of the viewport. */
  readonly start: number;
  readonly end: number;
  /** Viewport extent along the scroll axis. */
  readonly size: number;
  readonly width: number;
  readonly height: number;
  /**
   * The furthest `end` can ever get: the scrollport's extent added to how far
   * this container can scroll. What an element's timeline is compared against
   * to know whether the page is long enough to finish it.
   */
  readonly reach: number;
};

/**
 * The element's measured geometry, for values whose keyframe POSITIONS are lengths (vh/px/rem) —
 * those normalize against the scroll window, so their rules are PER-GEOMETRY-BUCKET: the hash
 * covers the normalized text, identical geometries still share, and a re-measure regenerates.
 * Absent (the SSR pass, the test door), geometry-position values answer null and wait for the
 * client's first measure — frame 0 is the natural state there, honestly.
 */
export type GeometryContext = {
  readonly scrollWindow: number;
  readonly win: WindowSize;
  readonly root: number;
};

/** One easing group: the animations sharing one timing function and one seek variable, emitted
 *  as one `@keyframes` rule and one entry in the element's `animation` list. */
export type GeneratedGroup = {
  /** Content hash of this group's base body — the registry key its rule is acquired under. */
  readonly hash: string;
  /** The animation name, `vm-<hash>` — derived, carried so no caller re-derives it differently. */
  readonly name: string;
  /** The complete `@keyframes` rule, ready for `acquire`. */
  readonly rule: string;
  /** The effective timing function, verbatim — the authored per-property ease, else the element's. */
  readonly ease: string;
  /** The variable THIS group seeks by — the base variable, or a per-category one. */
  readonly varName: string;
};

/** What generation hands the caller: the rules to acquire, and the declarations the element carries. */
export type Generated = {
  /** The MARKER — content hash over the whole identity (groups × segments), the `data-vm-motion` value. */
  readonly hash: string;
  /**
   * How this element is DRIVEN. `seek`: the paused-animation delay-seek, one number per frame
   * (scrub, and play's ramp fallback). `transition`: play emission as CSS transitions — base
   * declarations plus an active state toggled by ONE attribute flip, the compositor owning the
   * clock and reversal following the platform's reversing algorithm (ratified: retimed,
   * curve-mirrored, may reverse-overshoot). Dispatch is compile-time with no authoring surface.
   */
  readonly mode: 'seek' | 'transition';
  /** Transition mode only: the ACTIVE state's declarations, empty otherwise. Enters the sheet
   *  AFTER the base rule — they tie on specificity, and order is the tiebreak. */
  readonly activeRule: string;
  /**
   * Transition mode only: the transition LONGHANDS, under the ARMED marker (`data-vm-armed`) —
   * separate from the base on purpose, measured: rules injected at ACTIVATION time arrive as a
   * style change, so longhands living on the base rule animate every element in from its
   * natural state (0.91 sampled en route to a 0.1 base). The runtime arms one frame after base
   * paints; the server pre-arms in markup, where first paint already has base and no change
   * ever fires.
   */
  readonly armedRule: string;
  /**
   * Transition mode only: active values under `@media (scripting: none)` with `transition:
   * none` — the no-JS story INVERTED for transitions (omni's shape, mirrored): the base state
   * is the hidden one, no JS ever flips the marker, so a no-JS visitor gets the END state
   * statically and the content is readable.
   */
  readonly noJsRule: string;
  /** Transition mode only: the END state under `@media (prefers-reduced-motion: reduce)` with
   *  `transition: none` — the no-JS inversion reused a third time, because the base state is
   *  the hidden one and reduced-motion visitors get the designed page, journey skipped. */
  readonly reducedRule: string;
  /**
   * Easing groups, author order. One group is the common case; a value whose properties carry
   * their own `ease`, or whose categories smooth at their own `inertia`, splits — `animation-name`
   * takes a list, and each group is one entry with its own timing function and seek variable.
   * The split is bounded by CSS itself: two entries cannot write one property, so a split that
   * would collide (two eases inside `filter`, say) answers null and keeps the old path.
   */
  readonly groups: readonly GeneratedGroup[];
  /**
   * Where a curve was dropped: a misaligned composite the per-longhand split cannot hold runs
   * LINEAR (exact there), and each entry names the ease it gave up — `ease`, or a property's own
   * `<key>.ease`. Absent when nothing was dropped (the common case carries no field). The caller
   * reports each as `motion-ease-misaligned`, once per activation.
   */
  readonly misaligned?: readonly string[];
  /**
   * Width-band segments beyond the base: per interval, the keyframes rules to acquire (deduped by
   * content hash — a group a band never touches re-hashes to its base rule) and the `@media` block
   * that switches the element's whole `animation-name` list. Base applies outside every band.
   */
  readonly segments: readonly { readonly min: number; readonly max: number;
    readonly rules: readonly { readonly hash: string; readonly rule: string }[];
    readonly media: string }[];
  /**
   * The distinct seek variables, each named with the setting that times it — what the runtime
   * registers and builds one driver slice per. Per-category variables exist only when their
   * override does; the common case is one entry carrying `inertia`.
   */
  readonly vars: readonly { readonly name: string;
    readonly inertiaKey: 'inertia' | 'transform-inertia' | 'filter-inertia' }[];
  /** The base variable — `--vm-p`, or the author's `progress` rename. The author-visible one. */
  readonly varName: string;
  /**
   * TIER N — the endgame rule, shipped UNCONDITIONALLY inside @supports: on engines with native
   * scroll-driven animations, an element the runtime opts in (`data-vm-native`) swaps the delay-seek
   * for `animation-timeline: view()` with `animation-range: cover 0%→100%` — which IS our default
   * scroll window, keyframe percentages mapping 1:1. Zero per-frame JS, and from SSR markup zero
   * JS at all. Engines without support ignore the block and the element rides tier C; the tiers
   * keep LAYERING (this rule only overrides the timing longhands, later in the sheet).
   */
  readonly nativeRule: string;
  /** The element's own declarations: the paused animation list, seeked by the progress properties. */
  readonly elementStyle: string;
  /**
   * The same declarations as a SHEET RULE on the doubled-attribute selector — 0-2-0, beating an
   * author's single-class tie for free — which is what lets bands and easing groups switch
   * `animation-name` under `@media`. `elementStyle` stays for consumers that inline (the parity
   * twin); the runtime delivers THIS.
   */
  readonly elementRule: string;
};

/** What a tick receives: the element and how far through its range it is. Nothing else — no
 *  scroll position (the framework's business), no curve (there is none), no return value. */
export type MotionFunction = (node: HTMLElement, progress: number) => void;

/**
 * A tick with a lifecycle — for consumers holding per-element resources (a canvas decoder, an
 * audio node). `setup` runs once at the element's activation with its parsed settings and its
 * refusal channel, and the teardown it returns runs when the element leaves or its value is
 * edited — the engine's rebuild-on-edit is the staleness story, exactly as it was for property
 * modules. A bare function is the common case; the descriptor is the one shape richer.
 */
export type MotionFunctionModule = {
  readonly run: MotionFunction;
  readonly setup?: (
    node: HTMLElement,
    settings: Readonly<Record<string, string | number | boolean>>,
    reject: (code: string, args?: readonly string[]) => void
  ) => (() => void) | void;
};

/**
 * The region's defaults as the FRAME PATH sees them: one object, shared by every element in the
 * region and read on every pass, so it holds what the loop asks for and in the form the loop asks
 * for it. That is why it is not simply `RegionOptions` — `scrollElement` is null for the window
 * here, since "is there a container to measure against" is the question the geometry code
 * actually has, and `axis` arrives under the name the measuring functions use.
 *
 * An element that writes its own `inertia`, `ease` or `transform-origin` overrides these; nothing
 * here is written back when it does, so the region's values stay the inheritance and never become
 * the last element's.
 */
export type RuntimeSettings = {
  readonly scrollDirection: string;
  /** The scrolling container, when it is not the window. Geometry is relative to it. */
  readonly scrollElement?: Window | HTMLElement | null;
  /** Seconds the element takes to reach the position scroll says it should be at. */
  readonly inertia: number;
  /** Timing function of that catch-up. Handed to CSS. */
  readonly inertiaEase: string;
  /** Timing function of the curve itself. Evaluated here. */
  readonly ease: string;
  /**
   * Called with every element's timeline position, every frame it updates.
   *
   * A callback rather than an event because this runs 60 times a second per
   * element; see events.ts for the measurement. Undefined by default, and the
   * check below is one property read.
   */
  readonly onProgress?: ((node: HTMLElement, progress: number) => void) | undefined;
  /** `true` = the cache-escape hatch: generated CSS delivered as a style CHILD of each
   *  animated element instead of the shared registry sheet — the same key and polarity as the
   *  server's `renderMotion(doc, { inline: true })`. Default false (hoisted). */
  readonly inline?: boolean;
  readonly translateZFix?: boolean;
  readonly transformOrigin?: string;
};

/**
 * One element as the frame loop sees it: the parsed value, every reading taken from the page, and
 * every answer derived from those readings — so that a frame reads fields and re-derives nothing.
 *
 * **The split to keep in mind when adding a field is measure-time versus frame-time.** The mutable
 * fields here are re-derived when the page is MEASURED — a resize, a `refresh()`, a mutation — and
 * never per frame; `unfinishable`, `pinBlocked` and `flatBlocked` are answers about a layout that
 * changes under the page, which is why they are re-derived rather than decided once at
 * construction. One of these objects is allocated per element for its whole life.
 *
 * It is also the record of what the runtime TOOK OVER, and `clearElement` is the other half of
 * that promise: `restore` hands the author's inline styles back, `generated.hashes` counts the
 * element out of the shared rule registry, `generated.drives` stops its clocks, and
 * `tickTeardown` drops whatever a tick module was holding.
 */
export type RuntimeElement = {
  readonly node: HTMLElement;
  readonly parsed: ParsedElement;
  /**
   * One plan, not one per breakpoint.
   *
   * There used to be three — desktop, tablet and mobile — each with its own
   * curves and scratch buffers, of which exactly one was ever read. Width
   * ranges are resolved when the element is measured instead, so the frame
   * loop reads a single plan and no longer asks which breakpoint applies.
   */
  /**
   * What the page had inline, for the properties this instance takes over.
   *
   * Flat pairs — name, value, name, value — because it is read once per
   * teardown and never per frame, and two arrays or an object of tuples cost
   * more than the indexing saves.
   *
   * The runtime owns these while it animates, which the README states. What it
   * did not do is give them back: `destroy()` promises to release every style
   * it *injected*, and it was removing the author's too. A page builder that
   * emits `transform: translateX(-50%)` for centring — which is most of them —
   * lost the centring for good the first time an instance tore down.
   */
  readonly restore: readonly string[];
  /**
   * How far anything other than this library displaces the element — an
   * ancestor's transform, or one the page wrote inline. Measured once, before
   * the first style is written, and added to every layout reading after.
   */
  readonly displaced: number;

  /** Cached geometry — recomputed on resize and mutation, never per frame. */
  start: number;
  /** The scroll range percentages are measured across — see `resolveRange`. */
  rangeStart: number;
  rangeSize: number;
  /** `play` is set: this element runs its keyframes over time at a threshold rather than scrubbing. */
  readonly playing: boolean;
  /** The custom property progress is written to, or null. Opt-in — see the `progress` setting. */
  /**
   * Where a PLAY reverses, or null for a single threshold crossed both ways. Resolved with the range
   * because it is the far end of it — kept apart from `rangeSize` because a play with one half still
   * has a range (its default end), and using that as an exit would make the element leave at a line
   * the author never wrote.
   */
  exitAt: number | null;
  end: number;
  size: number;

  /**
   * How far the authored keyframes reach outside 0-1. Derived from the curves,
   * so they move with them on resize.
   */
  lowestStart: number;
  highestEnd: number;
  /**
   * True when this element's curves must be rebuilt whenever the page is
   * measured — because a position resolves against geometry, **or** because a
   * width band decides which keyframes apply. Both change on resize, and
   * missing the second meant a band was resolved once at construction and then
   * never again.
   */
  readonly geometryDependent: boolean;

  timelinePosition: number;

  /** Pointer-as-source (SPEC-POINTER): the sanitized chain, or null when scroll drives. */
  readonly pointerChain: readonly string[] | null;
  /** The chain entry currently driving — resolved first-available-wins, re-resolved on the
   *  capability media query's change. Null while nothing is available (the rest pose holds). */
  pointerActive: string | null;
  /** The latest 0..1 from the active pointer source; initialized to the FIRST entry's rest. */
  pointerValue: number;
  runOnceRan: boolean;
  /**
   * The page is not long enough for this element's animation to finish — see
   * `refreshCurves`. Re-derived on every measure, so it stops being true the
   * moment the page grows.
   */
  unfinishable: boolean;
  /**
   * Why `pin` will not hold, or null if it will. Re-derived on every measure
   * for the same reason `unfinishable` is: both are answers about a layout
   * that changes under the page.
   */
  pinBlocked: string | null;
  /**
   * Why `translate-z` will not be visible, or null if it will. Derived with
   * `pinBlocked` and for the same reason: it is an answer about a layout and an
   * ancestor's computed style, both of which change under the page.
   */
  flatBlocked: string | null;
  /**
   * Why the page's CSS is discarding what this element writes, or null.
   *
   * Unlike the two above it is derived **after** a write rather than from
   * layout, because the question is whether a write survived — so `start()`
   * sets it once per (re)start, after its full paint pass, rather than
   * `resetElement` re-deriving it on every measure. A stylesheet rule is not
   * something a resize changes.
   */

  /** Last strings written, so an unchanged frame costs nothing. */

  readonly runOnce: boolean;
  /** Selector that drives this element instead of scroll, if any. */
  readonly when: string | null;
  /** Oscillation-breaker state (see the gate in updateElement): last answer, flip times inside
   *  the rolling window, and the held answer while a loop is being damped. */
  gateWas?: boolean;
  gateFlips?: number[];
  gateHeld?: boolean;
  /**
   * The generated write path, or null when this element is outside `generateSimple`'s scope and
   * the inline path drives it. Everything write time needs, derived ONCE at activation so the
   * frame path re-derives nothing: the registry hash to release, the driver's slice, and the two
   * clocks — `tau` for a scrub's chase, `play` for a ramp.
   */
  generated: {
    readonly hash: string;
    /** Inline (hoist: false) delivery — rules live in the element's own style child. */
    readonly inline?: boolean;
    /** Transition-mode play: the write is ONE attribute flip and the compositor owns the
     *  clock; no drives run and no variable exists. */
    readonly transition: boolean;
    /**
     * Tier C: the CASCADE computes this element's progress from the scroller's one written
     * number — no per-frame JS write at all. True for the plain scrub (no inertia anywhere, no
     * tick, no play, no gate, no run-once latch, no renamed progress, one variable); everything
     * else drives inline, which beats the rule. JS still computes the number per pass for
     * events and onProgress — CSS drives, JS observes.
     */
    readonly cascade: boolean;
    /** True when any keyframe position is a LENGTH — those rules are per-geometry-bucket and a
     *  re-measure regenerates them (release old, acquire new, re-mark). Bands are NOT this:
     *  their width switching is @media's job. */
    readonly geometric: boolean;
    /** Every registry key this element holds — groups, segments, switches, element rule — for
     *  teardown. */
    readonly hashes: readonly string[];
    /** One driver slice per seek variable, with the raw inertia seconds that time it. */
    readonly drives: readonly { readonly driven: Driven; readonly tau: number }[];
    readonly play: number | null;
  } | null;
  /** A setup-carrying tick module's teardown, run at clearElement -- the drawer-drop moment. */
  readonly tickTeardown: (() => void) | null;
  /**
   * Where this element's refusals go — the engine's rejections registry,
   * captured from the directive's `ctx.reject` at activation. A closure
   * rather than an import, because this pack is an additive bundle that
   * imports nothing from the engine; the fold-in's replacement for the old
   * module-level rejections map.
   */
  readonly reject: (code: string, args?: readonly string[]) => void;
};

/** What the parse layer needs from a region — see `ParseContext`. */
export type RegionParseContext = {
  readonly breakpoints: ReadonlyMap<string, Range>;
  readonly dropped: DroppedElement[];
  readonly inertia: number;
};

/**
 * One scroll context's handle — what `createRegion` returns and what the embedder holds onto.
 *
 * Membership is PUSHED: the engine's activation churn adds and removes elements as they appear
 * and leave, so `add`/`remove` are the whole story and no scanning, signature or MutationObserver
 * machinery survives behind them. Everything else is a re-derivation that an outside event forces
 * and the region cannot observe for itself — a layout change it did not cause, a `when` selector
 * flipping, a stagger group gaining or losing a member.
 *
 * `add` is idempotent per node — an element already here comes back unchanged — and answers null
 * only when the region is destroyed or the value proved inexpressible, whose refusal is recorded
 * by then either way.
 *
 * **Regions partition.** An element belongs to the nearest region above it and to no other, which
 * is why a module's `teardown` must consult `owns` before releasing anything (see
 * `InsertMap.teardown`): wiring is page-level while regions are not.
 */
export type Region = {
  /** `text` is the value `parsed` was read from, the key of the batch's generate memo (runtime.ts `GenerateMemo`). */
  add(parsed: ParsedElement, rejectFor: (reason: string) => void, text?: string): RuntimeElement | null;
  remove(node: Element): void;
  /** Re-measure geometry after an external layout change — the old `refresh()`. */
  refresh(): void;
  /** Re-evaluate one `when`-driven element (the lazy observer's callback). */
  updateWhen(node: Element): void;
  /** Refresh a stagger group's curves after membership churn — cheap, no re-parse. */
  refreshGroup(host: Element): void;
  readonly parseContext: RegionParseContext;
  readonly settings: RuntimeSettings;
  destroy(): void;
  /** @internal preference plumbing */
  _setEnabled(on: boolean): void;
  /** @internal One promise for each ramp of `node` that runs now (`arrival`); none when it is not playing. */
  _arrivals(node: Element): Promise<void>[];
};

/**
 * The `detail` of the event `./playback` asks with (`events.ts` WAIT): what is asked about, and where each runtime on the
 * page that plays it frame by frame hands in a promise of its end.
 */
export type MotionWaitDetail = {
  readonly element: Element;
  readonly wait: (over: Promise<void>) => void;
};

/**
 * The `detail` of every `vd:motion:*` event — the library's one outbound channel, and the reason
 * `events.ts` merges these into the global event maps rather than leaving every consumer to cast
 * an `Event` at the point it is most annoying to have to.
 *
 * **Per-frame progress does not come this way.** These fire a handful of times per element, where
 * a `CustomEvent` is free and buys delegation from `document`; a dispatch per element per frame
 * costs multiples of the library's entire frame budget even with nobody listening, which is why
 * that is the `onProgress` callback. The measurement is in `events.ts`.
 */
export type MotionEventDetail = {
  /** Timeline position at the moment it fired: 0 entering, 1 fully left. */
  readonly progress: number;
  /**
   * The element the notification is about.
   *
   * Redundant with `event.target` on an ordinary page, and not redundant at
   * all inside a shadow root: a composed event crossing the boundary is
   * **retargeted** to the host, so a listener on `document` sees the host and
   * cannot tell which inner element fired. Measured in Chromium. Carrying the
   * element here means one way to read it that is right in both places, rather
   * than a `composedPath()[0]` incantation the docs would have to teach.
   */
  readonly element: HTMLElement;
};

/**
 * What `renderMotion` takes. Nothing here changes what the CSS says — the emission is determined
 * by the markup — and every option is about a SEAM the server pass sits on.
 *
 * `wire` is the vocabulary seam: the server has to resolve a preset name or a pack's property the
 * same way the client will, or it emits markup the client then disagrees with. `inline` is the
 * delivery seam, and it has a client half (`motionHost({ hoist: false })`) that must match.
 * `diagnostics` and `nonce` are the audience seam: `problems` comes back to a server process,
 * while the person who wrote the value is looking at a browser.
 */
export type RenderMotionOptions = {
  /**
   * The SAME array the page hands `wireDirectives` — `[motionHost, presets, paint, sequence]` — so a
   * preset name or a pack property resolves on the server exactly as it will on the client. Only
   * the vocabulary registrations take effect here; directive registration and expression seams
   * are accepted and ignored, which is what lets ONE array serve both calls.
   */
  readonly wire?: readonly unknown[];
  /**
   * INLINE delivery — the cache-escape hatch's server half: each rendered element carries its
   * own `<style data-vm-sheet="inline">` child instead of one per-tree sheet, so a cached or
   * replayed FRAGMENT arrives complete. No document-level sheet is written at all, and
   * `@property` cannot ride inline (registration is document-global — measured); the client
   * registers via JS at wire, and a no-JS page's seek is correct untyped. Pair with the
   * client's `motionHost({ hoist: false })` so hydration takes the children over in place.
   */
  readonly inline?: boolean;
  /**
   * Serve only the elements this answers true for, and leave the rest unmarked. `renderHostMotion` from
   * `@verajs/motion/ssr` passes the elements the host hands kinetics, so each element is served by one pass.
   */
  readonly only?: (element: Element) => boolean;
  /**
   * Carry this pass's problems into the rendered page, as one inline `<script>` that logs them to
   * the browser console.
   *
   * **It exists because the audience is not at the other door.** `problems` is returned to the
   * caller, which is a server process; an author working on an SSR-ONLY page — no hydration, so no
   * client scanner ever runs — is looking at a browser, and nothing reaches them there. A refusal
   * only the server terminal hears is a refusal the person who wrote the value never gets.
   *
   * Defaults to `process.env.NODE_ENV !== 'production'`, the convention every JS toolchain already
   * trained people to expect, and which this package can read because it is Node-only. Pass `false`
   * to be certain (an unset `NODE_ENV` otherwise counts as development), or `true` to force it on in
   * a staging build.
   *
   * Emits nothing at all when the pass found no problems, so a clean page carries zero bytes.
   */
  readonly diagnostics?: boolean;
  /**
   * The page's CSP nonce, written on every `<style>` this pass writes and on that script. **Without one, a strict
   * `style-src` blocks the served motion**, and a strict `script-src` blocks the script silently — and a channel that
   * is blocked reports exactly like a page with no problems, which is the failure the option above exists to fix.
   */
  readonly nonce?: string;
};

/**
 * **The page a server pass takes: a `Document`, or the page `parsePage` from `@verajs/ssr` returns** (2026-12-17). One
 * type both satisfy rather than a union of the two, whose `createElement` overloads TypeScript cannot call; described
 * here because motion imports no other package's types. Exactly the members the server passes use, so the typecheck
 * refuses a member it lacks: `nodeType` tells the page from a shadow root, the sheet goes into `head`, the diagnostics
 * script into `body`, and the page is queried.
 */
export type MotionServerPage = {
  /** 9 on both: typed as a `Document` types it, so a `Document` is one of these. */
  readonly nodeType: number;
  readonly head: HTMLHeadElement;
  readonly body: HTMLElement | null;
  /** Absent on a parsed page: its `<html>` tag is kept as text, so nothing can be written on it. */
  readonly documentElement?: HTMLElement;
  createElement<K extends keyof HTMLElementTagNameMap>(name: K): HTMLElementTagNameMap[K];
  querySelectorAll: ParentNode['querySelectorAll'];
};

/** One tree a server pass writes a sheet for: the page's own, or an open shadow root's. */
export type MotionServerTree = MotionServerPage | ShadowRoot;

/** What one pass did — counts for the caller's logs, problems for its diagnostics. */
export type RenderMotionReport = {
  /** Elements marked and covered by emitted CSS. */
  readonly rendered: number;
  /**
   * Elements left for the client: out-of-scope values (stagger groups and anything else
   * `generateSimple` declines) and tick-only elements, whose first frame is JavaScript by
   * definition. These keep the pre-stage-7 behavior — natural state until activation.
   */
  readonly skipped: number;
  /** Distinct CSS rules emitted across every sheet. */
  readonly rules: number;
  /** Everything refused along the way, in the same code+args shape the client reports. */
  readonly problems: readonly { readonly code: string; readonly args: readonly string[] }[];
};

/* ── the lean host (`@verajs/motion/host`) and its drivers ─────────────────────────────────── */

/**
 * The part of the directives kernel's seams the lean host uses, stated here rather than imported: motion does not
 * depend on `@verajs/directives`, which depends on it. Structural, so the kernel's own `KernelSeams` satisfies it.
 */
export type MotionKernelSeams = {
  /** The mark a dual module tests to tell "the kernel called me" from "the author configured me". */
  readonly _$seams$: true;
  /** Register a directive with the kernel. */
  readonly directive: (d: {
    readonly name: string;
    readonly priority?: number;
    readonly init: (element: Element, value: string) => { destroy(): void } | void;
  }) => void;
  /** Contribute a named seam; the kernel refuses a second holder by name. */
  readonly contribute: (name: string, value: unknown) => void;
  /** Read a contributed seam, or `undefined` when nothing has provided it. */
  readonly seam: (name: string) => unknown;
};

/** The page's own settings for the lean host: `motionHost({ play, allowUrls })`. */
export type MotionHostOptions = {
  /** The page default `play`, in seconds, for an element that names none. */
  readonly play?: number;
  /** Let a value that can fetch (`url()` and its family) through. Off by default: an attribute that can fetch can
   *  report that a page was viewed. */
  readonly allowUrls?: boolean;
  /** Let a value use the positioning keys (`position`, `inset` and its longhands, `top`/`right`/`bottom`/`left`,
   *  `z-index`). Off by default, so a value cannot take its element out of the flow. That narrows what markup you
   *  don't control can do; it does not make it safe: `scale` and `translate` still paint an element over its
   *  neighbors, so such markup belongs under `data-vd-untrusted` or strict mode. */
  readonly allowPositioning?: boolean;
};

/** One CSS declaration as the host writes it: `[property, value]`. */
export type MotionDeclaration = readonly [property: string, value: string];

/** An element's motionHost, compiled: what its two states are and how it moves between them. Pure data, and the input of
 *  its content-hashed rule name, so two elements with equal compilations share one set of rules. */
export type MotionCompiled = {
  /** The resting state, before the element plays. */
  readonly base: readonly MotionDeclaration[];
  /** The played state. */
  readonly on: readonly MotionDeclaration[];
  /** Seconds. */
  readonly play: number;
  /** The timing functions, one per animated CSS property, comma-joined in `base`'s order. */
  readonly ease: string;
  /** A timing function written BEFORE `ease`, for an engine that cannot parse `ease` (a spring's `linear()`). */
  readonly fallback: string | null;
  /** Whether a stagger delay is part of this element's rules. */
  readonly staggered: boolean;
  /** Plays once and never reverses. */
  readonly once: boolean;
  /** Promote the animated properties with `will-change`. */
  readonly promote: boolean;
  /** A selector that decides the played state instead of the viewport trigger, or null. */
  readonly when: string | null;
  /** Rests at its START under reduced motion (`hold: 'start'`) instead of its played state. Part of the name, so the
   *  one reduce rule it gets writes the base: no per-element mark and no second rule for every other element. Absent
   *  when not held, so an unheld motion's object is the one it was before holding existed. */
  readonly held?: true;
  /** A scrub's rest under reduced motion, as a progress from 0 to 1 (`hold: 'start'` 0, `'end'` 1, or a number). Absent
   *  when the element writes no `hold`, and on every played motion, so their objects and names are as before. */
  readonly rest?: number;
  /** A scrub's `scroll` range as written (`'top 80%, bottom 20%'`), for its driver to read. Absent on the default range
   *  and on every played motion. */
  readonly range?: string;
  /** A pointer scrub's source chain (`'x'`, `'x,y'`), for its driver to read. Absent on every other motion. */
  readonly pointer?: string;
  /** A pointer scrub's anchor as written (`'self'` or a selector). Absent without one. */
  readonly anchor?: string;
  /** A pointer scrub's `inertia` in seconds, when written (its driver's default otherwise). */
  readonly inertia?: number;
};

/** A stylesheet the host writes one root's rules into, and what it has already written there. */
export type MotionDelivery = {
  /** The `<style>` element carrying the sheet. */
  readonly element: HTMLStyleElement;
  /** Its sheet. */
  readonly sheet: CSSStyleSheet;
  /** Rule names already written, so equal compilations share one set of rules. */
  readonly written: Set<string>;
  /**
   * DEVELOPMENT ONLY: each written name's text, so two DIFFERENT texts under one name are told apart and the second is
   * refused by name. Absent in production, which trusts the 64-bit name. A name read back from a server-rendered sheet
   * maps to `''`: its text is unknown, so the first client text under it is taken as its own.
   */
  texts?: Map<string, string>;
  /** The `(prefers-reduced-motion: reduce)` block, made on first use. */
  reduced: CSSMediaRule | null;
  /** The `(scripting: none)` block, made on first use. */
  noJs: CSSMediaRule | null;
};

/** What a driver needs from the host to write one compiled motion's rules into a sheet. */
export type MotionWrite = (parent: CSSStyleSheet | CSSGroupingRule, selector: string,
  declarations: readonly MotionDeclaration[]) => void;

/**
 * **`motion-kinetics`: the full runtime, wired as a module** (`@verajs/motion/kinetics`). The CSS drivers never import
 * it: an element whose value names a key its driver cannot play (`MotionDriver.needs`) is handed to it whole, looked up
 * per element, and one that started before it was wired is moved to it when it arrives (the host's `started`).
 */
export type MotionKinetics = {
  /** Who holds the seam: kinetics, or `./keyframes` wired before it (`next` is then kinetics, once it is wired). */
  readonly kind: 'kinetics' | 'keyframes';
  /** The module behind this one on the seam: `./keyframes` answers first and asks it for the rest. */
  readonly next?: MotionKinetics;
  /**
   * An element this seam's module serves through the host's own sheet on a server (`renderHostMotion`): its name and rules,
   * null when the value is refused, undefined when it is not the module's. `step` counts a staggered element, so it is
   * asked only for one that is.
   */
  readonly serve?: (parsed: Record<string, string>, need: string | undefined, kind: MotionDriver['kind'], settings: MotionHostOptions,
    words: MotionVocabulary, step: () => number | null, problem: (code: string, args: readonly string[]) => void) => MotionServed | null | undefined;
  /** Show motion even while the system asks for less: the host's development-only `enableMotion()`. */
  readonly force?: () => void;
  /**
   * Whether an element is this module's, asked before its driver compiles it: `need` is the first key its driver cannot
   * play (`MotionDriver.needs`). The module answers for the keyframes too, which the CSS drivers cannot tell.
   */
  readonly takes: (parsed: Record<string, string>, need: string | undefined, kind: MotionDriver['kind']) => boolean;
  readonly attach: (element: Element, value: string) => (() => void) | undefined;
};

/**
 * A DRIVER: what makes a compiled motion move. The host compiles, delivers and marks; the driver writes the rules
 * that are its own (a transition's timing, a trigger's selector) and starts and stops each element. Contributed as
 * the kernel seam `'motion-driver'` (a play driver), `'motion-driver-scroll'` (a scroll driver) or `'motion-driver-pointer'`
 * (a scrub driven by the pointer: `play: 'scroll'` with a `pointer` source).
 */
export type MotionDriver = {
  /**
   * Which values it drives: `'play'` (played once on a trigger: `intersection`) or `'scroll'` (`play: 'scroll'`,
   * scrubbed by scroll). The host picks the driver by the value's `play` and asks the seam for that kind,
   * `'motion-driver'` or `'motion-driver-scroll'`; a late driver starts only the elements that waited for its kind.
   */
  readonly kind: 'play' | 'scroll' | 'pointer';
  /** The shape of the rules this driver writes, as a short token bumped whenever that shape changes: it is part of
   *  every rule's name, so two versions of a driver on one page never share a name for different rules. */
  readonly shape: string;
  /**
   * Write the rules for a motion named `name`, once per sheet. `allowUrls` is the page's setting, for a driver that
   * writes rules of a kind `write` does not (the scroll driver's `@keyframes`), so the URL refusal holds there too.
   */
  readonly rules: (delivery: MotionDelivery, name: string, compiled: MotionCompiled, write: MotionWrite,
    allowUrls: boolean) => void;
  /**
   * The top-level keys this driver owns (`scroll`'s range, `pin`, …), by name. The host's development check names a
   * key owned by a driver that is not the element's; a test holds the host's table equal to each driver's list.
   */
  readonly keys?: readonly string[];
  /**
   * Vet the keys this driver owns on one read value, before the host compiles it: false refuses the element (the host
   * then holds it, unmarked), after `problem` has said why in development.
   */
  readonly accepts?: (parsed: Record<string, string>, problem: (code: string, args: readonly string[]) => void, seams: MotionKernelSeams) => boolean;
  /**
   * The first key in this value that only kinetics plays (`@verajs/motion/kinetics`), or undefined: a CSS driver's own
   * list of what it cannot play. With kinetics wired the host hands such an element to it whole; without, the driver
   * plays what CSS can (its `accepts` names the key, and holds the element for a key whose absence changes the look).
   */
  readonly needs?: (parsed: Record<string, string>) => string | undefined;
  /**
   * **The driver's own part of the compiled motion**, read from the same value after the host compiles it: its fields are
   * merged into the object BEFORE it is named, so two values differing only in what this reads get their own rules. The
   * host carries the call alone; the reading (`./scroll`: a scrub's `hold` and `scroll` range) ships in the driver's
   * bundle, so a page without that driver pays for none of it.
   */
  readonly compiles?: (parsed: Record<string, string>,
    problem: (code: string, args: readonly string[]) => void, seams: MotionKernelSeams) => Pick<MotionCompiled, 'rest' | 'range' | 'pointer' | 'anchor' | 'inertia'> | null;
  /**
   * **Own the element whole**: parse, deliver and drive it with the driver's own code, from the raw attribute value.
   * Answers its teardown, or nothing when the element cannot animate. A driver that has this is handed the element
   * INSTEAD of the host's compile, naming and key checks, so the element's problems are reported once, in the driver's
   * words. The scroll driver has it: it runs the classic runtime, whose parser, delivery and diagnostics are its own.
   */
  readonly attach?: (element: Element, value: string) => (() => void) | undefined;
  /**
   * Show this driver's motion even while the system asks for less: the host's `enableMotion()` calls it, in
   * DEVELOPMENT only. A driver whose elements the host's own rules cover needs none.
   */
  readonly force?: () => void;
  /**
   * Start driving an element whose rules are written and whose name is set. `line` is its trigger line (the element
   * plays once its top crosses this percentage of the viewport; 100: it enters). It rides beside `compiled`, not in it:
   * the line writes no rule, so elements that differ only by line share one name and one rule set.
   */
  readonly start: (element: Element, compiled: MotionCompiled, line: number, seams: MotionKernelSeams) => void;
  /** Stop driving an element; its rules stay, shared by others. */
  readonly stop: (element: Element, seams: MotionKernelSeams) => void;
};

/**
 * **Pointer sources from another module** (`@verajs/motion/tilt`: `tilt-x`, `tilt-y`), contributed as the kernel seam
 * `'motion-pointer-source'`. The CSS pointer driver looks it up at use, only for a chain naming a token it does not read
 * itself, and hands the element over whole: the source module listens, settles by `tau` and writes `--vm-p`.
 */
export type MotionPointerSource = {
  readonly tokens: readonly string[];
  /** Whether this page has the source (`fine`: whether a precise hovering pointer exists, which wins over it). */
  readonly available: (view: Window, fine: boolean) => boolean;
  /** Drives an element from now on. **Called under reduced motion too:** the source follows the setting itself, at rest with
   *  nothing listening while the visitor asks for less motion, and on again when they no longer do. */
  readonly start: (element: HTMLElement, token: string, tau: number) => void;
  /** Stops an element it drives; a no-op for one it does not. */
  readonly stop: (element: HTMLElement) => void;
  /** Said once in development when an element names a token (the Safari permission line). */
  readonly named?: (problem: (code: string, args: readonly string[]) => void) => void;
};

/**
 * Vocabulary the opt-in modules give the compiler, each contributed as a kernel seam
 * of its own (`'motion-presets'`, `'motion-springs'`, `'motion-stagger'`).
 * Each is absent until its module is wired, and the compiler refuses what needs one by naming the module.
 */
export type MotionVocabulary = {
  /** Preset names to their object text (`presets`). */
  presets?: Readonly<Record<string, string>>;
  /** Preset names to their trigger line, a percent of the viewport (`presets`), for an element with no `scroll` of its own. */
  lines?: Readonly<Record<string, number>>;
  /** An easing it can resolve (`springs`): the curve, and a fallback for an engine that cannot parse it. */
  ease?: (text: string) => { readonly resolved: string; readonly fallback: string } | null;
  /** The stagger step, as a fraction of `play` per sibling, for an element (`stagger`), or null. */
  stagger?: (element: Element) => number | null;
};

/** A `loop` as read: how many times (`'3'`, `'infinite'`), every second one backwards, and the seconds held between two. */
export type MotionLoop = { readonly count: string; readonly alternate: boolean; readonly gap: number };

/** What `MotionKinetics.serve` answers: the element's rule name, and its rules, written once per sheet. */
export type MotionServed = {
  readonly name: string;
  /** Writes the motion's rules, or none and answers false, where its gate leaves something open: the element is left out. */
  readonly rules: (delivery: MotionDelivery) => boolean;
};

/** A play in the page's hands. Each call but `seek` goes on from where it is. */
export type Playback = {
  /** Play to the end, from where it is; from the start when it is at its end. */
  play(): Playback;
  /** Hold it where it is. A loop stays held until `play`: scrolling, a gate or motion allowed again does not start it. */
  pause(): Playback;
  /** Play back to the start, from where it is. */
  reverse(): Playback;
  /** Go to a place in the play, from 0 to 1, and hold there. In an endless loop, a place in one pass, its gap counted. */
  seek(progress: number): Playback;
  /** How fast it plays: 1 as written, 2 twice as fast. A number above 0. It holds for what is playing and for what these
   *  calls start; a play that scrolling starts later runs as written. */
  rate: number;
  /** Settles when nothing is left to play, or the element is gone; at once with no motion or under reduced motion. It never
   *  rejects. An endless loop settles when it is stopped. A way back turned round before it is done is still the same run,
   *  so it settles at the end of that; read it again for the next one. A loop held at its start has no run: at once. */
  readonly finished: Promise<void>;
};

/**
 * **One activation batch's generated values, by their text** (a region's `add` calls between two flushes, group.ts).
 * A list of a hundred `fade-up`s generates once, as the server's render already does: measured on Chromium, 100
 * elements wired at once, kinetics' synchronous activation read 8.6 → 6.7 ms with one value and 8.2 → 6.5 ms with seven,
 * and 9.0 against 8.9 ms when every value differs.
 *
 * The text alone is the key because nothing else reaches the generator: `generateSimple` reads only `parsed`, and
 * `parsed` differs between two elements carrying one text only in what the generator never reads (the node, its
 * stagger offsets, its refusals). The region's parse context is fixed for the region's life, and a registration that
 * could parse the text differently moves `vocabularyEpoch`, which bypasses the memo. Kept: only a non-null result, so a
 * refusal regenerates and is reported for every element. A value with a length keyframe position is not kept either, to
 * save work rather than for correctness: the flush regenerates such an element at its own size (`finishRuntimeElements`),
 * so a shared record would only be delivered and replaced. The record is shared, so nothing writes to it (frozen in
 * development).
 */
export type GenerateMemo = { readonly _epoch: number; readonly _byText: Map<string, Generated> };

/** The device's last reading in the screen's frame, its neutral pose, and whether that pose is taken. */
export type Tilt = { x: number; y: number; bx: number; by: number; set: boolean };

/** A set of motion modules as one: wired as it is, or called with options first. */
export type MotionBundle = {
  (options?: MotionHostOptions): (seams: MotionKernelSeams) => void;
  (seams: MotionKernelSeams): void;
};

/** One keyframe stop. */
export type Stop = { at: number; value: string };

/** One stop of a list: its place in percent, and its value as written. */
export type MotionStop = Stop;

/** What `renderHostMotion()` did, and what it could not. */
export type RenderHostMotionReport = {
  /** Elements marked and given rules. */
  readonly rendered: number;
  /** Elements this pass owns that could not be served (a refused value, no play driver wired). */
  readonly skipped: number;
  /** Every problem, as code and arguments, in the order met. */
  readonly problems: readonly { readonly code: string; readonly args: readonly string[] }[];
};

/** One pack's contribution: its rows, and the tick functions it registers under the names its values use. */
export type VocabularyItem = {
  readonly rows: WirableTree;
  readonly functions?: Readonly<Record<string, MotionFunction | MotionFunctionModule>>;
  /**
   * A preset table (`presets`): each name's motion value as TEXT, the lean host's own rows. The scroll driver answers
   * classic's preset lookups from it, so an element the classic runtime takes (`{ preset: 'fade-up', play: 'scroll' }`)
   * resolves the same names the host does: one table, read where it was wired.
   */
  readonly presets?: Readonly<Record<string, string>>;
};

/** What `seam('motion-vocabulary')` answers: the driver's registrar, or the list of packs waiting for one. */
export type VocabularyRegistrar = { push: (item: VocabularyItem) => unknown };
