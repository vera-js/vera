/** **The author's parts**, as the element and the export both find them. */
import type { Crop } from './rect.js';

export const SIDES = ['left', 'top', 'width', 'height'] as const;
export type Side = (typeof SIDES)[number];
/** The crop's numbers on the element, for the sheet and for the page. */
export const NUMBERS = {
  left: '--vera-image-cropper-left',
  top: '--vera-image-cropper-top',
  width: '--vera-image-cropper-width',
  height: '--vera-image-cropper-height',
  ratio: '--vera-image-cropper-ratio',
} as const;
export type Fields = Record<Side, HTMLInputElement>;

const part = <T extends Element>(host: Element, name: string): T | null => host.querySelector<T>(`[data-vera-part="${name}"]`);
/** `missing` names the first part that is not there, or is empty. */
export const partsIn = (host: Element) => {
  const picture = part<HTMLElement>(host, 'picture');
  const fields = {} as Fields;
  let missing = picture?.querySelector('img') ? '' : 'a picture';
  for (const side of SIDES) {
    const field = part<HTMLInputElement>(host, side);
    if (field === null) missing ||= `the field "${side}"`;
    else fields[side] = field;
  }
  /** Not needed: a range of the author's, which zooms. */
  const zoom = part<HTMLInputElement>(host, 'zoom');
  return { picture, image: picture?.querySelector('img') ?? null, fields, zoom, missing };
};

/** The four numbers as they stand; NaN where a field holds none. */
export const read = (fields: Fields): Crop => ({
  left: fields.left.valueAsNumber,
  top: fields.top.valueAsNumber,
  width: fields.width.valueAsNumber,
  height: fields.height.valueAsNumber,
});
