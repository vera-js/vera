/** **The crop's arithmetic**, in percent of the upright picture, with no DOM: what a drag and a typed number make of it. */

/** A part of the picture, each in percent of its width or height. */
export type Crop = { left: number; top: number; width: number; height: number };
/** `aspect` is the width in percent over the height in percent (null: free); `width` and `height` are the least of each. */
export type Limits = { aspect: number | null; width: number; height: number };

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), Math.max(low, high));

/** The least width that keeps both leasts under an aspect, and never more than the picture holds. */
const leastWidth = ({ aspect, width, height }: Limits): number =>
  aspect === null ? Math.min(width, 100) : Math.min(Math.max(width, height * aspect), 100, 100 * aspect);

/** The crop after a drag of `dx`, `dy` percent by a handle ("n", "se"…; "" moves it) from where it was when the drag began. */
export const drag = (from: Crop, handle: string, dx: number, dy: number, limits: Limits): Crop => {
  const { left, top, width, height } = from;
  if (handle === '') return { left: clamp(left + dx, 0, 100 - width), top: clamp(top + dy, 0, 100 - height), width, height };
  const [west, east, north, south] = ['w', 'e', 'n', 's'].map((side) => handle.includes(side));
  /** What each way can grow to: from the edge that stays, or from the middle where neither edge is held. */
  const across = west ? left + width : east ? 100 - left : 2 * Math.min(left + width / 2, 100 - left - width / 2);
  const down = north ? top + height : south ? 100 - top : 2 * Math.min(top + height / 2, 100 - top - height / 2);
  let w = width + (west ? -dx : east ? dx : 0);
  let h = height + (north ? -dy : south ? dy : 0);
  const least = leastWidth(limits);
  if (limits.aspect === null) {
    w = west || east ? clamp(w, Math.min(least, across), across) : width;
    h = north || south ? clamp(h, Math.min(limits.height, down), down) : height;
  } else {
    const wanted = !(west || east) ? h * limits.aspect : !(north || south) ? w : Math.max(w, h * limits.aspect);
    const most = Math.min(across, down * limits.aspect);
    w = clamp(wanted, Math.min(least, most), most);
    h = w / limits.aspect;
  }
  return {
    left: west ? left + width - w : east ? left : left + (width - w) / 2,
    top: north ? top + height - h : south ? top : top + (height - h) / 2,
    width: w,
    height: h,
  };
};

/** Four numbers as they were typed, made into a crop of the picture. The size wins over the place, and `by` over the other size. */
export const fit = (typed: Crop, by: string, limits: Limits): Crop => {
  const number = (value: number, or: number): number => (Number.isFinite(value) ? value : or);
  const least = leastWidth(limits);
  let width = clamp(number(typed.width, 100), least, 100);
  let height = clamp(number(typed.height, 100), Math.min(limits.height, 100), 100);
  if (limits.aspect !== null) {
    width = clamp(by === 'height' ? height * limits.aspect : width, least, Math.min(100, 100 * limits.aspect));
    height = width / limits.aspect;
  }
  return { left: clamp(number(typed.left, 0), 0, 100 - width), top: clamp(number(typed.top, 0), 0, 100 - height), width, height };
};

/** Quarter turns as 0 to 3, whichever way they were counted; what is no number is none. */
// eslint-disable-next-line no-bitwise -- the last two bits ARE the turns left over, for a negative count and for NaN too, where % keeps the sign
export const quarter = (turns: number): number => turns & 3;

/**
 * A part of a picture of `across` by `down` where it lies once that picture is turned by `quarters`, clockwise; a negative one turns it back.
 * In percent as it stands, in pixels with the picture's own.
 */
export const turned = (part: Crop, quarters: number, across = 100, down = 100): Crop => {
  let { left, top, width, height } = part;
  for (let i = quarter(quarters); i > 0; i--) {
    [left, top, width, height] = [down - top - height, left, height, width];
    [across, down] = [down, across];
  }
  return { left, top, width, height };
};

/**
 * The crop after a turn, from the limits before it to those after: the same part of the picture. Under a ratio it cannot be, since the ratio is of
 * what is seen, so it keeps its middle and its share of the largest crop there can be: a turn back gives the size back, and the
 * place too unless the crop met an edge on the way.
 */
export const turnedCrop = (from: Crop, quarters: number, was: Limits, limits: Limits): Crop => {
  const crop = turned(from, quarters);
  if (was.aspect === null || limits.aspect === null) return fit(crop, '', limits);
  const width = (from.width * Math.min(1, limits.aspect)) / Math.min(1, was.aspect);
  const height = width / limits.aspect;
  return fit({ left: crop.left + (crop.width - width) / 2, top: crop.top + (crop.height - height) / 2, width, height }, '', limits);
};

/** Whole pixels of a picture of `across` by `down`, rounded inward, so nothing the user left out is taken in. At least one. */
export const pixels = (crop: Crop, across: number, down: number): { x: number; y: number; width: number; height: number } => {
  const span = (start: number, size: number, all: number): [number, number] => {
    /** The slack takes back what two decimals and binary fractions lose. */
    const first = Math.max(0, Math.min(Math.ceil((start * all) / 100 - 1e-6), all - 1));
    return [first, Math.max(1, Math.floor(((start + size) * all) / 100 + 1e-6) - first)];
  };
  const [x, width] = span(crop.left, crop.width, across);
  const [y, height] = span(crop.top, crop.height, down);
  return { x, y, width, height };
};

/** How near the crop is: the picture over the crop's longer side, in percent of each; 1 for the whole picture. */
export const zoomOf = (crop: Crop): number => 100 / Math.max(crop.width, crop.height, 1e-9);

/**
 * The crop made `zoom` times near, about its middle: its shape kept, never smaller than the limits nor larger than the picture, and
 * moved in where it would stand out. A zoom that is no number above 0 leaves it.
 */
export const zoomTo = (from: Crop, zoom: number, limits: Limits): Crop => {
  if (!(zoom > 0) || !(from.width > 0 && from.height > 0)) return from;
  const most = Math.min(100 / from.width, 100 / from.height);
  const least = Math.min(Math.max(leastWidth(limits) / from.width, Math.min(limits.height, 100) / from.height), most);
  const by = clamp(zoomOf(from) / zoom, least, most);
  const [width, height] = [from.width * by, from.height * by];
  return {
    left: clamp(from.left + (from.width - width) / 2, 0, 100 - width),
    top: clamp(from.top + (from.height - height) / 2, 0, 100 - height),
    width,
    height,
  };
};

/** A point of the picture, in percent of its width and height. */
export type Point = { x: number; y: number };
/** The crop zoomed about a point instead: what lay at `at` when the fingers came down has the same place in the crop at `to`, where they are now. */
export const pinched = (from: Crop, zoom: number, at: Point, to: Point, limits: Limits): Crop => {
  const { width, height } = zoomTo(from, zoom, limits);
  return {
    left: clamp(to.x - ((at.x - from.left) * width) / from.width, 0, 100 - width),
    top: clamp(to.y - ((at.y - from.top) * height) / from.height, 0, 100 - height),
    width,
    height,
  };
};
