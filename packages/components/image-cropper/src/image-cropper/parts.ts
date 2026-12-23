/** **The author's parts**, as the element and the export both find them. */
import { quarter } from './rect.js';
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
  turn: '--vera-image-cropper-turn',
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
  /** Not needed: a field of the author's for the turn, in degrees. Its buttons and its status are looked for only beside it. */
  const turn = part<HTMLInputElement>(host, 'turn');
  const beside = <T extends HTMLElement>(name: string): T | null => (turn === null ? null : part<T>(host, name));
  return {
    picture,
    image: picture?.querySelector('img') ?? null,
    fields,
    zoom,
    turn,
    turnLeft: beside<HTMLButtonElement>('turn-left'),
    turnRight: beside<HTMLButtonElement>('turn-right'),
    status: beside('turned'),
    missing,
  };
};

/** How many quarters the picture is turned, clockwise, from 0 to 3: the nearest to the field's degrees, and none where it holds no number. */
export const quartersOf = (turn: HTMLInputElement | null): number => (turn === null ? 0 : quarter(Math.round(Number(turn.value) / 90)));

/** The four numbers as they stand; NaN where a field holds none. */
export const read = (fields: Fields): Crop => ({
  left: fields.left.valueAsNumber,
  top: fields.top.valueAsNumber,
  width: fields.width.valueAsNumber,
  height: fields.height.valueAsNumber,
});
