/** **Any CSS color the engine knows, read by the engine.** A hex is read without it, and keeps its last digit. */
import { fromHex } from './color.js';
import type { Rgba } from '../types.js';

/** Null where the text is no color of its own: a word that takes one from elsewhere is none. */
export const parse = (doc: Document, text: string): Rgba | null => {
  const hex = fromHex(text);
  if (hex !== null || text.trim() === '' || /currentcolor|var\(/i.test(text)) return hex;
  const context = doc.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (context === null) return null;
  /** A text the engine does not take leaves what was there: two different ones tell. */
  const seen = ['#000', '#fff'].map((before) => {
    context.fillStyle = before;
    context.fillStyle = text;
    return context.fillStyle;
  });
  if (seen[0] !== seen[1]) return null;
  const back = seen[0] as string;
  const numbers = /^rgba?\(([^)]+)\)$/.exec(back)?.[1]?.split(/[\s,/]+/).map(Number);
  if (numbers !== undefined && numbers.length > 2) return { r: numbers[0]! / 255, g: numbers[1]! / 255, b: numbers[2]! / 255, a: numbers[3] ?? 1 };
  const same = fromHex(back);
  if (same !== null) return same;
  /** A wider color comes back as it was written. The pixel is the nearest one of sRGB. */
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = [...context.getImageData(0, 0, 1, 1).data].map((value) => value / 255) as [number, number, number, number];
  return { r, g, b, a };
};
