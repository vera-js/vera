/**
 * **What the area and the sliders count in.** The element keeps one color in three channels and an opacity; a space says what color they are. The
 * plain entry has this one alone, and `./oklch` brings the other.
 */
import { toHsva, toRgba } from './color.js';
import type { Hsva, Rgba } from './color.js';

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

/** Hue, saturation and brightness: every one of its colors is in sRGB. */
export const HSV: Space = { across: 'Saturation', up: 'Brightness', toRgba, from: toHsva, hold: (color) => color };
