/**
 * **`anchor(layer, target, options)`: the layer placed on its target while open**. Two paths:
 * the CSS path (`cssCan`, below; asked for by `positioning: 'auto'` or `'css'`), where the engine places the layer and
 * nothing here runs while open, and the MEASURED path, the default and the floor: fixed positioning at coordinates
 * from `place()`, recomputed in a frame callback while open, when anything that could move the target scrolls or
 * resizes. Nothing runs while closed.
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
import type { Align, Anchored, AnchorOptions, Rect, Side } from './types.js';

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
const WRITTEN = [
  /** Each shorthand before its longhands: putting back an empty shorthand removes them all, and they are put back after. */
  'position', 'inset', 'left', 'top', 'right', 'bottom', 'margin', 'margin-top', 'margin-bottom', 'margin-inline-start', 'margin-inline-end',
  'max-height', 'max-width', 'min-width', 'min-height', 'position-anchor', 'position-area', 'position-try-fallbacks', 'justify-self', 'align-self',
] as const;

/**
 * **The CSS path**: where the engine has anchor positioning, the layer and the target share a
 * root (anchor names are tree-scoped) and every option asked for has a CSS twin, the engine places the layer and the
 * hook measures nothing. Measured on Chromium 159, Firefox 159 and WebKit 27.2 against `place()`: placement, offset,
 * flip, alignment, right-to-left, `size: 'match'`, the top layer and a transformed containing block land where the
 * measured path puts them, except two that `'auto'` checks for at open (plainAt, below); `squeeze` has no twin on every engine (`max-height: stretch` is ignored by Firefox,
 * `100%` loses the offset), and the engine always slides a layer back into view, across the side and along it, so
 * `squeeze`, `shift: false` and `flip: false` (which the engine would slide up off its target) ask for the measured path. `padding` has none either: on
 * this path the viewport's edge is the limit.
 */
const cssCan = (view: Window & typeof globalThis): boolean =>
  !!view.CSS?.supports('position-area: bottom') && view.CSS.supports('position-try-fallbacks: flip-block');

/** The properties that make a box one Firefox 159's anchor positioning does not follow (it anchors to the untransformed box). */
const TRANSFORMS = ['transform', 'translate', 'scale', 'rotate', 'filter', 'backdrop-filter', 'perspective'] as const;

/**
 * Whether `'auto'` hands this open to the engine: the target is wholly in the viewport (where it runs past an edge,
 * Chromium 159 and WebKit 27.2 keep the layer on the target's edge, past the viewport), and no box from the target up
 * to the document, by the flat tree (a slotted box's slot, then a root's host), has one of TRANSFORMS. Read at open only, never while open.
 */
const plainAt = (target: Element, view: Window & typeof globalThis): boolean => {
  const box = target.getBoundingClientRect();
  if (box.left < 0 || box.top < 0 || box.right > view.innerWidth || box.bottom > view.innerHeight) return false;
  for (let at: Element | null = target; at !== null; at = at.assignedSlot ?? at.parentElement ?? ((at.getRootNode() as ShadowRoot).host ?? null)) {
    const style = view.getComputedStyle(at);
    for (const property of TRANSFORMS) {
      const value = style.getPropertyValue(property);
      if (value !== '' && value !== 'none') return false;
    }
  }
  return true;
};

/**
 * `position-area` for a placement: the side, then the span that lines the layer up on its target's start or end edge. A
 * centered one spans the whole axis and is centered on the target by `anchor-center` (written beside it): the `center`
 * cell is only as wide as the target, so a layer larger than it overflows in every fallback, and the engine then keeps
 * the first and never flips (Chromium 159, Firefox 159, WebKit 27.2: a start-side layer at the start edge stayed at 0).
 */
const areaOf = (side: Side, alignment: Align): string =>
  side === 'top' || side === 'bottom'
    ? `${side} ${alignment === 'center' ? 'span-all' : alignment === 'start' ? 'span-x-end' : 'span-x-start'}`
    : `${side === 'start' ? 'x-start' : 'x-end'} ${alignment === 'center' ? 'span-all' : alignment === 'start' ? 'span-y-end' : 'span-y-start'}`;

/** The margin that faces the target, which holds the offset; a flip's try tactic swaps it with its opposite. */
const FACING: Record<Side, string> = { bottom: 'margin-top', top: 'margin-bottom', start: 'margin-inline-end', end: 'margin-inline-start' };

/** Every copy's one counter (labeled's, components-utils' `nextId`): each instance's anchor name is unique on the page. */
const uid = ((globalThis as Record<symbol, unknown>)[Symbol.for('vera.uid')] ??= { n: 0 }) as { n: number };

/**
 * On a target, while any instance places a layer on it by CSS: the page's own inline `anchor-name` and priority, and how
 * many are open. It lives on the target, shared by every instance and copy, because they close in any order: the last
 * one puts the page's value back, and each other one takes out only its own name (a tooltip and a popover on one button).
 */
