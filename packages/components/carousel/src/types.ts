/** The types that more than one file of the package uses, or that it gives out. */

/** Why the page changed: a button of the element's, the user's own scroll, `goTo`, or the timer. */
export type CarouselReason = 'button' | 'scroll' | 'script' | 'autoplay';

/** `carouselchange`'s detail: the page now shown, from 0, of how many. */
export type CarouselChangeDetail = { index: number; pages: number; reason: CarouselReason };

/** The clock that turns a carousel's pages. */
export type Autoplay = {
  /** The list is at rest, or something it depends on changed: the page shown has its whole time again. */
  rest: () => void;
  /** The user moved it by hand: it stops for good. */
  stop: () => void;
  release: () => void;
};

/** A slide along the scrolling direction, in px from the start of what scrolls. */
export type Extent = { readonly start: number; readonly size: number };
