/** **A press on an alert's close button**, for the element and for the plain form alike: asked, then out by the sheet's motion, then hidden, with the focus moved on. */
import { afterMotion } from '@verajs/components-utils';
import { moveOn } from './focus.js';

export const CLOSE = '[data-vera-part="close"]';
/** On the host while it leaves: the sheet's motion keys on it, and a second press of close meanwhile does nothing. */
const LEAVING = 'data-vera-alert-leaving';
/** On the host for a moment at close, while the space it leaves is measured: collapsed, then gone (the sheet). */
const MEASURE = 'data-vera-alert-measure';
/** Where what follows it stands: the next element's top, else the parent's bottom. */
const followerAt = (host: Element): number => {
  const next = host.nextElementSibling ?? host.parentElement;
  if (next === null) return 0;
  const box = next.getBoundingClientRect();
  return next === host.parentElement ? box.bottom : box.top;
};
/**
 * What the space keeps once the alert has collapsed to nothing: a margin or a gap between what comes before and after
 * it, which closes only when it is hidden. Given back by the collapse as a negative margin, so the motion ends where
 * hiding puts what follows and nothing jumps after it. Read from two layouts, collapsed and gone: the fallback for what
 * `restFromStyle` cannot decide.
 */
const measureRest = (host: Element): number => {
  host.setAttribute(MEASURE, '');
  const collapsed = followerAt(host);
  host.setAttribute(MEASURE, 'gone');
  const gone = followerAt(host);
  host.removeAttribute(MEASURE);
  return gone - collapsed;
};

const px = (value: string): number => parseFloat(value) || 0;
/** An element's margin on one side as it adjoins a neighbor, or NaN where a child's margin could pass through it. */
const edgeMargin = (win: Window, el: Element, end: boolean): number => {
  const s = win.getComputedStyle(el);
  if (s.display === 'none' || s.float !== 'none' || s.position === 'absolute' || s.position === 'fixed') return Number.NaN;
  const margin = px(end ? s.marginBlockEnd : s.marginBlockStart);
  const sealed = px(end ? s.paddingBlockEnd : s.paddingBlockStart) > 0 || px(end ? s.borderBlockEndWidth : s.borderBlockStartWidth) > 0;
  return sealed || el.firstElementChild === null ? margin : Number.NaN;
};
/**
 * The rest from computed style alone, no layout: a flex column's row gap where the alert has a neighbor; in block flow
 * the smaller of the two margins that meet across it (they are apart while it is collapsed and one when it is gone),
 * or nothing where the parent's padding or border keeps an edge child's margin in. NaN where style cannot tell (a
 * margin that may pass through a parent or a neighbor, a negative one, another writing mode): the layouts then decide.
 * A grid's row gap is not given back: a grid track is never less than nothing, so it closes at the hide.
 */
const restFromStyle = (win: Window, host: Element): number => {
  const parent = host.parentElement;
  if (parent === null) return 0;
  const ps = win.getComputedStyle(parent);
  if (ps.writingMode !== 'horizontal-tb') return Number.NaN;
  const prev = host.previousElementSibling;
  const next = host.nextElementSibling;
  if (ps.display.includes('grid')) return 0;
  if (ps.display.includes('flex')) {
    if (!ps.flexDirection.startsWith('column')) return 0;
    return prev === null && next === null ? 0 : -px(ps.rowGap);
  }
  const before = prev === null ? (px(ps.paddingBlockStart) > 0 || px(ps.borderBlockStartWidth) > 0 ? 0 : Number.NaN) : edgeMargin(win, prev, true);
  const after = next === null ? (px(ps.paddingBlockEnd) > 0 || px(ps.borderBlockEndWidth) > 0 ? 0 : Number.NaN) : edgeMargin(win, next, false);
  if (Number.isNaN(before) || Number.isNaN(after) || before < 0 || after < 0) return Number.NaN;
  return -Math.min(before, after);
};
/** The rest at close: from style where it can tell, else from the layouts. */
const restOf = (win: Window, host: Element): number => {
  const rest = /*@__NOINLINE__*/ restFromStyle(win, host);
  return Number.isNaN(rest) ? /*@__NOINLINE__*/ measureRest(host) : rest;
};

/** On the alert while it comes in: one added after the page, or shown again. One served with the page is in place already and does not move. */
export const ENTERING = 'data-vera-alert-entering';

/** Closes `host`, which a second press meanwhile does not. */
export const closeAlert = (host: HTMLElement): void => {
  if (host.hasAttribute(LEAVING)) return;
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  if (!host.dispatchEvent(new win.CustomEvent('beforealertclose', { bubbles: true, cancelable: true }))) return;
  const root = host.getRootNode() as Document | ShadowRoot;
  if (host.contains(root.activeElement)) moveOn(host);
  host.removeAttribute(ENTERING);
  /**
   * A close that does not move hides at once and reads nothing: `data-vera-motion="none"` on it or around it is found
   * without a style read, and reduced motion or the look off costs one (the sheet's `--_vera-alert-moves`). Marking it
   * leaving and asking for its animations would bring the page's styles up to date a second time (Chromium, motion off:
   * +0.12 ms a close over the alert before its motion).
   */
  if (host.closest('[data-vera-motion="none"]') !== null || win.getComputedStyle(host).getPropertyValue('--_vera-alert-moves') === '') {
    host.hidden = true;
    host.dispatchEvent(new win.CustomEvent('alertclose', { bubbles: true }));
    return;
  }
  /**
   * It goes out to the side and gives back its height (the sheet), then hides: the height is read once, since a height
   * of auto does not animate in every engine served.
   */
  host.style.setProperty('--_vera-alert-height', `${(host as HTMLElement).offsetHeight}px`);
  host.style.setProperty('--_vera-alert-rest', `${/*@__NOINLINE__*/ restOf(win, host)}px`);
  host.setAttribute(LEAVING, '');
  afterMotion(host, () => {
    host.removeAttribute(LEAVING);
    host.style.removeProperty('--_vera-alert-height');
    host.style.removeProperty('--_vera-alert-rest');
    host.hidden = true;
    host.dispatchEvent(new win.CustomEvent('alertclose', { bubbles: true }));
  });
};
