/**
 * **The `./export` entry: a signature as a picture file, made in the page.** Apart from the element, since a server that keeps the path
 * data needs none of it. Registers nothing and needs no framework.
 */
import { misuse } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { HEIGHT, strokesIn, WIDTH } from './signature-pad/stroke.js';

/** The file that `toFile()` makes of the drawing. */
export type ToFileOptions = {
  /** The file's type; default `image/png`. An engine that cannot write it refuses, and so does this. */
  type?: string;
  /** From 0 to 1, for a type that loses. */
  quality?: number;
  /** The picture's width in pixels, default 1000; its height is two fifths of it, as the pad's box is. */
  width?: number;
  /** The ink; default black, whatever the page's theme, since the file leaves the page. */
  color?: string;
  /** Under the ink; default none. A JPEG has no transparency and makes none black, so give one there. */
  background?: string;
  /** The file's name; default `signature` with the type's extension (`signature.png`, `signature.jpg`), so a download or an upload knows it. */
  name?: string;
};

/** The extension of a picture's type: `image/png` is png, `image/jpeg` jpg. */
const extensionOf = (type: string): string => (type.split('/')[1] ?? '').split('+')[0]?.replace(/^jpeg$/, 'jpg') ?? '';

/**
 * The signature of a `<vera-signature-pad>`, or a value it gave, as a picture of the whole pad. Each stroke is filled on its own, as
 * the element draws each in a path of its own, so two that cross make no hole. Rejects where nothing is drawn or no such file can be made.
 */
export const toFile = async (
  signature: HTMLElement | string,
  { type = 'image/png', quality, width = WIDTH, color = '#000000', background, name = `signature.${extensionOf(type)}` }: ToFileOptions = {},
): Promise<File> => {
  const strokes = strokesIn(typeof signature === 'string' ? signature : (signature as HTMLElement & { value?: unknown }).value);
  if (strokes.length === 0) throw new Error(misuse('toFile()', 'signature-pad-nothing-drawn', __DEV__ && PROSE['signature-pad-nothing-drawn']()));
  const doc = typeof signature === 'string' ? document : signature.ownerDocument;
  const canvas = doc.createElement('canvas');
  canvas.width = width > 0 && Number.isFinite(width) ? Math.max(1, Math.round(width)) : WIDTH;
  canvas.height = Math.max(1, Math.round((canvas.width * HEIGHT) / WIDTH));
  const context = canvas.getContext('2d');
  if (context === null) throw new Error(misuse('toFile()', 'signature-pad-no-file', __DEV__ && PROSE['signature-pad-no-file']()));
  if (background !== undefined) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
  context.fillStyle = color;
  for (const stroke of strokes) context.fill(new Path2D(stroke));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  /** An engine that cannot write a type answers a PNG without a word, and null for a canvas too large. */
  if (blob === null || blob.type !== type) throw new Error(misuse('toFile()', 'signature-pad-no-file', __DEV__ && PROSE['signature-pad-no-file']()));
  return new File([blob], name, { type });
};
