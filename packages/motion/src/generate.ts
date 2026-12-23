/**
 * Generation — a parsed animation becomes CSS text, once, at activation.
 *
 * The write path's stage 3, scoped to the SIMPLE case on purpose: no bands, no per-property ease,
 * no discrete holds, no geometry-dependent positions, no pack properties with their own machinery.
 * `generateSimple` answers null outside that scope and the caller keeps the old path — the gate
 * that lets both paths coexist while parity is proven, rather than a flag nobody remembers.
 *
 * Reuse over rewrite, and one deliberate exception. The stop values come from the same
 * `composeTransform`/`composeFilter`/`format` the runtime writes with, so the generated text cannot
 * drift from what the old path would have painted — that agreement is asserted engine-side by the
 * parity suite. The exception is a ten-line linear `valueAt` instead of `curve.ts`: the curve
 * machinery is per-frame-optimized (arena views, persistent slopes) and slated for deletion, and
 * threading its arena through a once-per-activation loop would preserve exactly the code this
 * rewrite exists to remove.
 *
 * Easing maps verbatim: our `ease` shapes each SEGMENT (`curve.ts` measures it so), and CSS's
 * `animation-timing-function` applies per keyframe interval — the same model, so the authored
 * string is emitted as-is and the browser's solver replaces ours.
 */
import { HOVERS, TOUCHES, unhovered } from './gate.js';
import { parseMotion } from './parse.js';

import { composeTransform, composeFilter, sortForApply } from './apply.js';
import { format } from './schema.js';

import { contentHash, PROGRESS_PROPERTY, STAGGER_PROPERTY, STAGGER_BACK_PROPERTY, SCROLL_PROPERTY, RANGE_START_PROPERTY, RANGE_SIZE_PROPERTY } from './registry.js';

import { normalizePosition } from './dom.js';
import { REST_PROPERTY, SEEK_REST, staticRest } from './rest.js';
import type { Band, ElementMotion, Generated, GeneratedGroup, GeometryContext, ParsedElement, RawKeyframe } from './types.js';

/**
 * **The reduced-motion exclusion — the developer force override's CSS half.**
 *
 * Brian's ruling: *"a developer force override via a root marker only JS sets, so the no-JS
 * neutralizer still holds."* Without it the two halves contradict: `enableMotion()` sets JS state
 * (`group.ts`), a media query answers to the OS preference, and the element jumps. **Measured before
 * this existed — transition mode read 1 (instant jump) and seek mode read 0 (stuck, because seek
 * drives THROUGH `animation` and the tail cancels it); both with controls green.**
 *
 * **ONE RULE CARRIES BOTH SELECTORS, and that is why the emitter needs no root context.** This file
 * does not know whether its CSS lands in a document or a shadow root — only `registry.acquire` does.
 * `:root` matches nothing inside a shadow sheet and `:host` matches nothing in a document sheet, yet
 * BOTH parse as valid syntax in either, so each half applies only in its own tree and the list is
 * never invalidated. **Measured on Chromium, Firefox and WebKit, four cells each**, before choosing
 * — because a selector list containing a member an engine does not support is exactly where engines
 * differ. `:host-context(html:not(…))` was the other candidate and fails in the DANGEROUS direction:
 * Firefox and WebKit drop the whole declaration even when the marker is absent, so the neutralizer
 * would vanish rather than the override merely failing.
 *
 * **KNOWN HOLE, and it is out of contract rather than fixable here.** CSS cannot tell a JS-set
 * attribute from an authored one, so `<html data-vm-force>` in static markup defeats the neutralizer
 * with no JS running — measured, in both trees. **Authoring this marker by hand is out of contract**
 * (`llms.txt`), and a `__DEV__` warning fires when it is present before JS sets it. The only
 * structurally closed alternative is JS REMOVING the neutralizer rather than CSS excluding a marker;
 * it is a real design rather than a tweak (rules are content-hashed and cached per root, and
 * `revert`/`revert-layer` do not restore "whatever the other author rules said"), so it is recorded
 * as a costed option rather than taken.
 */
const unforced = (selector: string): string =>
  `:root:not([data-vm-force]) ${selector}, :host(:not([data-vm-force])) ${selector}`;


/**
 * Band merge for one width — THE band semantics, shared with the runtime (it imports this; the
 * reverse would cycle). Per keyframe: a band entry REPLACES the base entry at its position or is
 * pushed; overlapping bands apply in authored order, later winning per position. Generation and
 * the old path calling one function is what makes the @media output and the resize path agree by
 * construction instead of by parallel maintenance.
 */
export const mergeBandsForWidth = (
  keyframes: readonly RawKeyframe[],
  bands: readonly Band[],
  width: number
): RawKeyframe[] => {
  const merged: RawKeyframe[] = [...keyframes];
  for (const band of bands) {
    /** Half-open, [min, max + 1): a band's max is a whole pixel, and a fractional width (767.5 on a zoomed or
     *  high-DPR page) between `max` and the next band's `min` is the lower band's, as the @media query below says. */
    if (width < band.min || width >= band.max + 1) continue;
    for (const k of band.keyframes) {
      /** Linear scan, not a keyed map: keyframe counts are 2-6, and this is smaller. */
      const at = merged.findIndex((m) => m.position === k.position && m.positionUnit === k.positionUnit);
      if (at < 0) merged.push(k);
      else merged[at] = k;
    }
  }
  return merged;
};


/** Linear value of one animation at `position`, clamped at the authored ends — the same math
 *  `evaluate` does on its straight-line path, without the per-frame arena it carries. */
const valueAtFrames = (frames: readonly RawKeyframe[], position: number): number => {
  if (position <= frames[0]!.position) return frames[0]!.value;
  const last = frames[frames.length - 1]!;
  if (position >= last.position) return last.value;
  for (let i = frames.length - 2; i >= 0; i--) {
    const a = frames[i]!;
    if (position < a.position) continue;
    const b = frames[i + 1]!;
    const run = b.position - a.position;
    return run === 0 ? b.value : a.value + ((position - a.position) / run) * (b.value - a.value);
  }
  return frames[0]!.value;
};

/** One group's working state while its rules are composed. */
type Grouped = {
  readonly ease: string;
  readonly varName: string;
  readonly members: ElementMotion[];
};

/**
 * The simple case, or null.
 *
 * Null is the contract, not a failure: it routes the element to the old write path, which stays
 * authoritative for everything outside this scope until later stages widen it.
 */


type Writable<T> = { -readonly [K in keyof T]: T[K] };

/** The independent longhand (`translate`, `rotate`, `scale`) a transform member flips to. */
const longhandOf = (a: ElementMotion): string => {
  const fn = a.property.cssFunction!;
  return fn.startsWith('translate') ? 'translate' : fn.startsWith('rotate') ? 'rotate' : 'scale';
};

/**
 * Whether the independent-transform flip CAN hold an element's transforms — its guards, shared by
 * two paths (an ease split across groups, a misaligned split inside one group). "Where possible"
 * (the spec's words) is checked, not assumed: `skew-*` has no independent property; `rotate` holds
 * ONE axis; `scale` beside `scale-x`/`scale-y` would need a per-stop product, which linear
 * interpolation between stops would then get wrong mid-interval; a perspective prefix has no
 * longhand. Module-level and called only when a split asks, so the common element pays nothing.
 */