const PAGE_NAME = Symbol.for('vera.anchor-name');
type PageName = { value: string; priority: string; open: number };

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

/**
 * How far a box is scaled along an axis: its length on the screen over its length in the layout. `offsetWidth` is a whole
 * number, so 608.4 px over it reads as a scale that is not there; the computed length has the part of a pixel. A content
 * box's needs its padding and borders, and leaves a scrollbar out: where the two lengths differ by a pixel or more, the
 * whole number stands.
 */
const scaleOf = (drawn: number, whole: number, { boxSizing }: CSSStyleDeclaration, own: string, edges: string[]): number => {
  let exact = parseFloat(own);
  if (boxSizing !== 'border-box') for (const edge of edges) exact += parseFloat(edge);
  return whole ? drawn / (Math.abs(exact - whole) < 1 ? exact : whole) : 1;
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
  /** Our name in the target's `anchor-name` list, while the engine places the layer (the CSS path). */
  let named: string | null = null;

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
    const at = target.getBoundingClientRect();
    const placed = place(at, { width, height }, viewport(view), options, rtl);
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
      /** The target's own length, never the layer's: that would come back, a rounding larger, at each placement. */
      write(vertical ? 'min-width' : 'min-height', `${vertical ? at.width / scaleX : at.height / scaleY}px`);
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
    if (named) {
      const style = (target as HTMLElement).style;
      const page = (target as unknown as Record<symbol, PageName>)[PAGE_NAME]!;
      if (--page.open > 0) {
        const rest: string[] = [];
        for (const one of style.getPropertyValue('anchor-name').split(',')) if (one.trim() !== named) rest.push(one.trim());
        style.setProperty('anchor-name', rest.join(', '), style.getPropertyPriority('anchor-name'));
      } else {
        delete (target as unknown as Record<symbol, PageName | undefined>)[PAGE_NAME];
        if (page.value) style.setProperty('anchor-name', page.value, page.priority);
        else style.removeProperty('anchor-name');
      }
      if (style.length === 0 && target.getAttribute('style') === '') target.removeAttribute('style');
      named = null;
    }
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
    /**
     * Measured unless asked: on Chromium 159 and WebKit 27.2 (Windows 11), an 'auto' open costs more than a measured
     * one, by the engine's own anchor layout and 'auto''s checks (a forced layout and a style walk up the ancestors).
     * On Chromium that is about 0.08 ms an open with 3 ancestors and 0.15 ms with 30, in 250 timed opens of 50 layers,
     * 10 pages per arm. What it buys is nothing while open: the measured path re-places about 0.1 ms per open layer
     * per frame while the page scrolls, and nothing on a page that does not scroll or resize.
     */
    const css = options.positioning === 'css' || (options.positioning === 'auto' && !options.squeeze && options.shift !== false && options.flip !== false);
    if (css && layer.getRootNode() === target.getRootNode() && /*@__NOINLINE__*/ cssCan(view) && (options.positioning === 'css' || /*@__NOINLINE__*/ plainAt(target, view))) {
      const [side, alignment = 'center'] = (options.placement ?? 'bottom-start').split('-') as [Side, Align?];
      /** The target keeps any anchor name of its own: ours is added to the list it computes to. */
      const own = (target as HTMLElement).style;
      const held = target as unknown as Record<symbol, PageName | undefined>;
      (held[PAGE_NAME] ??= { value: own.getPropertyValue('anchor-name'), priority: own.getPropertyPriority('anchor-name'), open: 0 }).open++;
      const name = (named = `--vera-anchor-${++uid.n}`);
      const names = view.getComputedStyle(target).getPropertyValue('anchor-name');
      own.setProperty('anchor-name', names && names !== 'none' ? `${names}, ${name}` : name);
      write('position', 'fixed');
      write('inset', 'auto');
      write('margin', '0');
      write(FACING[side], `${options.offset ?? 4}px`);
      write('position-anchor', name);
      write('position-area', /*@__NOINLINE__*/ areaOf(side, alignment));
      if (alignment === 'center') write(side === 'top' || side === 'bottom' ? 'justify-self' : 'align-self', 'anchor-center');
      write('position-try-fallbacks', side === 'top' || side === 'bottom' ? 'flip-block' : 'flip-inline');
      if (options.size === 'match') write(side === 'top' || side === 'bottom' ? 'min-width' : 'min-height', `anchor-size(${side === 'top' || side === 'bottom' ? 'width' : 'height'})`);
      if (__DEV__) {
        const clipping = clipper(layer, view);
        if (clipping !== null)
          console.warn(diagnostic('anchor', `<${layer.localName}>`, 'anchor-clipped', __DEV__ && PROSE['anchor-clipped'](`<${clipping.localName}>`)));
      }
      return;
    }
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
    scaleX = moves ? 1 : scaleOf(origin.width, layer.offsetWidth, style, style.width, [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]);
    scaleY = moves ? 1 : scaleOf(origin.height, layer.offsetHeight, style, style.height, [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth]);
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
