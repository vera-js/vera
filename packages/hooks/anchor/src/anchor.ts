/**
 * **`anchor(layer, target, options)`: the layer placed on its target while open** (sheets/hook-anchor.md). This file is
 * the MEASURED path, the floor (CSS anchor positioning is not Baseline): fixed positioning at coordinates from
 * `place()`, recomputed in a frame callback while open, when anything that could move the target scrolls or resizes.
 * Nothing runs while closed.
 *
 * - **The first placement is synchronous, inside `open()`**: the component shows the layer, then opens it, so no frame
 *   paints it at (0, 0).
 * - **A containing block is corrected for, not assumed away**: fixed positioning is relative to the viewport unless an
 *   ancestor has a transform, a filter, a backdrop filter or paint containment. So each open places the layer at (0, 0)
 *   once, reads where it really landed and how much it was scaled, and writes every coordinate through that. Rotation
 *   and skew are out of scope.
 *   A layer in the top layer has the window for its block, whatever transform of its own it enters by.
 * - **Scroll is not composed**: a window listener never hears a scroller inside a shadow root. So while open, it listens
 *   in capture on each ShadowRoot up the target's chain, and on the window, plus `visualViewport` (the keyboard and
 *   pinch zoom shrink it, not the layout viewport).
 * - **Everything comes from the target's own window** (Phase 0 item 5's lesson): its frames, its `ResizeObserver`, its
 *   `visualViewport`.
 */
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { place } from './place.js';
import type { Anchored, AnchorOptions, Rect } from './types.js';

/**
 * Whether `element` is a containing block for a fixed-position descendant: a transform, a filter, a backdrop filter, a
 * perspective, paint or layout containment, or a `will-change` naming one of those. Development only, for the clipping
 * warning.
 */
const isContainingBlock = (style: CSSStyleDeclaration): boolean =>
  style.transform !== 'none' ||
  style.filter !== 'none' ||
  /** Read through `?? 'none'`: an engine that has no backdrop filter has no such block. */
  ((style as Partial<CSSStyleDeclaration>).backdropFilter ?? 'none') !== 'none' ||
  style.perspective !== 'none' ||
  /paint|layout|strict|content/.test(style.contain) ||
  /transform|filter|perspective/.test(style.willChange);

/** In the top layer as an open popover or a modal dialog. */
const onTop = (element: Element): boolean => {
  try {
    return element.matches(':is(:popover-open,:modal)');
  } catch {
    return false;
  }
};

/**
 * The first ancestor that clips the layer: one at or above the layer's containing block whose overflow is not visible
 * (an element between the layer and its containing block clips nothing of it). In the top layer nothing above clips, so the
 * walk ends at the first element that is in it. Development only.
 */
const clipper = (layer: Element, view: Window): Element | null => {
  let found = false;
  if (onTop(layer)) return null;
  for (let node = layer.parentElement; node !== null; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    found ||= isContainingBlock(style);
    if (found && (style.overflowX !== 'visible' || style.overflowY !== 'visible')) return node;
    if (onTop(node)) return null;
  }
  return null;
};

/**
 * The inline properties this hook writes; `release()` restores each to what it found. `right` and `bottom` are written
 * `auto`: the UA gives a `[popover]` `inset: 0`, and with them left at 0 a fixed-size box is over-constrained, which a
 * right-to-left document resolves by dropping `left` (the layer sat against the right edge).
 */
const WRITTEN = ['position', 'left', 'top', 'right', 'bottom', 'margin', 'max-height', 'max-width', 'min-width', 'min-height'] as const;

/** An axis of the layer's own cap: its computed value, and what is drawn outside it (padding and borders, in a content box). */
type Cap = { own: string; edges: number };
const UNCAPPED: Cap = { own: 'none', edges: 0 };
/** The box is measured only where there is a cap: before the first write it would cost a layout of its own at every open. */
const capOf = (own: string, edges: () => number): Cap => (own === '' || own === 'none' ? UNCAPPED : { own, edges: edges() || 0 });
/** The most the axis measures by its own cap: none, or a formula with a percentage, reads as no limit. */
const limitOf = ({ own, edges }: Cap, whole: number): number => {
  const length = parseFloat(own);
  return Number.isNaN(length) ? Infinity : (own.endsWith('%') ? (length * whole) / 100 : length) + edges;
};

