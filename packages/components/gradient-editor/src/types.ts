/** The types that more than one file of the package uses, or that it gives out. */

/** What a color is written on to be read back. Made once: a drag asks at each move. */
export type Canvas = CanvasRenderingContext2D | null;

/** A gradient's function, without `repeating-` and `-gradient`. */
export type Kind = 'linear' | 'radial' | 'conic';

/**
 * **A gradient's text, edited by token.** What the author typed is the truth: it is cut into spans, and an edit writes only the ones it is
 * about. So a hint, px, `var()`, `in oklch`, a corner, a comment and other layers come through as they were. Nothing here touches a page.
 */
export type Span = { from: number; to: number };

/** One entry of a gradient's list: a color with its places, or a hint. */
export interface Item extends Span {
  /** Null for a hint. */
  color: Span | null;
  /** None where the engine spaces it, two for a band. */
  places: Span[];
  /** A `var()` alone could be a color, a hint or the direction: nothing is written beside it. */
  locked: boolean;
}

/** A gradient's text, read: where each part stands in it. */
export type Gradient = { text: string; kind: Kind; repeating: boolean; name: Span; line: Span | null; items: Item[] };

/** The text after a stop was moved or added, and the stop's place in the list. */
export type Moved = { text: string; index: number };
