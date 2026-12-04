import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-image-cropper>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const imageCropperSurface = {
  tag: 'vera-image-cropper',
  description: 'Choosing a part of a picture: your picture and four number fields, with a frame to drag over them.',
  attributes: [
    { name: 'ratio', description: 'The width of the crop over its height, in pixels: "1", "1.5". Default free. Observed.' },
    { name: 'min-width', description: 'The least width of the crop, in pixels of the picture. Observed.' },
    { name: 'data-vera-look', description: '"none" drops the look. What places the frame and the preview stays. Read by the sheet.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'picture', description: 'Yours: the box around the <img>, as large as the picture.' },
    { name: 'left', description: 'Yours: the number field for the left edge, in percent of the width.' },
    { name: 'top', description: 'Yours: the number field for the top edge, in percent of the height.' },
    { name: 'width', description: 'Yours: the number field for the width, in percent.' },
    { name: 'height', description: 'Yours: the number field for the height, in percent.' },
    { name: 'zoom', description: 'Yours, not needed: a range, min="1" and step="any", which zooms the crop about its middle; it follows the crop.' },
    { name: 'preview', description: 'Yours: a box with an <img> of the same picture, which shows the crop alone.' },
    { name: 'frame', description: 'Made over the picture: the crop. Hidden from a screen reader, since the fields say the same.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-image-cropper-edge', '--vera-image-cropper-height', '--vera-image-cropper-left', '--vera-image-cropper-ratio', '--vera-image-cropper-shade', '--vera-image-cropper-top', '--vera-image-cropper-width'],
} as const satisfies ComponentSurface;
