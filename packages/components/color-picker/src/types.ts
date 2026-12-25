/** The types that more than one file of the package uses, or that it gives out. */

/** Hue 0 to 360, the others 0 to 1. */
export type Hsva = { h: number; s: number; v: number; a: number };

/** sRGB, each 0 to 1. */
export type Rgba = { r: number; g: number; b: number; a: number };

/** How a color is written. */
export type Format = 'hex' | 'rgb' | 'oklch';

/** `h` is a hue in degrees, `s` across the area and `v` up it, each 0 to 1, whatever the space makes of them. */
export type Space = {
  /** The names of the area's two sliders, where the author gives none. */
  across: string;
  up: string;
  toRgba: (color: Hsva) => Rgba;
  /** What has no hue, or nothing across, keeps the ones of `was`. */
  from: (rgba: Rgba, was: Hsva) => Hsva;
  /** The color itself where the screen has it, else the nearest one of its hue and height that it has. */
  hold: (color: Hsva) => Hsva;
  /** Draws the area's ground itself, at each hue, in place of the sheet's gradients. */
  ground?: (area: HTMLElement) => (hue: number) => void;
  /** The rules that go with that, and the root's key for them. */
  sheet?: readonly [key: string, rules: string];
};
