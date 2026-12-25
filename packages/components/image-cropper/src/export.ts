/**
 * **The `./export` entry: the crop as a file, made in the page.** Apart from the element, since a server that crops needs none of it.
 * Registers nothing and needs no framework.
 */
import { misuse } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { partsIn, quartersOf, read } from './image-cropper/parts.js';
import { fit, pixels, turned } from './image-cropper/rect.js';

/** The file that `toFile()` makes of the crop. */
export type ToFileOptions = {
  /** The file's type; default `image/png`. An engine that cannot write it refuses, and so does this. */
  type?: string;
  /** From 0 to 1, for a type that loses. */
  quality?: number;
  /** The most pixels of the longer side. The crop is never made larger than it is in the picture. */
  max?: number;
  /** The file's name; default `crop`. */
  name?: string;
};

/** The crop of a `<vera-image-cropper>`, turned as it is seen, in whole pixels of the picture, rounded inward. Rejects where no such file can be made. */
export const toFile = async (cropper: HTMLElement, { type = 'image/png', quality, max = Infinity, name = 'crop' }: ToFileOptions = {}): Promise<File> => {
  const { image, fields, turn, missing } = partsIn(cropper);
  if (missing !== '' || image === null) throw new Error(misuse('toFile()', 'image-cropper-no-parts', __DEV__ && PROSE['image-cropper-no-parts']()));
  await image.decode();
  const { naturalWidth: across, naturalHeight: down } = image;
  if (!(across > 0 && down > 0)) throw new Error(misuse('toFile()', 'image-cropper-no-size', __DEV__ && PROSE['image-cropper-no-size']()));
  const quarters = quartersOf(turn);
  const sideways = quarters % 2 === 1;
  const [wide, high] = sideways ? [down, across] : [across, down];
  const { x, y, width, height } = pixels(fit(read(fields), '', { aspect: null, width: 0, height: 0 }), wide, high);
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = cropper.ownerDocument.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (context === null) throw new Error(misuse('toFile()', 'image-cropper-no-file', __DEV__ && PROSE['image-cropper-no-file']()));
  context.imageSmoothingQuality = 'high';
  /** The crop's place in the picture before the turn, drawn about the canvas's middle. The turn is in whole numbers: a sine of 90 degrees would blur the edges. */
  const from = turned({ left: x, top: y, width, height }, -quarters, wide, high);
  const cos = [1, 0, -1, 0][quarters] as number;
  const sin = [0, 1, 0, -1][quarters] as number;
  const [w, h] = sideways ? [canvas.height, canvas.width] : [canvas.width, canvas.height];
  context.setTransform(cos, sin, -sin, cos, canvas.width / 2, canvas.height / 2);
  context.drawImage(image, from.left, from.top, from.width, from.height, -w / 2, -h / 2, w, h);
  /** A picture of another origin without CORS makes this throw, which rejects with the engine's own words. */
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  /** An engine that cannot write a type answers a PNG without a word, and null for a canvas too large. */
  if (blob === null || blob.type !== type) throw new Error(misuse('toFile()', 'image-cropper-no-file', __DEV__ && PROSE['image-cropper-no-file']()));
  return new File([blob], name, { type });
};