const canFlip = (members: readonly ElementMotion[], transformPrefix: string): boolean => {
  let rotates = 0, scale = false, scaleAxis = false;
  if (transformPrefix) return false;
  for (const a of members) {
    const fn = a.property.cssFunction!;
    if (fn.startsWith('skew')) return false;
    if (fn.startsWith('rotate')) rotates++;
    const key = a.property.key;
    if (key === 'scale') scale = true;
    else if (key === 'scale-x' || key === 'scale-y') scaleAxis = true;
  }
  return rotates < 2 && !(scale && scaleAxis);
};

export const generateSimple = (parsed: ParsedElement, geometry?: GeometryContext): Generated | null => {
  /** A TICK-ONLY element is a real shape — `{ scroll: '…', function: 'drawFrame' }` — and generates
   *  no CSS at all: zero groups, zero rules. It rides this path for the drive machinery (chase,
   *  ramp, the variable write) aimed at its function. Anything else with no animations is the
   *  old path's problem. */
  if (!parsed.animations.length && typeof parsed.settings['function'] !== 'string') return null;

  /**
   * `progress: '--x'` renames the variable — one write serves the animation AND the author's CSS.
   * The bare-identifier form is the STATE destination, which does not exist yet; those elements
   * stay on the old path, whose `progressProperty` machinery they never used anyway.
   */
  /** The bare-identifier progress form is refused at PARSE (motion-setting-progress guards the
   *  name grammar), so no gate is needed here — the setting is always a custom property name. */
  const progress = parsed.settings['progress'];
  const varName = typeof progress === 'string' ? progress : PROGRESS_PROPERTY;

  for (const animation of parsed.animations) {
    /** `setup` is NOT a gate (8b): it runs at activation through the directive layer regardless
     *  of write path. `discrete` still refuses — a third-party module may hold values the
     *  browser must not blend; nothing shipped carries it since paint went native (8c). */
    if (animation.property.discrete) return null;
    /** Geometry positions generate WITH geometry (8d) and wait for the client without it. */
    if (!geometry &&
      (animation.keyframes.some((frame) => frame.positionUnit !== '%') ||
        animation.bands.some((b) => b.keyframes.some((frame) => frame.positionUnit !== '%')))) return null;
  }

  const ease = parsed.settings['ease'];
  const elementEase = typeof ease === 'string' ? ease : 'linear';
  /**
   * Per-category smoothing seeks a category's animations by its OWN variable — `--vm-p-transform`
   * chases at `transform-inertia`'s rate while everything else follows the base — so the variable
   * is part of the group key below. The per-category names are the engine's, never the renamed
   * base: the author's `progress` property keeps carrying the one unsmoothed number.
   */
  const wantsTransformVar = parsed.settings['transform-inertia'] !== undefined;
  const wantsFilterVar = parsed.settings['filter-inertia'] !== undefined;
  const varOf = (category: string): string =>
    category === 'transform' && wantsTransformVar ? `${PROGRESS_PROPERTY}-transform`
    : category === 'filter' && wantsFilterVar ? `${PROGRESS_PROPERTY}-filter`
    : varName;

  /**
   * EASING GROUPS. `animation-name` takes a list, so a value with two timing functions — or two
   * smoothing rates — is two `@keyframes` rules on one element, every entry seeked by its own
   * variable. The partition key is `(seek variable, effective ease)`: two axes that both force a
   * separate list entry, for different reasons.
   */
  const groups: Grouped[] = [];
  const groupByKey = new Map<string, Grouped>();
  const keyOf = new Map<ElementMotion, string>();
  for (const animation of parsed.animations) {
    const effectiveEase = animation.ease ?? elementEase;
    const seekVar = varOf(animation.property.category);
    const key = `${seekVar} ${effectiveEase}`;
    keyOf.set(animation, key);
    let group = groupByKey.get(key);
    if (!group) {
      group = { ease: effectiveEase, varName: seekVar, members: [] };
      groupByKey.set(key, group);
      groups.push(group);
    }
    group.members.push(animation);
  }

  /**
   * The constraint the whole split lives under: two animations in the list CANNOT write one CSS
   * property — the later wins outright, nothing composes. `filter` and each plain property must
   * therefore sit inside one group. `transform` gets one escape hatch below.
   */
  const owner = new Map<string, string>();
  const claim = (cssProperty: string, key: string): boolean => {
    const seen = owner.get(cssProperty);
    if (seen !== undefined && seen !== key) return false;
    owner.set(cssProperty, key);
    return true;
  };
  for (const animation of parsed.animations) {
    if (animation.property.category === 'filter') {
      if (!claim('filter', keyOf.get(animation)!)) return null;
    } else if (animation.property.cssProperty) {
      if (!claim(animation.property.cssProperty, keyOf.get(animation)!)) return null;
    }
  }

  /**
   * `perspective` is a transform FUNCTION, so on the generated path it must live INSIDE the
   * composed keyframes — an inline prefix loses to the animation outright. (The inline path
   * carried it as a per-frame prefix; that path is gone, and this closes the gap the flip had
   * silently opened.) It has no independent-property spelling, so it refuses the flip.
   */
  const perspective = parsed.settings['perspective'];
  /** GATED on a 3D member: with only 2D functions after it, perspective() is visually inert —
   *  noise bytes and a rendering-context trigger for nothing. (Parity-agreed with omni; both
   *  emissions carry this gate.) */
  const wantsDepth = parsed.animations.some((a) =>
    a.property.key === 'translate-z' || a.property.key === 'rotate-x' || a.property.key === 'rotate-y');
  /**
   * PERSPECTIVE AS A VARIABLE (owner-ratified 2026-09-10, deferral overruled: pre-adoption
   * churn is cheap, post-adoption churn breaks builds): the authored value becomes the
   * FALLBACK, so a container retunes a whole scene with one line of ordinary CSS —
   * `.scene { --vera-perspective: 1400px }` — no new grammar, no JS. AUTHOR-namespaced
   * (--vera-*), deliberately: the override door is authored surface BY DEFINITION, and naming
   * it vm would have made "if a name appears in an author's code, it is not vm" false — the
   * doctrine's negative test stays absolute and machine-checkable (omni's catch, same hour).
   * Machine emission READING an authored variable breaks no rule; that is what var() is for.
   */
  const transformPrefix = perspective !== undefined && wantsDepth
    ? `perspective(var(--vera-perspective, ${perspective})) ` : '';

  /* ── TRANSITION-MODE PLAY (compile-time dispatch, no authoring surface) ──────────────────────
   *
   * A play whose value CSS transitions can express skips keyframes entirely: base declarations
   * plus an active state, one attribute flip, the compositor owning the clock (measured: under
   * main-thread load at scale, transitions held vsync where the ramp dropped to ~26fps — the
   * jank harness in the decision log). The RAMP FALLBACK stays for what transitions cannot
   * carry: progress/tick riders (no live number exists during a transition), pulse shapes
   * (first==last — no net change, nothing fires), width bands and geometry positions (v1),
   * per-category smoothing, and any multi-member target mixing shapes (refuse-don't-distort).
   * Dispatch matrix is parity-agreed with omni's shipped v1.
   */

/**
 * SPRING SYNTHESIS — `spring` / `spring(<bounce>)` becomes `linear()` control points at
 * generation, so the compositor carries the physics and the runtime carries nothing (the cede
 * doctrine; when CSS ships a native spring() this whole function becomes a cede-table
 * stand-down). Closed-form underdamped settle: damping picked so the envelope decays to <0.1%
 * by the end of the duration (zeta*omega = 7), bounce mapping zeta = 1 - bounce. Emitted as a
 * declaration PAIR everywhere it lands — fallback first, linear() second — because a linear()
 * an engine cannot parse must cost that declaration alone, never the whole shorthand.
 */
const springToLinear = (spec: string): { fallback: string; resolved: string } | null => {
  const match = /^spring(?:\(\s*(0|0?\.\d+)\s*\))?$/.exec(spec);
  if (!match) return null;
  const bounce = match[1] === undefined ? 0.25 : Number(match[1]);
  const zeta = Math.max(0.05, 1 - bounce);
  const decay = 7;
  const omega0 = decay / zeta;
  const omegaD = omega0 * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
  const samples = 16 + Math.round(16 * bounce);
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = 1 - Math.exp(-decay * t) * (Math.cos(omegaD * t) + (decay / omegaD) * Math.sin(omegaD * t));
    /** THE SPEC'S ROUNDING RULE — floor(x*1e4 + 0.5)/1e4, sign-independent by construction:
     *  Math.round and PHP's round() diverge only on NEGATIVE half-cases, and spring samples are
     *  non-negative only BY A FACT ABOUT THE CURVE — a future anticipation family would break
     *  that coincidence silently. The mirror form makes byte-parity unconditional (omni's
     *  catch); both engines carry this exact expression. */
    points.push(String(Math.floor((i === samples ? 1 : x) * 1e4 + 0.5) / 1e4));
  }
  return { fallback: 'ease-out', resolved: `linear(${points.join(', ')})` };
};

  const transitionEmission = ((): Generated | null => {
    const play = parsed.settings['play'];
    if (typeof play !== 'number') return null;
    /**
     * THE POINTER ROW (SPEC-POINTER §4, second amendment — peer-ratified with the twin): a
     * transition's driver is binary (armed on/off, the platform owning time) and cannot sweep
     * to a pointer's fraction, so a pointer-sourced play falls THROUGH to seek emission, where
     * the ramp clock sweeps to the pointer's number at `play`-proportional speed. Positioned
     * with the driver-capability refusals, above the value-shape checks — it is one of them.
     */
    if (typeof parsed.settings['pointer'] === 'string') return null;
    if (typeof parsed.settings['function'] === 'string' || parsed.settings['progress'] !== undefined) return null;
    if (wantsTransformVar || wantsFilterVar) return null;
    if (!parsed.animations.length) return null;
    for (const a of parsed.animations) {
      if (a.bands.length) return null;
      if (a.keyframes.some((f) => f.positionUnit !== '%')) return null;
    }

    /** Targets: the CSS property each member writes — transform and filter composite. */
    const buckets = new Map<string, ElementMotion[]>();
    for (const member of parsed.animations) {
      const target = member.property.category === 'transform' ? 'transform'
        : member.property.category === 'filter' ? 'filter'
        : member.property.cssProperty!;
      const bucket = buckets.get(target);
      if (bucket) bucket.push(member);
      else buckets.set(target, [member]);
    }

    const plainMember = (m: ElementMotion): boolean =>
      m.keyframes.length <= 2 &&
      m.keyframes.every((f) => f.position === 0 || f.position === 100);

    const at = (m: ElementMotion, stop: number): number => valueAtFrames(m.keyframes, stop);
    const composedAt = (target: string, members: ElementMotion[], stop: number): string => {
      if (target === 'transform') {
        const sorted = sortForApply(members);
        return `${transformPrefix}${composeTransform(
          { animations: sorted, values: sorted.map((m) => at(m, stop)) })}`;
      }
      if (target === 'filter') {
        const sorted = sortForApply(members);
        return composeFilter({ animations: sorted, values: sorted.map((m) => at(m, stop)) });
      }
      const m = members[0]!;
      if (m.property.parseText) {
        const frame = stop === 0 ? m.keyframes[0]! : m.keyframes[m.keyframes.length - 1]!;
        return frame.text ?? '';
      }
      return `${format(at(m, stop))}${m.unit}`;
    };

    /** The synthesized easing: a shaped member's value trajectory as linear() control points —
     *  normalized (v−v0)/(vN−v0), overshoot legal, ends pinned at 0% and 100%. LONGHAND
     *  emission only: the shorthand carrying linear() diverges across engines (measured). */
    const linearFor = (m: ElementMotion): string | null => {
      const frames = [...m.keyframes].sort((x, y) => x.position - y.position);
      const v0 = frames[0]!.value;
      const vN = frames[frames.length - 1]!.value;
      if (v0 === vN) return null;
      const points = frames.map((f) =>
        `${format((f.value - v0) / (vN - v0))} ${format(f.position)}%`);
      if (frames[0]!.position > 0) points.unshift(`0 0%`);
      if (frames[frames.length - 1]!.position < 100) points.push(`1 100%`);
      return `linear(${points.join(', ')})`;
    };

    const targets: { property: string; base: string; active: string; timing: string }[] = [];
    for (const [target, members] of buckets) {
      let timing: string | null;
      if (members.length === 1) {
        const m = members[0]!;
        if (m.property.parseText && !plainMember(m)) return null;
        timing = plainMember(m)
          ? (m.ease ?? elementEase)
          : linearFor(m);
        if (timing === null) return null;
      } else {
        /** Multi-member composite: every member strict from→to and ONE agreed timing, or the
         *  ramp keeps it — a shaped member's curve smeared over co-members is the distortion
         *  both engines refuse. */
        if (!members.every(plainMember)) return null;
        const eases = new Set(members.map((m) => m.ease ?? elementEase));
        if (eases.size > 1) return null;
        timing = [...eases][0]!;
      }
      const baseValue = composedAt(target, members, 0);
      const activeValue = composedAt(target, members, 100);
      if (baseValue === activeValue) return null;
      targets.push({ property: target, base: baseValue, active: activeValue, timing });
    }
    if (!targets.length) return null;

    const hint = parsed.settings['will-change'] === true
      ? ` will-change: ${targets.map((t) => t.property).join(', ')};` : '';
    const baseDecls = targets.map((t) => `${t.property}: ${t.base};`).join(' ') + hint;
    const activeDecls = targets.map((t) => `${t.property}: ${t.active};`).join(' ');
    /** The way in's delay rides the active rule alone, which follows the armed rule in the sheet at the same
     *  specificity; the no-script and reduced-motion rules have no transition to delay. */
    const inDelay = ` transition-delay: ${targets.map(() => `calc(var(${STAGGER_PROPERTY}, 0) * ${format(play)}s)`).join(', ')};`;
    const longhands =
      `transition-property: ${targets.map((t) => t.property).join(', ')}; ` +
      `transition-duration: ${targets.map(() => `${format(play)}s`).join(', ')}; ` +
      /**
       * The per-sibling STAGGER, in play mode, is a TIME offset mirrored on the way out (Brian, 2026-12-17, omni's
       * model): `stagger: '12%'` under `play: 0.6` cascades siblings 72ms apart going in, and the last in leaves
       * first. A transition takes its delay from the state it goes TO, so the resting rule here delays by the offset
       * back (`--vm-sb`) and the active rule by the offset in (`--vm-so`), each a var with one shared rule (never a
       * rule fork). An unstaggered element reads the fallback 0 and the calc collapses. Before, one delay served both
       * ways and the group left first-in-first-out (Chromium, 2026-12-17: in a/b/c at ~47/97/164 ms, out at ~29/79/146).
       */
      `transition-delay: ${targets.map(() => `calc(var(${STAGGER_BACK_PROPERTY}, 0) * ${format(play)}s)`).join(', ')}; ` +
      (targets.some((t) => springToLinear(t.timing))
        ? `transition-timing-function: ${targets.map((t) => springToLinear(t.timing)?.fallback ?? t.timing).join(', ')}; ` +
          `transition-timing-function: ${targets.map((t) => springToLinear(t.timing)?.resolved ?? t.timing).join(', ')};`
        : `transition-timing-function: ${targets.map((t) => t.timing).join(', ')};`);
    /**
     * THE WHEN-FOLD — the gate lives in the cascade. For a transition-mode element whose `when`
     * has no riders (`run-once` keeps the JS gate: a latch is a memory, and CSS has none), the
     * active rule's selector IS the author's condition: `:where(<when>)` contributes ZERO
     * specificity — one corpus row proves a wild `#id.class[attr]` still lands 0-2-0 — so the
     * doubled-marker arithmetic holds for any selector the screen admits (when's own validator:
     * engine-parsed, :has() refused, ≤200 chars; and `parse.ts` drops one that leaves a bracket, string, comment or
     * escape open, which an engine's `querySelector` takes, so the text embedded here ends where it is written to end). Consequences, each deliberate:
     * - the gate BEHAVES with no JavaScript at all — an SSR page toggling classes by any means
     *   (:hover included) animates before wire. The first emission that behaves rather than
     *   merely showing an end state; the SPEC's scripting section claims it, so there is no
     *   no-script rule here — pinning an end state would fight the live gate. The slot after the
     *   active rule carries a `:hover` gate's second rule instead (`gate.ts`), else it is EMPTY.
     * - reduced-motion keeps both STATES reachable and removes only the MOTION: the per-hash
     *   block becomes `transition: none` alone, instant flips instead of a pinned end.
     * - the runtime keeps its gate WATCH (events, the oscillation breaker) but stops writing
     *   the on-marker: CSS owns the paint, JS keeps the guards. Nothing is lost.
     * The gate joins the hash: identical declarations under different conditions are different
     * identities, or the second element's gate would never reach the shared sheet.
     */
    const when = typeof parsed.settings['when'] === 'string' && parsed.settings['run-once'] !== true
      ? parsed.settings['when'] : null;
    /** Held at its start (`hold: 'start'`): its own name, whose reduce rule writes the base. Only a held motion's text
     *  changes, so every other name is what it was, and no element carries a mark or a second rule for it. */
    const held = parsed.settings['hold'] === 0;
    const still = when === null ? null : /*@__NOINLINE__*/ unhovered(when);
    const gated = (selector: string): string => `:where(${selector})[data-vm-motion="${hash}"][data-vm-motion] { ${activeDecls}${inDelay} }`;
    const hash = contentHash(`${baseDecls} ${longhands}||${activeDecls}||${when ?? ''}${held ? '||held' : ''}`);

    return {
      hash,
      mode: 'transition',
      groups: [],
      segments: [],
      vars: [],
      varName: PROGRESS_PROPERTY,
      elementStyle: '',
      nativeRule: '',
      elementRule:
        `[data-vm-motion="${hash}"][data-vm-motion] { ${baseDecls} }`,
      armedRule:
        `[data-vm-motion="${hash}"][data-vm-armed] { ${longhands} }`,
      activeRule: when
        ? still === null ? gated(when) : `@media ${TOUCHES} { ${gated(still)} }`
        : `[data-vm-motion="${hash}"][data-vm-on] { ${activeDecls}${inDelay} }`,
      noJsRule: when
        ? still === null ? '' : `@media ${HOVERS} { ${gated(when)} }`
        : `@media (scripting: none) { [data-vm-motion="${hash}"][data-vm-motion] { ${activeDecls} transition: none; } }`,
      /** A motion held at its start rests at its BASE, matched gate or `data-vm-on` or not: its rule outranks the
       *  active one (0-3-0 against 0-2-0). Measured 2026-12-14: a per-element mark with a second reduce rule for every
       *  transition cost about 2% of a 100-element server render; in the hash, only a held motion differs. */
      reducedRule: `@media (prefers-reduced-motion: reduce) { ${unforced(`[data-vm-motion="${hash}"][data-vm-motion]`)} { ${held ? baseDecls : when ? '' : activeDecls}${held || !when ? ' ' : ''}transition: none; } }`,
    };
  })();
  if (transitionEmission) return transitionEmission;

  const transformMembers = parsed.animations.filter((a) => a.property.category === 'transform');
  /** Read only when a split asks (see `canFlip`): the common, aligned element never pays its scans. */
  let flippable: boolean | undefined;

  /**
   * MISALIGNED STOPS UNDER ONE NON-LINEAR EASE split per TARGET property (8d). This shape used
   * to fall back to the JS easing solver; the solver is gone, and the split is byte-honest
   * where the solver was approximate: each property becomes its own animation with its own
   * aligned stops and the same ease — `ease` applies per segment, and no property's segments
   * gained a stop, so the curve is exactly what the author wrote.
   *
   * A transform's members split further, per independent LONGHAND (`translate`, `rotate`,
   * `scale`), wherever the flip below can hold them — `translate-y` on three stops beside
   * `scale` on two is two animations, each exact (owner-ruled 2026-12-12; the flip was engaged
   * only for ease splits until then, to keep the common case's `transform` string and hashes,
   * and this shape refused outright, so no existing hash moves).
   *
   * What still misaligns after that — two members of ONE longhand (`translate-x` beside
   * `translate-y`, which `translate` carries as one value), two `filter` functions, or any
   * transform the flip cannot hold (skew, perspective, two rotations, `scale` beside
   * `scale-x`/`scale-y`) — has no CSS spelling under that ease. It runs LINEAR, where union
   * resampling is exact, and names the dropped curve (`motion-ease-misaligned`, at `ease` or at
   * the property's own `<key>.ease`): moving without the curve beats not moving, and omni does
   * the same with the same code.
   */
  const alignedIn = (members: readonly ElementMotion[]): boolean => {
    const union = new Set(members.flatMap((m) => m.keyframes.map((f) => f.position)));
    return members.every((m) => m.keyframes.length === union.size);
  };
  /** Born only when a place drops its curve, so the common element allocates nothing here. */
  let misaligned: string[] | undefined;
  for (let i = groups.length - 1; i >= 0; i--) {
    const group = groups[i]!;
    if (group.ease === 'linear' || group.members.length < 2 || alignedIn(group.members)) continue;
    const buckets = new Map<string, ElementMotion[]>();
    for (const member of group.members) {
      if (member.property.category === 'transform') flippable ??= canFlip(transformMembers, transformPrefix);
      const target = member.property.category === 'transform'
        ? (flippable ? longhandOf(member) : 'transform')
        : member.property.category === 'filter' ? 'filter'
        : member.property.cssProperty!;
      const bucket = buckets.get(target);
      if (bucket) bucket.push(member);
      else buckets.set(target, [member]);
    }
    const subs: Grouped[] = [];
    const where: string[] = [];
    for (const members of buckets.values()) {
      if (members.length > 1 && !alignedIn(members)) {
        /** Each member with its OWN ease names it; the element's `ease` is named once, however
         *  many places drop it (omni's rule, so both engines list the same places). */
        for (const m of members) {
          const at = m.ease !== undefined ? `${m.property.key}.ease` : 'ease';
          if (at !== 'ease' || (!misaligned?.includes('ease') && !where.includes('ease'))) where.push(at);
        }
        subs.push({ ease: 'linear', varName: group.varName, members });
      } else subs.push({ ease: group.ease, varName: group.varName, members });
    }
    /** Walking groups from the end, so each group's places go IN FRONT: author order overall. */
    if (where.length) (misaligned ??= []).unshift(...where);
    groups.splice(i, 1, ...subs);
  }

  /**
   * THE INDEPENDENT-TRANSFORM FLIP — the escape hatch that makes per-property ease on transforms
   * real. When transform-category members land in more than one group, the single `transform`
   * property cannot carry them; `translate` / `rotate` / `scale` can, because they are three CSS
   * properties applied in a FIXED order (translate → rotate → scale) that the schema's composition
   * order already matches — the flip is value-preserving by construction, verified by the parity
   * suite. Engaged ONLY when a split demands it (an ease split, or the misaligned split above), so
   * the common case keeps its `transform` string, its hashes and its instruments.
   *
   * One difference from the `transform` string, named because an author can see it: an element's
   * OWN static `transform` (from the page's CSS) is REPLACED by an animated `transform`, but
   * composes AFTER animated `translate` / `rotate` / `scale` — so on the flip path the page's
   * transform still applies on top.
   *
   * "Where possible" (the spec's words) is checked, not assumed: `skew-*` has no independent
   * property; `rotate` holds ONE axis; `scale` beside `scale-x`/`scale-y` would need a per-stop
   * product, which linear interpolation between stops would then get wrong mid-interval. Each of
   * those answers null — `canFlip` below. Two groups claiming one longhand collide, as two
   * entries writing one property always do, and answer null too.
   */
  const flip = groups.filter((g) => g.members.some((a) => a.property.category === 'transform')).length > 1;
  if (flip) {
    flippable ??= canFlip(transformMembers, transformPrefix);
    if (!flippable) return null;
    const longhandOwner = new Map<string, Grouped>();
    for (const group of groups) {
      for (const animation of group.members) {
        if (animation.property.category !== 'transform') continue;
        const seen = longhandOwner.get(longhandOf(animation));
        if (seen !== undefined && seen !== group) return null;
        longhandOwner.set(longhandOf(animation), group);
      }
    }
  }

  /**
   * One composer for one group's base and every width segment: hand it each property's EFFECTIVE
   * keyframes and it returns the body — stops re-unioned per group per segment, because a band may
   * add or remove stops and no other union is this one. Null when the group's non-linear ease
   * meets misaligned stops: a segment easing reshapes each interval, so splitting one would change
   * what the author wrote — aligned stops only, PER GROUP, which is exactly what lets a misaligned
   * pair graduate by each carrying its own ease.
   */
  /**
   * Geometry normalization (8d): a length position becomes its timeline fraction against the
   * measured scroll window, clamped into the keyframe range — a stop past the timeline's end is
   * unreachable, and clamping to 100 with its authored value is what the old curve's clamped
   * evaluation painted there anyway. Sorted after, because normalization can reorder mixed
   * authored units.
   */
  const percentized = (frames: readonly RawKeyframe[]): readonly RawKeyframe[] => {
    if (!geometry || !frames.some((f) => f.positionUnit !== '%')) return frames;
    return frames
      .map((f) => f.positionUnit === '%' ? f : {
        ...f,
        position: Math.min(100, Math.max(0,
          normalizePosition(f, geometry.scrollWindow, geometry.win, geometry.root) * 100)),
        positionUnit: '%' as const,
      })
      .slice()
      .sort((a, b) => a.position - b.position);
  };

  const composeGroupBody = (
    group: Grouped,
    framesOf: (a: ElementMotion) => readonly RawKeyframe[]
  ): string | null => {
    const raw = framesOf;
    /**
     * A member with NO keyframes at this width RESTS — the same fill runtime's `mergeForWidth`
     * performs, mirrored here because a BAND-ONLY property (`opacity: '[wide]: …'`, nothing at
     * base) hands the base build an empty list, and the sampler crashed on it
     * (`undefined.position` — found live on the demo page, silent in production). Two resting
     * stops, the property's initial: the band's own segments carry the real frames.
     */
    const resting = (a: ElementMotion): readonly RawKeyframe[] => [
      { value: a.property.initial, unit: a.unit, position: 0, positionUnit: '%' },
      { value: a.property.initial, unit: a.unit, position: 100, positionUnit: '%' },
    ];
    /**
     * **A missing `0%`/`100%` frame is NOT synthesized here — CSS constructs it from the element's
     * own computed value, and that is the documented rule.** `opacity: '0.2'` is one frame at 100%
     * and animates TO 0.2 from wherever the element already is; that shorthand IS the lone-value
     * API, and it exists only because the platform fills the missing end.
     *
     * This padded both ends for a while, so that a list starting past 0% would HOLD its first value
     * rather than interpolate from the element's. It reads like a fix and is not: a lone value is
     * itself a list that does not reach 0%, so the padding turned `'0.2'` into `0% 0.2, 100% 0.2`
     * — a constant, with no animation at all. Reverted 2026-09-14. An author who wants the hold
     * writes it: `'0% 0, 50% 0, 80% 1'`.
     */
    const framesOfN = (a: ElementMotion): readonly RawKeyframe[] => {
      const list = percentized(raw(a));
      return list.length ? list : resting(a);
    };
    framesOf = framesOfN;
    const stops = [...new Set(group.members.flatMap((a) => framesOf(a).map((f) => f.position)))]
      .sort((x, y) => x - y);
    if (group.ease !== 'linear') {
      for (const member of group.members) {
        if (framesOf(member).length !== stops.length) return null;
      }
    }
    const at = (a: ElementMotion, stop: number): number => valueAtFrames(framesOf(a), stop);
    const transform = sortForApply(group.members.filter((a) => a.property.category === 'transform'));
    const filter = sortForApply(group.members.filter((a) => a.property.category === 'filter'));
    const plain = group.members.filter((a) => a.property.cssProperty);
    return stops.map((stop) => {
      const declarations: string[] = [];
      if (transform.length && !flip) {
        declarations.push(`transform: ${transformPrefix}${composeTransform(
          { animations: transform, values: transform.map((a) => at(a, stop)) })}`);
      } else if (transform.length) {
        const by = new Map(transform.map((a) => [a.property.key, a]));
        const part = (a: ElementMotion | undefined, stopAt: number, fallback: string): string =>
          a ? `${format(at(a, stopAt))}${a.unit}` : fallback;
        const tz = by.get('translate-z');
        if (by.has('translate-x') || by.has('translate-y') || tz) {
          declarations.push(`translate: ${part(by.get('translate-x'), stop, '0')} ${
            part(by.get('translate-y'), stop, '0')}${tz ? ` ${part(tz, stop, '0')}` : ''}`);
        }
        const rotate = transform.find((a) => a.property.cssFunction!.startsWith('rotate'));
        if (rotate) {
          const axis = rotate.property.key === 'rotate-x' ? 'x '
            : rotate.property.key === 'rotate-y' ? 'y ' : '';
          declarations.push(`rotate: ${axis}${format(at(rotate, stop))}${rotate.unit}`);
        }
        if (by.has('scale')) declarations.push(`scale: ${format(at(by.get('scale')!, stop))}`);
        else if (by.has('scale-x') || by.has('scale-y')) {
          declarations.push(`scale: ${part(by.get('scale-x'), stop, '1')} ${
            part(by.get('scale-y'), stop, '1')}`);
        }
      }
      if (filter.length) {
        declarations.push(`filter: ${composeFilter(
          { animations: filter, values: filter.map((a) => at(a, stop)) })}`);
      }
      for (const animation of plain) {
        if (animation.property.parseText) {
          /**
           * TEXT values declare at their AUTHORED stops only — a keyframe that omits a property
           * interpolates across the gap natively, so union-resampling (a numbers-only need)
           * never has to invent a string it cannot compute. The browser blends in its own
           * color-space rules.
           */
          const frame = framesOf(animation).find((f) => f.position === stop);
          if (frame?.text !== undefined) {
            declarations.push(`${animation.property.cssProperty}: ${frame.text}`);
          }
          continue;
        }
        declarations.push(
          `${animation.property.cssProperty}: ${format(at(animation, stop))}${animation.unit}`);
      }
      return `${format(stop)}% { ${declarations.join('; ')} }`;
    }).join(' ');
  };

  /**
   * Base bodies. The name hashes the BODY, not the finished rule — the name contains the hash, so
   * hashing text that contains the name would chase its own tail. Determinism note for SSR:
   * `format` is shared with the runtime and pure, so the server derives the same text and
   * therefore the same names. Two groups differing only in ease share one body, one hash, ONE
   * rule — the timing function lives on the element's list entry, not in the keyframes.
   */
  const generatedGroups: GeneratedGroup[] = [];
  for (const group of groups) {
    const body = composeGroupBody(group, (a) => a.keyframes);
    if (body === null) return null;
    const groupHash = contentHash(body);
    generatedGroups.push({ hash: groupHash, name: `vm-${groupHash}`,
      rule: `@keyframes vm-${groupHash} { ${body} }`, ease: group.ease, varName: group.varName });
  }

  /**
   * Width segments: every band edge cuts the axis; each interval composes every group with
   * `mergeBandsForWidth` at a representative width — the SAME function the resize path runs, so
   * the @media output and the old path agree by construction. Intervals no band covers are the
   * base and emit nothing. A group a band never touches re-hashes to its base body, so its rule
   * dedupes in the registry and the switch simply names it again.
   */
  const allBands = parsed.animations.flatMap((a) => a.bands);
  const segments: { min: number; max: number;
    rules: { hash: string; rule: string }[]; media: string }[] = [];
  const segmentNames: string[][] = [];
  /** A segment's own timing functions, only where one of its groups runs linear there: null for every other. */
  const segmentEases: (string[] | null)[] = [];
  if (allBands.length) {
    const edges = [...new Set([0, ...allBands.flatMap((b) =>
      [b.min, ...(Number.isFinite(b.max) ? [b.max + 1] : [])])])].sort((x, y) => x - y);
    for (let i = 0; i < edges.length; i++) {
      const min = edges[i]!;
      const max = i + 1 < edges.length ? edges[i + 1]! - 1 : Infinity;
      if (!allBands.some((b) => min >= b.min && min <= b.max)) continue;
      const rules: { hash: string; rule: string }[] = [];
      const names: string[] = [];
      let eases: string[] | null = null;
      for (const group of groups) {
        const framesHere = (a: ElementMotion): readonly RawKeyframe[] => mergeBandsForWidth(a.keyframes, a.bands, min);
        let segBody = composeGroupBody(group, framesHere);
        /**
         * Stops that misalign at this width alone: the longhand split above reads the base stops, so the group is one entry
         * here. It runs linear at this width, where the union of the stops is exact, and its curve is named as dropped, as
         * at the base; every other width keeps the curve.
         */
        if (segBody === null) {
          segBody = composeGroupBody({ ...group, ease: 'linear' }, framesHere)!;
          (eases ??= groups.map((g) => g.ease))[groups.indexOf(group)] = 'linear';
          for (const m of group.members) {
            const at = m.ease !== undefined ? `${m.property.key}.ease` : 'ease';
            if (!misaligned?.includes(at)) (misaligned ??= []).push(at);
          }
        }
        const segHash = contentHash(segBody);
        names.push(`vm-${segHash}`);
        if (!rules.some((r) => r.hash === segHash)) {
          rules.push({ hash: segHash, rule: `@keyframes vm-${segHash} { ${segBody} }` });
        }
      }
      segments.push({ min, max, rules, media: '' });
      segmentNames.push(names);
      segmentEases.push(eases);
    }
  }

  /** The marker is NOT derived here — it is the hash of the rules themselves, so it cannot be
   *  computed until they exist. See `rulesFor` at the end of this function. */

  /**
   * Seeked, never played: 1s is the seek SPACE (progress 0-1 maps to 0-1s), `paused` pins it, and
   * `both` paints the ends outside 0-1. Timing functions are the authored strings, verbatim — the
   * per-segment model on both sides. The timeline source is this one substitutable block, per the
   * spec's ceding constraint: swap the delay-seek for `animation-timeline: view()` and nothing
   * else here changes.
   */
  const anySpring = generatedGroups.some((g) => springToLinear(g.ease));
  const animationList = generatedGroups.map((g) =>
    `${g.name} 1s ${springToLinear(g.ease)?.fallback ?? g.ease} both paused`).join(', ');
  /** The spring pair for the seek path — appended AFTER the shorthand so the longhands win,
   *  fallback line first so an engine without linear() keeps a curve. */
  const springTiming = anySpring
    ? ` animation-timing-function: ${generatedGroups.map((g) => springToLinear(g.ease)?.fallback ?? g.ease).join(', ')};` +
      ` animation-timing-function: ${generatedGroups.map((g) => springToLinear(g.ease)?.resolved ?? g.ease).join(', ')};`
    : '';
  /**
   * STAGGER rides the seek as a subtraction (stage 8a): the old path shifted every keyframe
   * position by the sibling offset; `base(t - offset)` is the same animation, and the offset is
   * a per-element CONSTANT var — so two hundred staggered siblings share every rule, and a
   * non-staggered element pays one `var()` fallback. Written by the runtime at measure time
   * (geometry staggers re-write on resize); `both` fill clamps outside 0-1 exactly as the old
   * clamped curve ends did.
   */
  const delayList = generatedGroups.map((g) =>
    `calc((var(${g.varName}, 0) - var(${STAGGER_PROPERTY}, 0)) * -1s)`).join(', ');
  /**
   * TIER C, unconditional: the base variable's DEFAULT is derived in the cascade from the
   * scroller's one written number and two per-element constants — clamped, because painting
   * clamps at the fill edges anyway. Elements the cascade cannot drive (inertia's chase, ticks,
   * plays, gates, a renamed progress whose consumers expect the unclamped number) write the
   * variable INLINE, which beats this rule by cascade origin — the tiers LAYER instead of
   * dispatching emission shapes, and every fallback keeps SSR's frame 0 at rest.
   */
  const cascade = `${varName}: clamp(0, calc((var(${SCROLL_PROPERTY}, 0) - ` +
    `var(${RANGE_START_PROPERTY}, 0)) / var(${RANGE_SIZE_PROPERTY}, 1)), 1); `;
  /**
   * `will-change` is AUTHOR OPT-IN only, emitted per hash (the vocabulary key existed and
   * routed nowhere — the accepted-and-inert find). Deliberately never a default: a page-wide
   * layer promotion held for page lifetime is the compositor-explosion the spec warns about,
   * and "a running animation promotes anyway" is only half-true on the seek path (a PAUSED
   * animation's promotion differs per engine — a measured follow-up may flip this one line).
   */
  const hints = parsed.settings['will-change'] === true
    ? `will-change: ${[...new Set(parsed.animations.map((a) =>
      a.property.category === 'transform' ? 'transform'
      : a.property.category === 'filter' ? 'filter'
      : a.property.cssProperty!))].join(', ')}; `
    : '';
  const declarations = `${cascade}${hints}animation: ${animationList}; animation-delay: ${delayList};${springTiming}`;
  /**
   * **The reduced-motion rest every geometry agrees on** (`rest.ts`), declared in the element's own rule when it is not
   * the tail's fallback 1: a reduced first paint and a page with no scripting rest there, and the client's measured
   * rest (inline, while resting) overrides it. In the rule, so it joins the name, and no element is written one by
   * one: an inline write per element cost 13% of the server's 100-scrub steady render (jsdom, 2026-12-14).
   */
  const rest = staticRest(parsed.settings);
  const restDeclaration = rest === 1 ? '' : ` ${REST_PROPERTY}: ${Math.round(rest * 1e4) / 1e4};`;

  /**
   * The BASE variable is in the list unconditionally, not derived from the groups: a tick-only
   * element has no groups at all, and an element whose every category carries its own inertia
   * override has no GROUP seeking the base — but the base number is still the author-visible one
   * (the `progress` rename reads it, the tick rides it), so its driver slice must exist.
   */
  const vars = [...new Set([varName, ...generatedGroups.map((g) => g.varName)])].map((name) => ({
    name,
    inertiaKey: (name === `${PROGRESS_PROPERTY}-transform` && wantsTransformVar ? 'transform-inertia'
      : name === `${PROGRESS_PROPERTY}-filter` && wantsFilterVar ? 'filter-inertia'
      : 'inertia') as 'inertia' | 'transform-inertia' | 'filter-inertia',
  }));


