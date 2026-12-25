/**
 * **A color's arithmetic**, with no DOM. The working color is kept in channels and text is output only: gray has no hue and black no
 * saturation, so a color read back from its own text would lose them in the middle of a drag.
 */

/** Hue 0 to 360, the others 0 to 1. */
export type Hsva = { h: number; s: number; v: number; a: number };
/** sRGB, each 0 to 1. */
export type Rgba = { r: number; g: number; b: number; a: number };
/** How a color is written. */
export type Format = 'hex' | 'rgb' | 'oklch';

export const toRgba = ({ h, s, v, a }: Hsva): Rgba => {
  const channel = (n: number): number => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: channel(5), g: channel(3), b: channel(1), a };
};

/** What has no hue or no saturation keeps the ones of `was`. */
export const toHsva = ({ r, g, b, a }: Rgba, was: Hsva = { h: 0, s: 0, v: 0, a: 1 }): Hsva => {
  const v = Math.max(r, g, b);
  const range = v - Math.min(r, g, b);
  if (v === 0) return { h: was.h, s: was.s, v, a };
  if (range === 0) return { h: was.h, s: 0, v, a };
  const turn = v === r ? (g - b) / range : v === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return { h: (turn * 60 + 360) % 360, s: range / v, v, a };
};

const round = (value: number, places: number): number => Number(value.toFixed(places)) + 0;
const pair = (value: number): string =>
  Math.round(value * 255)
    .toString(16)
    .padStart(2, '0');

/** Björn Ottosson's OKLab, by his published matrices (https://bottosson.github.io/posts/oklab/). */
export const toOklch = ({ r, g, b }: Rgba): [number, number, number] => {
  const [lr, lg, lb] = [r, g, b].map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
};

/** One CSS color, the same text in every engine. Alpha is written only where it is not 1. */
export const toText = (rgba: Rgba, format: Format): string => {
  const alpha = round(rgba.a, 3);
  const tail = alpha === 1 ? '' : ` / ${alpha}`;
  if (format === 'rgb') return `rgb(${[rgba.r, rgba.g, rgba.b].map((c) => Math.round(c * 255)).join(' ')}${tail})`;
  if (format === 'oklch') {
    const [l, c, h] = toOklch(rgba);
    /** A gray's hue is noise of the last digits. */
    const hueless = round(c, 4) === 0;
    return `oklch(${round(l, 4)} ${hueless ? 0 : round(c, 4)} ${hueless ? 0 : round(h, 2)}${tail})`;
  }
  const last = pair(rgba.a);
  return `#${pair(rgba.r)}${pair(rgba.g)}${pair(rgba.b)}${last === 'ff' ? '' : last}`;
};

/** A hex color of 3, 4, 6 or 8 digits, with or without its #; null for any other text, which is the engine's to read. */
export const fromHex = (text: string): Rgba | null => {
  const digits = /^\s*#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\s*$/i.exec(text)?.[1];
  if (digits === undefined) return null;
  const all = digits.length < 6 ? [...digits].map((digit) => digit + digit).join('') : digits;
  const at = (i: number): number => parseInt(all.slice(i, i + 2), 16) / 255;
  return { r: at(0), g: at(2), b: at(4), a: all.length === 8 ? at(6) : 1 };
};
