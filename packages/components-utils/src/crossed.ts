/**
 * **A popup that runs the other way than the page**: a right-to-left part of a left-to-right page, or the reverse.
 *
 * Firefox 159 (Windows) resolves `position-area` wrongly there: near a side of the window the popup is out of view. Where
 * the two directions are the same, all three engines place it alike and nothing here runs. Where they differ the popup is
 * marked `data-vera-crossed`, for which the component's sheet takes its `position-area` off, and `@vera-hooks/anchor` places
 * it from the target's own box. The component hands the hook in: it stays a package of its own.
 */

/** What is used of `@vera-hooks/anchor`. */
type Place = (layer: HTMLElement, target: Element, options: { placement: 'bottom-start' | 'bottom-end'; squeeze: true }) => { open: () => void; release: () => void };

export type Crossed = {
  /** The popup is about to show: from its `beforetoggle`. */
  opening: () => void;
  /** It shows: placed now where no frame has done it, so focus goes to where it will stay. */
  opened: () => void;
  /** It closed, or its opening was refused. */
  closed: () => void;
};

/** The mark the component's sheet takes its `position-area` off for. */
const CROSSED = 'data-vera-crossed';

/** @param end The popup ends where the target ends, in place of starting where it starts */
export const createCrossed = (popup: HTMLElement, target: Element, place: Place, end = false): Crossed => {
  const view = popup.ownerDocument.defaultView as Window & typeof globalThis;
  let frame = 0;
  let placed: ReturnType<Place> | null = null;

  const closed = () => {
    view.cancelAnimationFrame(frame);
    frame = 0;
    placed?.release();
    placed = null;
    popup.removeAttribute(CROSSED);
  };
  const opened = () => {
    if (frame === 0) return;
    view.cancelAnimationFrame(frame);
    frame = 0;
    /** Refused after all, or gone. */
    if (popup.getClientRects().length === 0) return;
    /** The popup's, as `position-area`'s `self-` reads it, and not the target's: an engine may give a date field a direction of its own. */
    const rtl = view.getComputedStyle(popup).direction === 'rtl';
    if (rtl === (view.getComputedStyle(popup.ownerDocument.documentElement).direction === 'rtl')) return;
    popup.setAttribute(CROSSED, '');
    /** The page's own rule places it. */
    if (view.getComputedStyle(popup).getPropertyValue('position-area') !== 'none') return popup.removeAttribute(CROSSED);
    /** The hook reads `:dir()`, which does not hear the style property `direction`. */
    const heard = target.matches(':dir(rtl)') === rtl;
    placed = place(popup, target, { placement: end === heard ? 'bottom-end' : 'bottom-start', squeeze: true });
    placed.open();
    return undefined;
  };

  return {
    opening: () => {
      closed();
      /** Without anchor positioning the popup keeps the platform's own centered place. Not before it shows, which comes after this event; before its first paint. */
      if (view.CSS?.supports?.('position-area', 'block-end')) frame = view.requestAnimationFrame(opened);
    },
    opened,
    closed,
  };
};