/**
 * TIER N FOR CUSTOM RANGES — the static mapping from `scroll`'s parsed alignments to CSS
 * `animation-range`, or null where none exists (the element keeps tier C, which is always
 * correct). Two families map, both against the DEFAULT document scroller:
 *
 * - TRANSIT pairs (`edge == 1 - viewport`, the family every plain `scroll: '100%, 0%'`-style
 *   spelling normalizes into): position t along the transit is geometry-free, so
 *   `cover ${'${'}t*100}%`.
 * - VIEWPORT-LINE halves (`0 b` — the one-token form: "leading edge at viewport fraction b"):
 *   the distance from transit start is `(1-b)` viewports exactly, so `cover ${'${'}(1-b)*100}vh`
 *   — static in vh, valid only where the scrollport IS the viewport (regions keep tier C).
 *
 * Mixed families cannot be ORDERED statically (percent vs vh), so they answer null rather than
 * risk a reversed range CSS cannot play; reversed same-family ranges answer null for the same
 * reason. `anchor` measures a DIFFERENT element — view() cannot — so it always answers null.
 *
 * **The same-family reversed branch is unreachable from the grammar today, and stays anyway.**
 * `parseScrollRange` refuses every range that runs backwards at all geometries, and both families
 * fall inside that set — pct has `e = 1 − p`, so an earlier second edge forces a later second
 * place; vh is edge `0` on both halves. So the same-family ordering test cannot currently fail for
 * a pair that reached here. It costs nothing (one arm of an expression already evaluated) and it
 * guards a `settings` object that did not come through the grammar. The reachable null is the
 * MIXED arm —
 * `tests/motion-native-range.test.mjs` pins that shape deliberately.
 */
