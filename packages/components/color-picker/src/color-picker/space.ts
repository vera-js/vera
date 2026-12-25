/**
 * **What the area and the sliders count in.** The element keeps one color in three channels and an opacity; a space says what color they are. The
 * plain entry has this one alone, and `./oklch` brings the other.
 */
import { toHsva, toRgba } from './color.js';
import type { Space } from '../types.js';

/** Hue, saturation and brightness: every one of its colors is in sRGB. */
export const HSV: Space = { across: 'Saturation', up: 'Brightness', toRgba, from: toHsva, hold: (color) => color };
