# @vera-components/image-cropper

`<vera-image-cropper>`: a part of a picture, chosen in four number fields or with a frame over it. The picture and the fields are yours. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/image-cropper';

wire([renderer]);
document.body.innerHTML = `
  <form>
    <vera-image-cropper ratio="1" min-width="200">
      <div data-vera-part="picture"><img src="face.jpg" alt="Your photo"></div>
      <fieldset><legend>The part to keep, in percent</legend>
        <label>From the left <input type="number" name="left" data-vera-part="left" min="0" max="100" step="any" value="0"></label>
        <label>From the top <input type="number" name="top" data-vera-part="top" min="0" max="100" step="any" value="0"></label>
        <label>Width <input type="number" name="width" data-vera-part="width" min="0" max="100" step="any" value="100"></label>
        <label>Height <input type="number" name="height" data-vera-part="height" min="0" max="100" step="any" value="100"></label>
      </fieldset>
      <div data-vera-part="preview"><img src="face.jpg" alt=""></div>
    </vera-image-cropper>
  </form>`;
```

- **The value** is the four numbers, in percent of the upright picture. They are sent with the form, and work with no script where your server crops.
  **A server turns the photo upright by its EXIF data first:** a browser shows it turned, and the numbers are of what it shows.
- **`step="any"`** on each field: a drag gives two decimals, which a field in whole steps calls invalid.
- **The keyboard way is the fields.** The frame is another way to set them, so it is no tab stop and a screen reader does not meet it.
- **The frame:** drag it to move, its eight handles to size. Escape puts the crop back. While it is the whole picture there is nothing to move, and
  a phone scrolls past it. A disabled or read-only field stops it.
- **`ratio`** is width over height, `1` or `1.5`. **`min-width`** is in pixels of the picture: the crop is never narrower, unless the picture is.
  Numbers that break either are put right once the picture has loaded, with an `input` event, and when a typed one is done.
- **Zoom:** a closer crop is a smaller one, about its middle, its shape kept. Give a range `data-vera-part="zoom"`, `min="1"`, a `max` and
  `step="any"`: 2 is half the picture's width or height, whichever the crop is longer in. It follows the crop as it is dragged or typed, and is the
  keyboard's way to zoom. Ctrl with the wheel over the picture zooms too, which is what a trackpad's pinch sends in Chromium and
  Firefox; the wheel alone scrolls the page. Safari's pinch is not heard yet: it has not been tried on a Mac.
  `min-width` is the nearest it goes.
- **Events are the fields' own:** `input` while it moves, `change` when it is let go. Listen on the element.
- **Preview:** an `<img>` of the same picture in `data-vera-part="preview"`. Give that box a width; CSS does the rest. The numbers are on the element
  as `--vera-image-cropper-left`, `-top`, `-width`, `-height` and `-ratio`; it writes them, the page reads them. Yours to set are
  `--vera-image-cropper-shade`, over what is cut away, and `--vera-image-cropper-edge`, around a handle.
- **A file in the page:** `toFile(element, { type, quality, max, name })` from `@vera-components/image-cropper/export`. Whole pixels, rounded inward, never larger
  than in the picture. It rejects where the engine cannot write the type, where others give a PNG under that name. A picture of another
  origin needs `crossorigin`.
- **Your rules win:** the look has zero specificity, and `data-vera-look="none"` drops it. What places the frame stays.
- **Not in this version:** turning, a pinch of two fingers on a touch screen, a round frame (use `border-radius` on the frame and the preview), moving the frame itself by keys.
