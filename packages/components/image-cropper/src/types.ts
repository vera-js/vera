/** The types that more than one file of the package uses, or that it gives out. */

/** A part of the picture, each in percent of its width or height. */
export type Crop = { left: number; top: number; width: number; height: number };

/** `aspect` is the width in percent over the height in percent (null: free); `width` and `height` are the least of each. */
export type Limits = { aspect: number | null; width: number; height: number };

/** A point of the picture, in percent of its width and height. */
export type Point = { x: number; y: number };