export const anchor = (layer: HTMLElement, target: Element, options: AnchorOptions = {}): Anchored => {
  let active = false;
  let saved: Record<string, [string, string]> | null = null;
  /** Whether the layer had a `style` of its own: an empty one left behind would be ours. */
  let styled = false;
  let frame = 0;
  let view: (Window & typeof globalThis) | null = null;
  let roots: EventTarget[] = [];
  let observer: ResizeObserver | null = null;
  /** The containing block's offset and scale, read once per open. */
  let originX = 0;
  let originY = 0;
  let scaleX = 1;
  let scaleY = 1;
  /** In the top layer with a transform of its own, such as the scale it enters by: its box on the screen is not its box in the layout. */
  let moves = false;
  /** The layer's own caps, read at each open before anything is written. */
  let tall = UNCAPPED;
  let wide = UNCAPPED;

  const write = (property: string, value: string) => layer.style.setProperty(property, value);
  /** The page's own inline value again, or none. */
  const putBack = (property: string) => {
    const [value, priority] = saved![property]!;
    if (value) layer.style.setProperty(property, value, priority);
    else layer.style.removeProperty(property);
  };

  const viewport = (win: Window): Rect => {
    const visual = win.visualViewport;
    return visual
      ? { left: visual.offsetLeft, top: visual.offsetTop, width: visual.width, height: visual.height }
      : { left: 0, top: 0, width: win.innerWidth, height: win.innerHeight };
  };

  const update = () => {
    frame = 0;
    if (!active || !view) return;
    if (!target.isConnected) {
      if (__DEV__) console.warn(diagnostic('anchor', `<${layer.localName}>`, 'anchor-target-removed', __DEV__ && PROSE['anchor-target-removed']()));
      return close();
    }
    /**
     * The layer's natural size, measured with our caps LEFT ON: taking them off let a squeezed layer's content stop
     * overflowing, and the browser clamped its scroll to the top. A capped axis reads its natural length as the
     * scrolled content plus the borders (`scrollHeight` + `offsetHeight - clientHeight`), no more than the layer's own cap
     * allows, through the block's scale.
     */
    const box = moves ? { width: layer.offsetWidth, height: layer.offsetHeight } : layer.getBoundingClientRect();
    const height = layer.style.getPropertyValue('max-height') ? Math.min(layer.scrollHeight + layer.offsetHeight - layer.clientHeight, limitOf(tall, view.innerHeight)) * scaleY : box.height;
    const width = layer.style.getPropertyValue('max-width') ? Math.min(layer.scrollWidth + layer.offsetWidth - layer.clientWidth, limitOf(wide, view.innerWidth)) * scaleX : box.width;
    /** The sheet's direction read: `:dir()`, in the floor, with no style object made per frame. */
    const rtl = target.matches(':dir(rtl)');
    const placed = place(target.getBoundingClientRect(), { width, height }, viewport(view), options, rtl);
    write('left', `${(placed.x - originX) / scaleX}px`);
    write('top', `${(placed.y - originY) / scaleY}px`);
    const vertical = placed.side === 'top' || placed.side === 'bottom';
    /** A cap no longer needed comes off (a flip to the roomier side); one still needed is rewritten, never removed first. */
    if (placed.max !== undefined) {
      const room = `${placed.max / (vertical ? scaleY : scaleX)}px`;
      const { own } = vertical ? tall : wide;
      /** The smaller of the two, by the engine: the layer's own may be a percentage. */
      write(vertical ? 'max-height' : 'max-width', own === 'none' ? room : `min(${own}, ${room})`);
    } else putBack(vertical ? 'max-height' : 'max-width');
    putBack(vertical ? 'max-width' : 'max-height');
    if (options.size === 'match') {
      write(vertical ? 'min-width' : 'min-height', `${vertical ? placed.width / scaleX : placed.height / scaleY}px`);
      layer.style.removeProperty(vertical ? 'min-height' : 'min-width');
    }
    layer.setAttribute('data-placement', placed.side);
  };

  /** At most one placement per frame, however many scrolls and resizes arrive. */
  const schedule = () => {
    if (!frame && view) frame = view.requestAnimationFrame(update);
  };
  /**
   * A scroll is a reason to re-place unless it is the layer's own (a squeezed list the user scrolls), or inside it: that
   * moves nothing the placement reads. The target of a `visualViewport` scroll is no node, so it always counts.
   */
  const onScroll = (event: Event) => {
    const from = event.target as Node | null;
    if (from !== null && typeof from.nodeType === 'number' && layer.contains(from)) return;
    schedule();
  };

  const close = () => {
    if (!active) return;
    active = false;
    if (frame && view) view.cancelAnimationFrame(frame);
    frame = 0;
    for (const root of roots) root.removeEventListener('scroll', onScroll, true);
    view?.removeEventListener('resize', schedule);
    view?.visualViewport?.removeEventListener('resize', schedule);
    view?.visualViewport?.removeEventListener('scroll', schedule);
    observer?.disconnect();
    observer = null;
    roots = [];
    view = null;
    restore();
  };

  const restore = () => {
    if (!saved) return;
    for (const property of WRITTEN) putBack(property);
    saved = null;
    if (!styled && layer.getAttribute('style') === '') layer.removeAttribute('style');
    layer.removeAttribute('data-placement');
  };

  const open = () => {
    if (active) return;
    view = target.ownerDocument.defaultView as (Window & typeof globalThis) | null;
    if (!view) return;
    if (__DEV__ && (!layer.isConnected || layer.getClientRects().length === 0))
      console.warn(diagnostic('anchor', `<${layer.localName}>`, 'anchor-layer-hidden', __DEV__ && PROSE['anchor-layer-hidden']()));
    active = true;
    saved = {};
    styled = layer.hasAttribute('style');
    for (const property of WRITTEN) saved[property] = [layer.style.getPropertyValue(property), layer.style.getPropertyPriority(property)];
    const style = view.getComputedStyle(layer);
    tall = capOf(style.maxHeight, () => layer.offsetHeight - parseFloat(style.height));
    wide = capOf(style.maxWidth, () => layer.offsetWidth - parseFloat(style.width));
    /** Measure the containing block: at (0, 0), the layer lands at its origin, at its scale. */
    write('position', 'fixed');
    write('margin', '0');
    write('left', '0px');
    write('top', '0px');
    write('right', 'auto');
    write('bottom', 'auto');
    const origin = layer.getBoundingClientRect();
    /** The top layer's block is the window itself, so there is nothing to read from a box its own transform has moved. */
    moves = [style.transform, style.translate, style.scale, style.rotate].some((each) => (each || 'none') !== 'none') && onTop(layer);
    originX = moves ? 0 : origin.left;
    originY = moves ? 0 : origin.top;
    scaleX = !moves && layer.offsetWidth ? origin.width / layer.offsetWidth : 1;
    scaleY = !moves && layer.offsetHeight ? origin.height / layer.offsetHeight : 1;
    if (__DEV__) {
      /** A move along x that also moves the layer along y: the containing block is rotated or skewed. */
      write('left', '10px');
      const moved = layer.getBoundingClientRect();
      write('left', '0px');
      if (Math.abs(moved.top - origin.top) > 0.5)
        console.warn(diagnostic('anchor', `<${layer.localName}>`, 'anchor-rotated', __DEV__ && PROSE['anchor-rotated']()));
      const clipping = clipper(layer, view);
      if (clipping !== null)
        console.warn(diagnostic('anchor', `<${layer.localName}>`, 'anchor-clipped', __DEV__ && PROSE['anchor-clipped'](`<${clipping.localName}>`)));
    }
    /**
     * Every root up the target's chain hears its own scrollers; the window hears the document's. A shadow root is told
     * by its structure, not `instanceof view.ShadowRoot`: one made in another window and adopted keeps that window's
     * prototype (tests/hook-anchor-realms.test.mjs).
     */
    roots = [];
    for (let root: Node = target.getRootNode(); root.nodeType === 11 && 'host' in root; root = (root as ShadowRoot).host.getRootNode())
      roots.push(root);
    roots.push(view);
    for (const root of roots) root.addEventListener('scroll', onScroll, { capture: true, passive: true });
    view.addEventListener('resize', schedule);
    view.visualViewport?.addEventListener('resize', schedule);
    view.visualViewport?.addEventListener('scroll', schedule);
    if (view.ResizeObserver) {
      observer = new view.ResizeObserver(schedule);
      observer.observe(target);
      observer.observe(layer);
    }
    update();
  };

  return { open, close, release: close };
};