const nativeRangeFor = (parsed: ParsedElement): string | null => {
  if (parsed.settings['anchor'] !== undefined) return null;
  const raw = parsed.settings['scroll'];
  if (raw === undefined) return 'cover 0% cover 100%';
  if (typeof raw !== 'string') return null;
  const halves = raw.split(',');
  if (halves.length > 2) return null;
  const point = (half: string | undefined, fallback: readonly [number, number]):
    { kind: 'pct' | 'vh'; at: number } | null => {
    if (half === undefined || half === '') return { kind: 'pct', at: fallback[0] };
    const parts = half.trim().split(' ');
    if (parts.length !== 2) return null;
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    if (Math.abs(a - (1 - b)) < 1e-9) return { kind: 'pct', at: a };
    if (a === 0) return { kind: 'vh', at: 1 - b };
    return null;
  };
  const from = point(halves[0], [0, 1]);
  const to = point(halves[1], [1, 0]);
  if (!from || !to) return null;
  /**
   * ORDERING across families: same family compares directly; across them only the absolute
   * endpoints order — `cover 0%` precedes any positive vh point, and any vh point ≤ 1 viewport
   * precedes `cover 100%` (one viewport never exceeds the transit). The canonical spellings
   * live exactly there: `'100%, 0%'` is pct-0 → vh-1, `'70%'` is vh-0.3 → pct-1.
   */
  const ordered = from.kind === to.kind
    ? to.at > from.at
    : (from.kind === 'pct' && from.at === 0 && to.at > 0) ||
      (to.kind === 'pct' && to.at === 1 && from.at <= 1);
  if (!ordered) return null;
  const spell = (p: { kind: 'pct' | 'vh'; at: number }): string =>
    p.kind === 'pct' ? `cover ${format(p.at * 100)}%` : `cover ${format(p.at * 100)}vh`;
  return `${spell(from)} ${spell(to)}`;
};

  const per = (value: string): string => generatedGroups.map(() => value).join(', ');
  /**
   * Hoisted ABOVE the naming because it is an INPUT to it. This is the line the old curated hash
   * could not see: the range reads `scroll`, `scroll` was not on the list, so two elements
   * differing only in scroll range derived ONE name and the second's rule was discarded — leaving
   * it wearing the first's range, silently, wherever native scroll timelines exist.
   */
  const nativeRange = generatedGroups.length ? nativeRangeFor(parsed) : null;

  /**
   * **Every rule this marker names, as a function of the marker — which is what lets the marker be
   * a function of the rules.**
   *
   * The name is `contentHash(rulesFor(''))`: the exact CSS about to be emitted, with the name
   * itself held out. Holding it out is free and necessary — free because the marker appears in
   * SELECTOR position only and never in a body, necessary because a name cannot be an input to its
   * own derivation. Emission is then the same expression evaluated at the real mark, so the text
   * that was hashed and the text that ships cannot drift apart.
   *
   * This replaced a hand-curated summary of the parse — group hashes, eases, var names, the segment
   * map — and that shape IS the bug it fixes: a curated list has to be re-audited every time a
   * setting starts reaching CSS, and `scroll` is the one that was missed. There is no list here to
   * fall behind. It is also what the TRANSITION path above already does (it hashes its declaration
   * text), so the two naming sites are one idea now instead of two shapes.
   *
   * **ORDER AND SEPARATOR ARE SPEC, not detail** — the PHP twin must join these identically to
   * derive identical names, and so must SSR. Positions are fixed (element, native, then one per
   * segment in order) and an absent rule keeps its empty slot rather than being filtered out, so a
   * missing rule can never shift another rule's contribution to the hash.
   */
  const rulesFor = (mark: string): readonly string[] => {
    const on = `[data-vm-motion="${mark}"]`;
    return [
      generatedGroups.length ? `${on}[data-vm-motion] { ${declarations}${restDeclaration} }` : '',
      nativeRange !== null
        ? `@supports (animation-timeline: view()) { ${on}[data-vm-native] { ` +
          `animation-delay: ${per('0s')}; animation-duration: ${per('auto')}; ` +
          `animation-play-state: ${per('running')}; ` +
          `animation-timeline: ${per('view(block)')}; ` +
          `animation-range: ${per(nativeRange)}; } }`
        : '',
      /** One rule per insertRule call — each media switch is its OWN rule and its own registry key.
       *  It switches the WHOLE name list: every entry's timing function and delay stay positional,
       *  so the list length never changes. */
      ...segments.map((segment, i) => {
        /**
         * Range syntax, half-open `[min, max + 1)`: the next segment begins at `max + 1`, so a fractional width between
         * them belongs to this one. `(max-width: 767px)` beside `(min-width: 768px)` matched NEITHER at 767.5, and no band
         * applied (omni's §29, 2026-12-13). A segment covering every width (a `[0+]` band) is `all`: an empty query wrote
         * `@media  { … }`, invalid, so the band never applied. Range syntax predates `linear()`, which this file emits.
         */
        const query = [segment.min > 0 ? `(width >= ${segment.min}px)` : '',
          Number.isFinite(segment.max) ? `(width < ${segment.max + 1}px)` : ''].filter(Boolean).join(' and ') || 'all';
        const eases = segmentEases[i];
        /** The spring's pair again, as in the element's rule: the fallback, then its curve. */
        const timing = eases
          ? ` animation-timing-function: ${eases.map((e) => springToLinear(e)?.fallback ?? e).join(', ')};` +
            (anySpring ? ` animation-timing-function: ${eases.map((e) => springToLinear(e)?.resolved ?? e).join(', ')};` : '')
          : '';
        return `@media ${query} { ${on}[data-vm-motion] { animation-name: ${segmentNames[i]!.join(', ')};${timing} } }`;
      }),
    ];
  };

  const hash = contentHash(rulesFor('').join('\n'));
  const [elementRule = '', nativeRule = '', ...segmentMedia] = rulesFor(hash);
  for (const [i] of segments.entries()) segments[i]!.media = segmentMedia[i]!;

  const generated: Writable<Generated> = {
    hash,
    mode: 'seek',
    activeRule: '',
    armedRule: '',
    noJsRule: '',
    reducedRule: '',
    nativeRule,
    groups: generatedGroups,
    segments,
    vars,
    varName,
    /** Empty for a tick-only element — no animation list means no declarations to carry, and the
     *  runtime skips delivery entirely on zero groups. */
    elementStyle: generatedGroups.length ? declarations : '',
    elementRule,
  };
  /** Set after the literal, not spread into it: a spread builds every element's object on the
   *  generic copy path (+1.3% on the server's steady renderMotion), for a field only a dropped
   *  curve carries. */
  if (misaligned) generated.misaligned = misaligned;
  return generated;
};

