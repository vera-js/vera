/**
 * A REGION is what a `createMotion` instance used to be, minus everything the
 * directives engine now owns. One region = one scroll context: the page by
 * default, or any container carrying `data-vd-motion-group` — its own axis,
 * its own scroller, its own defaults, its own frame loop and visibility
 * tracker. Elements join the nearest region above them and leave it on
 * teardown; the engine's churn activation replaced the scanning, signature
 * and MutationObserver machinery wholesale, and the two-instances CLAIMED
 * guard died with it — regions partition, they cannot overlap on an element.
 *
 * What survives is the animation lifecycle, ported with its measured lore:
 * the read-then-write batching (adopt synchronously, paint on a microtask —
 * 400 `offsetParent` walks cost 0.2ms clean and 277ms with a write between
 * each), the deferred-transition dance and its cancelers, the visibility
 * tracker with margins derived from how far keyframes reach, the resize
 * triptych (window resize + document ResizeObserver + per-element boxes),
 * the balanced active/idle announcements, and the reduced-motion contract:
 * elements rest in their natural readable state, never half-applied.
 */
import { getWindowSize } from './dom.js';

import { scrollListener, resizeListener } from './eventListeners.js';
import { POINTER_QUERY, POINTER_REST, pointerSourceValue, resolvePointerSource, restElement } from './runtime.js';
import { arrival } from './drive.js';
import { createVisibilityTracker } from './visibility.js';

import { emit, EVENTS } from './events.js';

import { forgetSticky, forgetDirection } from './dom.js';

import { supports, prefersReducedMotion, prefersCoarsePointer, onReducedMotionChange, onCoarsePointerChange } from './supports.js';

import {
  beginRuntimeElement, finishRuntimeElements, abandonRuntimeElement, updateElement, resetElement, resetElements, clearElement,
  setElementStyles, readRootFontSize, writeScrollVar,
} from './runtime.js';
import { insert, pageProblem, vocabularyEpoch } from './schema.js';
import { setForcing, RANGE_START_PROPERTY, RANGE_SIZE_PROPERTY } from './registry.js';

import { forgetStagger } from './parse.js';
import type { DroppedElement, InsertMap, Range, Region, RegionParseContext, RuntimeElement, RuntimeSettings } from './types.js';
import type { GenerateMemo, PendingElement } from './runtime.js';

/** Whether `motion-module-threw` has been reported: once per page, in every build, through motion's reporter seam (a warning that ships to production keeps its memory at its site: the shared memory costs +80–145 B gz per bundle, measured 2026-11-12). */
let printedModuleThrew = false;


/**
 * One scroll context's configuration, **fully resolved**: the embedder validates and defaults
 * every field before it gets here (the directive does it in `regionOptions`, reporting each key
 * it had to fall back on), so the region applies no defaults of its own and a bad value never
 * reaches it silently.
 *
 * These are the values an element INHERITS, not the values it gets — `inertia`, `ease` and
 * `transformOrigin` are element settings too, and an element that writes its own wins. What has
 * no element-level spelling is what belongs to the container rather than to anything in it:
 * `axis` and `scrollElement`. Pass `window` as the scroller for the page region; `createRegion`
 * stores that as null, because geometry is only measured relative to a container when there is
 * one to be relative to.
 */
export type RegionOptions = {
  readonly axis: 'vertical' | 'horizontal';
  readonly scrollElement: Window | HTMLElement;
  readonly inertia: number;
  readonly inertiaEase: string;
  readonly ease: string;
  readonly translateZFix: boolean;
  readonly transformOrigin: string;
  readonly onProgress?: ((node: HTMLElement, progress: number) => void) | undefined;
  /** `true` = inline delivery (the cache-escape hatch); see RuntimeSettings.inline. */
  readonly inline?: boolean;
};


/**
 * Runs one insert point's chain, and keeps going if a link throws. Two
 * modules commonly register the same point — split and sequence both need a
 * `teardown` — and a throwing one used to stop every module wired after it.
 * Said once for the whole page, like the easing warning: a module that
 * throws in `release` throws once per element, and five hundred identical
 * lines is not five hundred times the information.
 */
