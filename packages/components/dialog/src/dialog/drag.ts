import { borrowStyle, dragOn } from '@verajs/components-utils';
import { ask } from './open.js';
import { NARROW } from './narrow.js';

/** Let go past this share of its size, or outward faster than this many pixels a millisecond, a dragged drawer asks to close. */
const FAR = 0.25;
const FAST = 0.5;
/** The time a speed is read over, in milliseconds: an event's own step is too short for the engines' coarse clocks. */
const WINDOW = 40;


/**
 * **A drawer's handle**, the author's and the dialog's own child: dragged outward it takes the drawer with it. Only the handle drags, so a
 * scroll or a selection in the content never does. `placementOf` is asked as a drag starts, with whether the window is narrow. Returns the release.
 */
export const dragOut = (dialog: HTMLDialogElement, handle: HTMLElement, placementOf: (narrow: boolean) => string, stays: () => boolean): (() => void) => {
  const styles = borrowStyle(dialog);
  /** Up and down, the way out (1 toward the right or the bottom), and the dialog's size along it. */
  let tall = false;
  let out = 1;
  let size = 0;
  let from = 0;
  let by = 0;
  let speed = 0;
  /** Where it was a window ago, and when. */
  let past = 0;
  let then = 0;
  const now = () => (dialog.ownerDocument.defaultView as Window).performance.now();
  const drop = dragOn(handle, {
    start: (event) => {
      const placement = placementOf((dialog.ownerDocument.defaultView as Window).matchMedia(NARROW).matches);
      if (!dialog.open || stays() || !['end', 'start', 'top', 'bottom'].includes(placement)) return false;
      tall = placement === 'top' || placement === 'bottom';
      out = placement === 'bottom' || (!tall && (placement === 'end') !== dialog.matches(':dir(rtl)')) ? 1 : -1;
      const box = dialog.getBoundingClientRect();
      size = tall ? box.height : box.width;
      from = tall ? event.clientY : event.clientX;
      by = speed = past = 0;
      then = now();
      return true;
    },
    move: (event) => {
      if (event.buttons === 0) return false;
      by = Math.max(0, ((tall ? event.clientY : event.clientX) - from) * out);
      const at = now();
      if (at - then >= WINDOW) {
        speed = (by - past) / (at - then);
        past = by;
        then = at;
      }
      styles.write('transition', 'none');
      styles.write('translate', tall ? `0 ${by * out}px` : `${by * out}px`);
      return true;
    },
    end: (back) => {
      const since = now() - then;
      /** Held still before the release, it is slow: the time since the last move counts. */
      if (since >= WINDOW / 2) speed = (by - past) / since;
      /**
       * Given back before the close: closing returns the focus, which computes the style, and with the drag's `transition: none` still on it
       * Chromium 159 slid nothing. Closed, it slides on from here; refused or short, it slides back.
       */
      styles.giveBack();
      if (!back && dialog.open && by > 0 && (by > size * FAR || speed > FAST)) ask(dialog);
    },
  });
  return () => {
    drop();
    styles.giveBack();
  };
};