/**
 * The parity suite's door: the real parser, then generation — so tests exercise the exact pipeline
 * an activating element will, rather than hand-built fixtures that drift from what parse produces.
 */
export const fromAttribute = (node: Element, raw: string): Generated | null => {
  const parsed = parseMotion(node, raw, {});
  return parsed ? generateSimple(parsed) : null;
};

/**
 * The INLINE assembly — every rule the shared-sheet path would acquire, as one stylesheet text,
 * in the same order (order is load-bearing twice: transition's base-then-active tie-break, and
 * the media switches after the element rule). The page-wide neutralizer tails ride along scoped
 * to this hash, because an inline block cannot rely on a shared sheet existing.
 *
 * This is the cache-escape hatch's engine: `motionHost({ inline: true })` and
 * `renderMotion(doc, { inline: true })` deliver THIS as a `<style data-vm-sheet="inline">` child
 * of the animated element, so a cached fragment carries its own CSS. The costs are documented at
 * the option: duplicate rules across same-hash elements (the shared registry's dedup is the
 * thing being traded away), a `:first-child`/`:nth-child` shift inside the element (the style IS
 * a child), and no `@property` can ride along (registration is document-global in every engine —
 * measured; the client registers via `CSS.registerProperty` at wire, and a no-JS page's seek
 * works untyped because `calc(var(--vm-p, 0) * -1s)` needs no registration).
 */
export const inlineCssFor = (generated: Generated): string => {
  if (generated.mode === 'transition') {
    return [generated.elementRule, generated.armedRule, generated.activeRule,
      generated.noJsRule, generated.reducedRule].filter(Boolean).join('\n');
  }
  const tail = `${unforced(`[data-vm-motion="${generated.hash}"][data-vm-motion]`)} { ${SEEK_REST} }`;
  /** The `scripting: none` twin takes NO exclusion: with no scripting the marker cannot exist, so
   *  excluding it would cost bytes to describe an impossible state. */
  const noJsTail = `[data-vm-motion="${generated.hash}"][data-vm-motion] { animation: none; }`;
  return [
    ...generated.groups.map((group) => group.rule),
    ...generated.segments.flatMap((segment) => segment.rules.map((rule) => rule.rule)),
    generated.elementRule,
    ...generated.segments.map((segment) => segment.media),
    ...(generated.nativeRule ? [generated.nativeRule] : []),
    `@media (prefers-reduced-motion: reduce) { ${tail} }`,
    `@media (scripting: none) { ${noJsTail} }`,
  ].filter(Boolean).join('\n');
};