export const runInserts = (point: keyof InsertMap, ...args: readonly unknown[]): void => {
  for (const fn of insert(point)) {
    try {
      (fn as (...rest: readonly unknown[]) => void)(...args);
    } catch (error) {
      /** One line, the module's error beside it, through motion's reporter seam (verify and ssr replace it). */
      if (!printedModuleThrew) {
        printedModuleThrew = true;
        pageProblem('motion-module-threw', [point], error);
      }
    }
  }
};

/**
 * How many regions are currently live, so the `forget` insert can fire on
 * the transition to zero — the one question a module holding page-level
 * state structurally cannot answer for itself.
 */
let liveRegions = 0;

/**
 * And how many ELEMENTS, page-wide: when the last one leaves, no curve can
 * hold a paint slot, so page-level module state is safe to drop. The old
 * semantics fired `forget` on the last instance's destroy(), which an
 * engine-driven page never calls — an editor emptying and refilling the
 * page recovers automatically now, which is strictly more often.
 */
let liveElements = 0;
const elementJoined = (): void => {
  liveElements++;
};
const elementLeft = (): void => {
  if (--liveElements === 0) runInserts('forget');
};

/** Whether an element's generated CSS reads the scroller var: tier C (the cascade declaration)
 *  and not native, whose `@supports (animation-timeline: view())` rule overrides it. */
const readsScroll = (element: RuntimeElement): boolean =>
  element.generated?.cascade === true && !element.node.hasAttribute('data-vm-native');

/**
 * The page's animation switch: explicit calls win over the watched
 * preferences, exactly as the instance API's enable()/disable() did. PAGE
 * level rather than per region, because prefers-reduced-motion is a fact
 * about the visitor, not about a scroll container.
 */
let wanted = true;
let reducedMotion = false;
let touchDisabled = false;
let following = true;
let watchTouch = false;
const liveRegionSet = new Set<Region>();
let preferencesWatched = false;

const animationOn = (): boolean => wanted && !(following && (reducedMotion || (watchTouch && touchDisabled)));
/**
 * **Resting, the third state** (the reduced-motion rest): the page follows a visitor who asked for less motion.
 * Elements stay activated (marked, their rules delivered) and NOTHING drives them; each rests at one point, which the
 * reduced tail paints from its inline `--vm-rest` (`rest.ts`). Precedence (Brian, 2026-12-14): an explicit
 * `disableMotion()` (`wanted` false) clears; then resting; then running. Touch-disable yields to reduced motion, so a
 * touch device whose visitor asked for less motion rests as a desktop does ("same as desktop"), rather than showing the
 * server's rest and then clearing to the author's styles. `enableMotion()` stops following, so it runs.
 */
const resting = (): boolean => wanted && following && reducedMotion;

const resolvePreferences = (): void => {
  const on = animationOn();
  for (const region of liveRegionSet) region._setEnabled(on);
};

const watchPreferences = (): void => {
  if (preferencesWatched || typeof window === 'undefined') return;
  preferencesWatched = true;
  /**
   * ALWAYS respected — the opt-out knob died in the audit: emission carries always-on reduced
   * blocks (the pre-JS/no-JS truth), so a JS-side opt-out was structurally half-broken, and an
   * ignore-accessibility-preferences option is not a knob this library wants to own. THE
   * LAYERING, stated once: emission neutralizes paint (works with JS off); THIS disable stops
   * the JS work — the drive loop, tick consumers a stylesheet cannot reach, the scroll writes.
   */
  reducedMotion = prefersReducedMotion();
  touchDisabled = watchTouch && prefersCoarsePointer();
  /** Live toggles on both macOS and Windows, so watched rather than sampled. */
  onReducedMotionChange((reduced) => {
    reducedMotion = reduced;
    resolvePreferences();
  });
  onCoarsePointerChange((coarse) => {
    touchDisabled = coarse;
    resolvePreferences();
  });
};

/** Page-level factory knobs the pack's connector sets before any region exists. */
export const configurePreferences = (touch: boolean): void => {
  watchTouch = touch;
};

/**
 * The authoring escape hatches. Explicit answers stop the preferences being
 * followed — an author previewing under their own reduced-motion setting
 * has to see what they are configuring for visitors; a page that never
 * calls this stays still for a visitor who asked for less motion.
 */
export const enableMotion = (): void => {
  wanted = true;
  following = false;
  /** The CSS half: without the marker the neutralizer still applies and the element JUMPS —
   *  `enableMotion()` would restore everything except the animation. See `registry.markRoot`. */
  setForcing(true);
  resolvePreferences();
};
export const disableMotion = (): void => {
  wanted = false;
  following = false;
  setForcing(false);
  resolvePreferences();
};


