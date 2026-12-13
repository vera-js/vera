/** The vocabulary of `anchor`: placements, the options, and the pure placement's inputs and answer. */

/** The side of the target the layer sits on; `start` and `end` are logical (they swap in right-to-left). */
export type Side = 'top' | 'bottom' | 'start' | 'end';

/** Where along that side the layer lines up. */
export type Align = 'start' | 'center' | 'end';

/** A placement: a side alone (centered) or a side and an alignment, as CSS's `position-area` names them. */
export type Placement = Side | `${Side}-${'start' | 'end'}`;

/** A rectangle in viewport coordinates (CSS pixels), as `getBoundingClientRect()` answers. */
export type Rect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** What the layer needs: its natural size. */
export type Size = {
  width: number;
  height: number;
};

/** How the layer is placed. Every member has a default. */
export type AnchorOptions = {
  /** The side and alignment to prefer; default `'bottom-start'`. */
  placement?: Placement;
  /** CSS pixels between the target and the layer; default 4. */
  offset?: number;
  /** Take the opposite side when the preferred one lacks room; default true. */
  flip?: boolean;
  /** Slide along the side to stay inside the viewport; default true. */
  shift?: boolean;
  /** CSS pixels kept clear of the viewport's edges; default 8. */
  padding?: number;
  /** `'match'`: the layer is at least as wide (or tall, on a start/end side) as the target; default `'none'`. */
  size?: 'match' | 'none';
  /** Cap the layer's block size to the room on the chosen side, so it scrolls inside; default false. */
  squeeze?: boolean;
  /**
   * `'measured'` (the default): always measured, which also writes `data-placement` with the side taken. It opens
   * fastest and does nothing while open on a page that does not scroll or resize, but re-places once a frame while it
   * does. `'auto'`: the engine places the layer with CSS anchor positioning where it can and where it lands where
   * the measured path would: the engine has it, the layer and the target share a root, none of `squeeze`, `shift: false`
   * or `flip: false` is asked for, and, read at each open, no box from the target up has a transform, translate, scale,
   * rotate, filter, backdrop-filter or perspective (Firefox anchors to the untransformed box) and the target is wholly in
   * the viewport (Chromium and WebKit keep the layer on a target's edge past it). Otherwise that open is measured.
   * `'css'`: the engine places it wherever it has anchor positioning and the two share a root, those differences
   * included, and `squeeze`, `shift`, `flip` and `padding` do nothing. The CSS path opens slower (the engine's layout,
   * and for `'auto'` its checks) and does nothing while open: pick `'auto'` for a layer that stays open over a page
   * that scrolls or resizes.
   */
  positioning?: 'auto' | 'css' | 'measured';
};

/** Where the layer goes: its top-left corner, the side it took, and the caps it needs. */
export type Placed = {
  x: number;
  y: number;
  side: Side;
  /** The layer's size after `size` and `squeeze`. */
  width: number;
  height: number;
  /** Set when `squeeze` capped the layer: the most it may measure along the side's axis. */
  max?: number;
};

/** The controller `anchor()` hands back. */
export type Anchored = {
  /** Starts placing: call it right after the layer is shown. */
  open: () => void;
  /** Stops placing and removes what it wrote, leaving the layer where the page's CSS puts it. */
  close: () => void;
  /** Closes for good: every style and attribute it touched is back as it was. */
  release: () => void;
};
