/** **@vera-components/image-cropper's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'image-cropper-parts': (missing) => [
    `lacks ${missing}, so there is no frame to drag.`,
    'Write <div data-vera-part="image"><img …></div> and four number inputs marked data-vera-part="left", "top", "width" and "height".',
  ],
  'image-cropper-old-part': () => [
    'has its image in a part called "picture", which is not read any more, so it makes no crop.',
    'Write data-vera-part="image", in your own CSS too.',
  ],
  'image-cropper-no-turn': () => [
    'has a button that turns the image and no field for the turn, so the button does nothing.',
    'Write <input type="number" name="turn" data-vera-part="turn" min="0" max="270" step="90" value="0">: the crop\'s numbers are of the turned image.',
  ],
  'image-cropper-no-parts': () => ['was given an element without the parts of an image cropper.', 'Pass the <vera-image-cropper> itself.'],
  'image-cropper-no-size': () => ['cannot crop an image with no size of its own, as an SVG without width and height.', 'Give the SVG both.'],
  'image-cropper-no-file': () => [
    'got no file of that type from the engine: it cannot write the type, or the image is too large for it.',
    'Ask for image/png or image/jpeg, with a max.',
  ],
};
