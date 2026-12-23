/**
 * **The area in OKLCH**: chroma across, lightness up, for one hue. An equal step looks about equal wherever it is taken, and a hue keeps its lightness, which
 * hue, saturation and brightness do not give.
 *
 * sRGB has only a part of the area, another one at each hue. That part is painted, and the rest is hatched: a point there gives the color with the most
 * chroma there is at its lightness, and the thumb stands on that one. So what is shown, said and written is always one color.
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { toOklch, toText } from './color.js';
import type { Hsva, Rgba } from './color.js';
import type { Space } from './space.js';

/** The chroma at the right edge: a little over the most that sRGB has, 0.3225, a magenta's. */
const MOST = 0.33;
/** How far out of 0 to 1 a linear channel may be and still be the same hex: the matrices are rounded, and pure colors lie on the edge. */
const SLACK = 1e-5;

/** Linear sRGB, by Björn Ottosson's published matrices, the way back of `toOklch`; out of 0 to 1 where sRGB has no such color. */
const linear = (l: number, a: number, b: number): [number, number, number] => {
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
};
const isIn = ([r, g, b]: readonly [number, number, number]): boolean =>
  r >= -SLACK && r <= 1 + SLACK && g >= -SLACK && g <= 1 + SLACK && b >= -SLACK && b <= 1 + SLACK;
const encode = (c: number): number => (c <= 0 ? 0 : c >= 1 ? 1 : c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const channelsOf = ({ h, s, v }: Hsva): [number, number, number] => {
  const turn = (h * Math.PI) / 180;
  return linear(v, s * MOST * Math.cos(turn), s * MOST * Math.sin(turn));
};

const toRgba = (color: Hsva): Rgba => {
  /** Black is black: with what the slack lets by, its text would have a lightness. */
  const [r, g, b] = color.v === 0 ? [0, 0, 0] : channelsOf(color);
  return { r: encode(r), g: encode(g), b: encode(b), a: color.a };
};
const from = (rgba: Rgba, was: Hsva): Hsva => {
  const [l, chroma, h] = toOklch(rgba);
  if (l < 1e-4) return { h: was.h, s: was.s, v: 0, a: rgba.a };
  /** A gray's hue is noise of the last digits. */
  if (chroma < 5e-5) return { h: was.h, s: 0, v: l, a: rgba.a };
  return { h, s: chroma / MOST, v: l, a: rgba.a };
};
/** By halves: 16 of them are a step far under one of a hex. */
const hold = (color: Hsva): Hsva => {
  if (isIn(channelsOf(color))) return color;
  let low = 0;
  let high = color.s;
  for (let i = 0; i < 16; i++) {
    const s = (low + high) / 2;
    if (isIn(channelsOf({ ...color, s }))) low = s;
    else high = s;
  }
  return { ...color, s: low };
};

/** The ground's own pixels, drawn as large as the area is: a gradient needs no more. */
const WIDE = 100;
const HIGH = 80;
/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
const SHEET = '_$veraColorPickerOklch$';
const PANEL = '[data-vera-color-picker]>[data-vera-part="panel"]';
/** Twelve hues around, at a lightness where each has some chroma. */
const HUES = Array.from({ length: 13 }, (_, i) => toText(toRgba(hold({ h: i * 30, s: 0.4, v: 0.75, a: 1 })), 'hex')).join();
/** Keyed on the canvas, which only an area served in OKLCH has. The hatch is what the canvas leaves clear; it says "none here", so it is no theme's color. */
export const RULES =
  `${PANEL} [data-vera-part="area"]>canvas{position:absolute;inset:0;inline-size:100%;block-size:100%;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(135deg,#888 0 1px,#ddd 1px 8px)}` +
  `${PANEL}:has(canvas) [data-vera-part="hue"]{background:linear-gradient(to right,${HUES})}`;

const ground = (host: HTMLElement, area: HTMLElement): ((hue: number) => void) => {
  adoptOwnSheet(host, SHEET, '', RULES);
  const canvas = host.ownerDocument.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  area.prepend(canvas);
  const context = canvas.getContext('2d');
  let drawn = NaN;
  return (hue) => {
    if (hue === drawn || context === null) return;
    drawn = hue;
    const image = context.createImageData(WIDE, HIGH);
    const { data } = image;
    const turn = (hue * Math.PI) / 180;
    const [across, up] = [(MOST * Math.cos(turn)) / (WIDE - 1), (MOST * Math.sin(turn)) / (WIDE - 1)];
    for (let y = 0; y < HIGH; y++)
      for (let x = 0; x < WIDE; x++) {
        const channels = linear(1 - y / (HIGH - 1), x * across, x * up);
        /** With less chroma there was one, with more there is none. */
        if (!isIn(channels)) break;
        const at = 4 * (y * WIDE + x);
        for (let i = 0; i < 3; i++) data[at + i] = 255 * encode(channels[i] as number);
        data[at + 3] = 255;
      }
    context.putImageData(image, 0, 0);
  };
};

export const OKLCH: Space = { across: 'Chroma', up: 'Lightness', toRgba, from, hold, ground };
