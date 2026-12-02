/** **@vera-components/image-cropper's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'image-cropper-parts': (missing) => [
    `lacks ${missing}, so there is no frame to drag.`,
    'Write <div data-vera-part="picture"><img …></div> and four number inputs marked data-vera-part="left", "top", "width" and "height".',
  ],
  'image-cropper-no-parts': () => ['was given an element without the parts of an image cropper.', 'Pass the <vera-image-cropper> itself.'],
  'image-cropper-no-size': () => ['cannot crop a picture with no size of its own, as an SVG without width and height.', 'Give the SVG both.'],
  'image-cropper-no-file': () => [
    'got no file of that type from the engine: it cannot write the type, or the picture is too large for it.',
    'Ask for image/png or image/jpeg, with a max.',
  ],
};
