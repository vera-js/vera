/** **What the engine says of a color's text**: whether a native color input can hold it, and the color between two. */

/** What an empty field starts with. */
export const START = 'linear-gradient(#000000, #ffffff)';

const HEX = /^#[0-9a-f]{6}$/i;

/** What a color is written on to be read back. Made once: a drag asks at each move. */
export type Canvas = CanvasRenderingContext2D | null;
export const canvas = (doc: Document): Canvas => doc.createElement('canvas').getContext('2d');

/** As a canvas writes it back: "#rrggbb" and "rgba(" are the older, sRGB colors. '' where it is none, or one that depends on where it stands. */
const canonical = (asked: () => Canvas, text: string): string => {
  if (HEX.test(text)) return text.toLowerCase();
  if (/currentcolor|var\(|light-dark\(/i.test(text)) return '';
  const context = asked();
  if (context === null) return '';
  /** A text the engine does not take leaves what was there: two different ones tell. */
  const [one, two] = ['#000', '#fff'].map((before) => {
    context.fillStyle = before;
    context.fillStyle = text;
    return context.fillStyle as string;
  });
  return one === two ? (one as string) : '';
};

const HEX8 = /^#[0-9a-f]{8}$/i;
/** As a canvas writes back a color with opacity, in every engine. */
const RGBA = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/;

/**
 * A color as a native color input holds it, "#rrggbb", and its opacity beside it, 0 to 1: an sRGB color with or without opacity.
 * null for a wider one (`oklch()`), one that depends on where it stands (`var()`), or none. "#rrggbbaa" is read without the canvas.
 */
export const opaque = (asked: () => Canvas, text: string): { hex: string; alpha: number } | null => {
  if (HEX8.test(text)) return { hex: text.slice(0, 7).toLowerCase(), alpha: parseInt(text.slice(7), 16) / 255 };
  const found = canonical(asked, text);
  if (HEX.test(found)) return { hex: found, alpha: 1 };
  const [, r, g, b, alpha] = RGBA.exec(found) ?? [];
  return alpha === undefined ? null : { hex: `#${[r, g, b].map((each) => Number(each).toString(16).padStart(2, '0')).join('')}`, alpha: Number(alpha) };
};

/** "#rrggbb" with an opacity: two digits more where it is not whole, which every engine reads. */
export const withAlpha = (hex: string, alpha: number): string =>
  alpha >= 1 ? hex : `${hex}${Math.round(Math.max(alpha, 0) * 255).toString(16).padStart(2, '0')}`;

/**
 * The color `part` of the way from `a` to `b`, in the gradient's own space: `space` as it is written there, '' for the engine's default.
 * Resolved by the engine to a hex where that is sRGB, since a server that checks the field may not know `color-mix()`; else left to it.
 * `probe` is a node of ours in the page, with no color of its own.
 */
export const between = (asked: () => Canvas, probe: HTMLElement, a: string, b: string, part: number, space: string): string => {
  if (part <= 0 || a === b) return a;
  const win = probe.ownerDocument.defaultView as Window & typeof globalThis;
  const older = [a, b].every((each) => /^(?:#|rgba)/.test(canonical(asked, each)));
  const mix = `color-mix(in ${space || (older ? 'srgb' : 'oklab')}, ${a}, ${b} ${Number((part * 100).toFixed(1))}%)`;
  if (!win.CSS?.supports('color', mix)) return a;
  if (!older || (space !== '' && space.toLowerCase() !== 'srgb')) return mix;
  probe.style.color = mix;
  const [, r, g, third, alpha] = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/.exec(win.getComputedStyle(probe).color) ?? [];
  probe.style.color = '';
  if (third === undefined) return mix;
  const channels = [r, g, third, ...(alpha === undefined || Number(alpha) === 1 ? [] : [alpha])];
  return `#${channels.map((each) => Math.round(Math.min(Math.max(Number(each), 0), 1) * 255).toString(16).padStart(2, '0')).join('')}`;
};