export const createRegion = (options: RegionOptions, breakpoints: ReadonlyMap<string, Range>): Region => {
  const runtimeSettings: RuntimeSettings = {
    scrollDirection: options.axis,
    scrollElement: options.scrollElement === window ? null : (options.scrollElement as HTMLElement),
    inertia: options.inertia,
    inertiaEase: options.inertiaEase,
    ease: options.ease,
    onProgress: options.onProgress,
    translateZFix: options.translateZFix,
    transformOrigin: options.transformOrigin,
    inline: options.inline,
  };
  const scroller: Window | HTMLElement = options.scrollElement;
  const dropped: DroppedElement[] = [];
  const parseContext: RegionParseContext = { breakpoints, dropped, inertia: options.inertia };

  let elements: RuntimeElement[] = [];
  const byNode = new Map<Element, RuntimeElement>();
  /**
   * How many live elements read the scroller var. Only a tier-C element that is not native reads
   * it: a native element's `@supports` rule replaces the delay the var would drive. An all-native
   * region writes nothing, because writing an inherited registered property on the root restyles
   * every element. Measured: that write was 81–96% of a scroll step's style cost on Chromium,
   * Firefox and WebKit (WebKit, 100 native elements: 4.0 → 0.78 ms per step).
   */
  let scrollReaders = 0;
  /**
   * The activations begun since the last flush: their reads are done, their writes wait. One engine callback adds
   * every element it found, and the flush (a microtask, queued before the first paint) finishes them together, so a
   * batch forces two layouts instead of one per element (see `finishRuntimeElements`). Anything that reads a record
   * flushes first; `pendingSet` names the records whose phased fields are not complete yet.
   */
  let batch: PendingElement[] = [];
  /** The batch's generated values by text (runtime.ts `GenerateMemo`): made at its first `add`, dropped at its flush, so
   *  nothing a page writes later is held past the batch it arrived in. */
  let memo: GenerateMemo | null = null;
  const pendingSet = new Set<RuntimeElement>();
  let flushQueued = false;
  let enabled = animationOn();
  /** Resting now (see `resting`), and whether the elements hold their marks: a region disabled at load keeps them (its
   *  elements were activated, never cleared), one disabled by a toggle does not, and `clear()` must not run twice. */
  let restingNow = !enabled && resting();
  let marked = true;
  let destroyed = false;
  const teardown: Array<() => void> = [];
  /** Elements a `vd:motion:active` was dispatched for and no idle since. */
  const announced = new Set<RuntimeElement>();

  type Tracker = ReturnType<typeof createVisibilityTracker>;
  let visible: Tracker | null = null;
  let boxes: ResizeObserver | undefined;

  /* ── deferred paints and transitions — read-then-write across engine churn ── */
  const unpainted = new Set<RuntimeElement>();
  let painting = false;

  /** An element refused at the flush (its rule collided) leaves the region as remove() would take it. */
  const dropRefused = (element: RuntimeElement): void => {
    byNode.delete(element.node);
    elements = elements.filter((e) => e !== element);
    boxes?.unobserve(element.node);
    unpainted.delete(element);
    elementLeft();
  };

  const flushBatch = (): void => {
    flushQueued = false;
    memo = null;
    if (!batch.length) return;
    const list = batch;
    batch = [];
    pendingSet.clear();
    finishRuntimeElements(list, runtimeSettings);
    let rebuild = false;
    for (const pending of list) {
      const element = pending.element;
      if (pending.refused) { dropRefused(element); continue; }
      if (readsScroll(element)) scrollReaders++;
      /** The tracker's rootMargin is fixed at construction: rebuilt only when an element reaches further. */
      if (!visible || !visible.covers(element)) rebuild = true;
      else visible.observe(element);
    }
    if (rebuild) retrack();
  };

  const queueFlush = (): void => {
    if (flushQueued) return;
    flushQueued = true;
    queueMicrotask(flushBatch);
  };

  const paintPending = (): void => {
    painting = false;
    flushBatch();
    if (!unpainted.size) return;
    if (!enabled) {
      /** Resting: each new element's rest, once its range is known (the flush resolved it). Disabled: left for enabling. */
      if (restingNow) {
        const win = getWindowSize(runtimeSettings.scrollDirection, scroller);
        for (const element of unpainted) restElement(element, win);
        unpainted.clear();
      }
      return;
    }
    const list = [...unpainted];
    unpainted.clear();
    /** The read first, then every write — the same order, one level up. */
    const win = getWindowSize(runtimeSettings.scrollDirection, scroller);
    /** The first paint may precede any scroll event, and a page can load mid-document — the
     *  scroller var must be true before cascade elements first resolve. A reader joining after
     *  skipped steps is counted before this paint runs, so its first frame reads the true value. */
    if (scrollReaders) writeScrollVar(runtimeSettings, win);
    for (const element of list) setElementStyles(element, runtimeSettings);
    for (const element of list) {
      if (!enabled) return;
      updateElement(element, win, runtimeSettings, true);
    }
  };

  const queuePaint = (): void => {
    if (painting) return;
    painting = true;
    queueMicrotask(paintPending);
  };

  /* ── the pointer driver (SPEC-POINTER §6) — one listener per region, rAF-coalesced ── */
  let pointerFrame: number | null = null;
  let pointerListening = false;
  const onPointerMove = (event: PointerEvent): void => {
    for (const element of elements) {
      if (!element.pointerChain || element.pointerActive === null || element.pointerActive === 'scroll') continue;
      element.pointerValue = pointerSourceValue(element, event.clientX, event.clientY);
    }
    if (pointerFrame !== null) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = null;
      update();
    });
  };
  /**
   * Resolution, and RE-dispatch on the capability query's change (a laptop gaining a mouse, a
   * convertible losing one): first-available-wins per element, the listener attached only while
   * someone needs it, and an element losing its source is written to REST on the way out — it
   * must never freeze mid-pose when a mouse unplugs.
   */
  const resolvePointer = (): void => {
    let wanted = false;
    for (const element of elements) {
      if (!element.pointerChain) continue;
      element.pointerActive = resolvePointerSource(element.pointerChain);
      if (element.pointerActive !== 'scroll') {
        element.pointerValue = POINTER_REST[element.pointerChain[0]!] ?? 1;
      }
      if (element.pointerActive !== null && element.pointerActive !== 'scroll') wanted = true;
    }
    if (wanted && !pointerListening) {
      pointerListening = true;
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    } else if (!wanted && pointerListening) {
      pointerListening = false;
      window.removeEventListener('pointermove', onPointerMove);
      if (pointerFrame !== null) {
        cancelAnimationFrame(pointerFrame);
        pointerFrame = null;
      }
    }
    update();
  };

  /* ── the frame loop ── */
  const update = (): void => {
    if (!enabled) return;
    /**
     * The pending batch is finished before the pass reads it, so no pass ever walks an unfinished record. A pass can
     * run inside an add's own task, before the batch's queued flush: adding an element with a pointer chain resolves
     * the chain and runs this pass (`resolvePointer`). Defensive: no visible failure was found without it (the cases
     * tried kept unfinished records out of reach), so this keeps the order by construction rather than fixing a seen
     * bug. Guarded at the call, so the pass carries a length check, not a call, when nothing is pending.
     */
    if (batch.length) flushBatch();
    const win = getWindowSize(runtimeSettings.scrollDirection, scroller);
    /** Tier C: ONE write per scroller per pass — every cascade-driven element derives its own
     *  progress from this in CSS, so the per-frame cost stops scaling with element count. None
     *  when no live element reads it (`scrollReaders`). */
    if (scrollReaders) writeScrollVar(runtimeSettings, win);
    const targets: Iterable<RuntimeElement> = visible ? visible.active : elements;
    for (const element of targets) updateElement(element, win, runtimeSettings);
  };

  /**
   * A gate opened or closed. `when` no longer replaces the scroll driver, so this re-runs the
   * ORDINARY update — the element resumes scrubbing where the page is, or rests at its start.
   * The window has to be measured here because a selector match is not a scroll event and the
   * frame loop's `win` is not in hand.
   */
  const updateState = (force = false): void => {
    if (!enabled) return;
    flushBatch();
    const win = getWindowSize(runtimeSettings.scrollDirection, scroller);
    for (const element of elements) {
      if (element.when) updateElement(element, win, runtimeSettings, force);
    }
  };

  /**
   * One element, on either edge of the visibility tracker. The update
   * happens regardless — arriving, so a programmatic jump does not leave it
   * stale; leaving, so it settles on its clamped value. The event is
   * dispatched after, so a listener sees the settled state.
   */
  const updateOne = (element: RuntimeElement, active: boolean): void => {
    if (!enabled) return;
    /**
     * A cached size of zero means it was measured while it had no box —
     * `display: none`, which is every accordion and tab panel before it
     * opens. Re-measured here, when the tracker first reports it, which is
     * before it can be seen.
     */
    if (active && element.size === 0) resetElement(element, runtimeSettings);
    updateElement(element, getWindowSize(runtimeSettings.scrollDirection, scroller), runtimeSettings);
    if (active) announced.add(element);
    else announced.delete(element);
    emit(element.node, active ? EVENTS.active : EVENTS.idle, element.timelinePosition);
  };

  const retrack = (): void => {
    visible?.disconnect();
    visible = createVisibilityTracker(
      elements,
      updateOne,
      runtimeSettings.scrollDirection === 'horizontal',
      scroller === window ? null : (scroller as Element),
      getWindowSize(runtimeSettings.scrollDirection, scroller).size
    );
    for (const element of elements) visible?.observe(element);
  };

  /**
   * **A page whose motion is off is left clean.** A reset re-measures, and a measure writes a tier-C element's range
   * constants inline (`writeRangeConstants`, keyed on the generated cascade it still carries). No rule reads them while
   * motion is off, so they go: after `clear()`'s reset, and after any re-measure while off (a resize still re-measures).
   * Both are cold paths (a toggle, a resize), so the write every re-measure takes stays untested. Enabling measures again
   * and writes them back.
   */
  const stripRanges = (): void => {
    for (const element of elements) {
      element.node.style.removeProperty(RANGE_START_PROPERTY);
      element.node.style.removeProperty(RANGE_SIZE_PROPERTY);
    }
  };

  /** Re-measure only: animated styles cleared, configuration left in place. */
  const measure = (): void => {
    flushBatch();
    const win = getWindowSize(runtimeSettings.scrollDirection, scroller);
    readRootFontSize();
    forgetSticky();
    forgetDirection();
    forgetStagger();
    resetElements(elements, runtimeSettings, win);
    if (!enabled) {
      stripRanges();
      /** The centered rest moves with the geometry (a resize, a late image), so it is written again. */
      if (restingNow) for (const element of elements) restElement(element, win);
    }
    retrack();
  };

  /* ── lifecycle wiring, created lazily on the first add ── */
  let started = false;
  const start = (): void => {
    if (started || destroyed) return;
    if (!supports()) {
      pageProblem('motion-unsupported');
      return;
    }
    started = true;
    liveRegions++;
    liveRegionSet.add(region);
    watchPreferences();
    enabled = animationOn();
    restingNow = !enabled && resting();

    readRootFontSize();
    forgetSticky();
    forgetDirection();

    const scroll = scrollListener(scroller, update);
    teardown.push(scroll.removeScrollListener);
    if (typeof matchMedia === 'function') {
      const capability = matchMedia(POINTER_QUERY);
      capability.addEventListener?.('change', resolvePointer);
      teardown.push(() => capability.removeEventListener?.('change', resolvePointer));
    }
    teardown.push(() => {
      if (pointerListening) {
        pointerListening = false;
        window.removeEventListener('pointermove', onPointerMove);
      }
      if (pointerFrame !== null) cancelAnimationFrame(pointerFrame);
    });
    teardown.push(() => visible?.disconnect());

    /**
     * A page whose images carry no width or height is still reflowing at
     * activation; `load` fires once every subresource has settled, so one
     * re-measure there catches the common case.
     */
    if (document.readyState !== 'complete') {
      const onLoad = () => { measure(); update(); };
      window.addEventListener('load', onLoad, { once: true });
      teardown.push(() => window.removeEventListener('load', onLoad));
    }

    /** Re-measure on anything that can move geometry, coalesced per frame. */
    let queued: number | null = null;
    const remeasure = () => {
      if (queued !== null) return;
      queued = requestAnimationFrame(() => {
        queued = null;
        measure();
        update();
        /** State-driven elements too, FORCED: the curve underneath moved. */
        updateState(true);
      });
    };
    teardown.push(() => {
      if (queued !== null) { cancelAnimationFrame(queued); queued = null; }
    });

    /**
     * Two sources, because neither sees everything — plus the scroller and
     * every element's own box; see the runtime port's lore for each measured
     * gap.
     */
    if (typeof ResizeObserver === 'function') {
      const sizeObserver = new ResizeObserver(remeasure);
      sizeObserver.observe(document.documentElement);
      if (scroller !== window) sizeObserver.observe(scroller as Element);
      boxes = sizeObserver;
      for (const element of elements) sizeObserver.observe(element.node);
      teardown.push(() => { boxes = undefined; sizeObserver.disconnect(); });
    }
    const resize = resizeListener(remeasure);
    teardown.push(resize.removeResizeListener);
  };

  const clear = (): void => {
    flushBatch();
    marked = false;

    unpainted.clear();
    for (const element of elements) {
      runInserts('release', element.node);
      clearElement(element, runtimeSettings);
    }
    if (elements.length) {
      try {
        const win = getWindowSize(runtimeSettings.scrollDirection, scroller);
        resetElements(elements, runtimeSettings, win);
      } catch {
        /* geometry unreadable; the teardown above already stands */
      }
      stripRanges();
    }
    /** Balanced by construction: exactly what was told active is told idle. */
    for (const element of announced) emit(element.node, EVENTS.idle, element.timelinePosition);
    announced.clear();
  };

  const region: Region = {
    parseContext,
    settings: runtimeSettings,

    add(parsed, rejectFor, text) {
      if (destroyed) return null;
      start();
      const already = byNode.get(parsed.node);
      if (already) return already;
      /** Its reads now; its writes, cession and tracking at the batch's flush (queued before the paint). */
      memo ??= { _epoch: vocabularyEpoch(), _byText: new Map() };
      const pending = beginRuntimeElement(parsed, runtimeSettings, rejectFor, memo, text);
      /** An inexpressible value refused in construction; its rejection is already recorded. */
      if (!pending) return null;
      const element = pending.element;
      elements.push(element);
      byNode.set(parsed.node, element);
      batch.push(pending);
      pendingSet.add(element);
      queueFlush();
      if (element.pointerChain) resolvePointer();
      elementJoined();
      boxes?.observe(element.node);
      unpainted.add(element);
      queuePaint();
      return element;
    },

    remove(node) {
      const element = byNode.get(node);
      if (!element) return;
      byNode.delete(node);
      elements = elements.filter((e) => e !== element);
      /** Begun but not finished: nothing was written, so only the begin's own holds are released. */
      if (pendingSet.delete(element)) {
        batch = batch.filter((pending) => pending.element !== element);
        elementLeft();
        boxes?.unobserve(node);
        unpainted.delete(element);
        runInserts('release', node);
        /*@__NOINLINE__*/ abandonRuntimeElement(element);
        return;
      }
      /** Read before clearElement below strips the native mark the predicate reads. While disabled the count is not
       *  maintained: clear() already stripped that mark, so a native element leaving reads as a reader and the count
       *  can go negative. Nothing reads it then (every pass returns on `!enabled`), and enabling recounts. */
      if (readsScroll(element)) scrollReaders--;
      elementLeft();
      visible?.unobserve(element);
      boxes?.unobserve(node);
      announced.delete(element);
      unpainted.delete(element);
      runInserts('release', node);
      clearElement(element, runtimeSettings);
      for (let i = dropped.length - 1; i >= 0; i--) {
        if (dropped[i]!.node === node) dropped.splice(i, 1);
      }
    },

    refresh() {
      if (!started) return;
      measure();
      update();
      updateState(true);
    },

    updateWhen(node) {
      if (!enabled) return;
      flushBatch();
      const element = byNode.get(node);
      if (!element?.when) return;
      updateElement(element, getWindowSize(runtimeSettings.scrollDirection, scroller), runtimeSettings, false);
    },

    /**
     * A stagger group's offsets are index × step in document order, so a
     * member joining or leaving moves every member after it. Indices are
     * read live at curve-refresh time (the fold-in's redesign — parse-time
     * indices are what forced whole-group re-parses), so churn costs one
     * curve refill per member, not a re-parse.
     */
    refreshGroup(host) {
      forgetStagger();
      const win = getWindowSize(runtimeSettings.scrollDirection, scroller);
      /** A member still in the batch reads its index live when the flush refreshes its curves. */
      const members: RuntimeElement[] = [];
      for (const e of elements) if (host.contains(e.node) && e.node !== host && !pendingSet.has(e)) members.push(e);
      resetElements(members, runtimeSettings, win);
      for (const element of members) unpainted.add(element);
      if (unpainted.size) queuePaint();
    },

    _setEnabled(on) {
      const rest = !on && resting();
      if (destroyed || (on === enabled && rest === restingNow)) return;
      flushBatch();
      enabled = on;
      restingNow = rest;
      /**
       * Every change clears what the elements hold first (once: `marked`), then running or resting activates them
       * again; resting activates them undriven, so each keeps its marks and rules and rests (`paintPending` writes the
       * rests). Disabled stays cleared. Clearing first also covers a region disabled at LOAD, whose elements were
       * activated and never cleared: activating over them acquired every rule key a second time, and a removed element
       * left its rules in the sheet (tests/motion-load-disabled-leak.test.mjs: red before, its loaded-running control
       * green).
       */
      if (marked) clear();
      if (!on && !rest) return;
      /**
       * Activated again through the path first registration takes. Disabling ran clearElement, which releases every
       * rule key and strips every mark, and the rule bodies are not kept, so re-applying styles alone left every
       * element with no rules at all: still for good after one toggle. The record is refreshed IN PLACE, so every
       * holder of it (the pack's disconnect, which saves the run-once latch from it) keeps a live one, and the
       * cession is decided again against the page as it is now, as a fresh load would.
       *
       * Every field of the record is one of two kinds, and a new field is given one:
       * - HISTORY, carried across: `runOnceRan` (the latch) and `timelinePosition` (where it latched, which a
       *   latched element's forced repaint paints). Without either one a run-once element that already ran replays
       *   after the toggle (motion-toggle's run-once test, red on all three engines without each carry).
       * - ACTIVATION, taken fresh: everything else. `restore` too: clearElement gave the author's inline values
       *   back and dropped the node from `adopted`, so the fresh read captures them again, and any the author changed
       *   while motion was off (motion-toggle's pin test, red when the drop is planted out). Pointer state is
       *   resolved again below and rests until the pointer moves; the gate's oscillation breaker starts a new window,
       *   as on a fresh load.
       *
       * One batch for every element, through the same phases as first registration.
       */
      const fresh: PendingElement[] = [];
      const owners: RuntimeElement[] = [];
      for (const element of [...elements]) {
        const pending = beginRuntimeElement(element.parsed, runtimeSettings, element.reject);
        if (pending) {
          fresh.push(pending);
          owners.push(element);
        } else dropRefused(element);
      }
      finishRuntimeElements(fresh, runtimeSettings);
      for (let i = 0; i < fresh.length; i++) {
        const element = owners[i]!;
        /** Refused now (its rejection is recorded): it leaves the region, as remove() would take it. */
        if (fresh[i]!.refused) {
          dropRefused(element);
          continue;
        }
        const { runOnceRan, timelinePosition } = element;
        Object.assign(element, fresh[i]!.element, { runOnceRan, timelinePosition });
        unpainted.add(element);
      }
      /** Counted after the refresh: the readers are what the new cessions made them. */
      scrollReaders = elements.filter(readsScroll).length;
      if (elements.some((e) => e.pointerChain)) resolvePointer();
      retrack();
      queuePaint();
      marked = true;
    },

    _arrivals(node) {
      /** Asked in the moment the element was added, its values are not made yet. */
      flushBatch();
      const over: Promise<void>[] = [];
      for (const { driven } of byNode.get(node)?.generated?.drives ?? []) if (driven.mode === 'ramp') over.push(arrival(driven));
      return over;
    },

    destroy() {
      if (destroyed) return;
      flushBatch();
      destroyed = true;
      for (const off of teardown.splice(0)) off();
      visible = null;
      clear();
      /** By containment, so a module does not reach another region's state. */
      const nodes = new Set<Node>(elements.map((e) => e.node));
      runInserts('teardown', (node: Node) => nodes.has(node));
      for (const _ of elements) elementLeft();
      elements = [];
      byNode.clear();
      dropped.length = 0;
      if (started) {
        liveRegionSet.delete(region);
        if (--liveRegions === 0) runInserts('forget');
      }
    },
  };

  return region;
};
