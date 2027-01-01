# @vera-components/image-cropper

`<vera-image-cropper>`: a part of an image, chosen in four number fields or with a frame over it. The image and the fields are yours.

<!-- recipe -->
```js
import '@vera-components/image-cropper';

document.body.innerHTML = `
  <form>
    <vera-image-cropper ratio="1" min-width="200">
      <div data-vera-part="image"><img src="face.jpg" alt="Your photo"></div>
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

- **The value** is the four numbers, in percent of the upright image. They are sent with the form, and work with no script where your server crops.
  **A server turns the photo upright by its EXIF data first:** a browser shows it turned, and the numbers are of what it shows.
- **`step="any"`** on each field: a drag gives two decimals, which a field in whole steps calls invalid.
- **The keyboard way is the fields.** The frame is another way to set them, so it is no tab stop and a screen reader does not meet it.
- **The frame:** drag it to move, its eight handles to size. Escape puts the crop back. While it is the whole image there is nothing to move, and
  a phone scrolls past it. A disabled or read-only field stops it.
- **`ratio`** is width over height, `1` or `1.5`. **`min-width`** is in pixels of the image: the crop is never narrower, unless the image is.
  Numbers that break either are put right once the image has loaded, with an `input` event, and when a typed one is done.
- **Zoom:** a closer crop is a smaller one, about its middle, its shape kept. Give a range `data-vera-part="zoom"`, `min="1"`, a `max` and
  `step="any"`: 2 is half the image's width or height, whichever the crop is longer in. It follows the crop as it is dragged or typed, and is the
  keyboard's way to zoom. Ctrl with the wheel over the image zooms too, which is what a trackpad's pinch sends in Chromium and
  Firefox; the wheel alone scrolls the page. Safari's pinch is not heard yet: it has not been tried on a Mac.
  `min-width` is the nearest it goes.
- **Turning**, by quarters. The turn is a field too, so it is sent with the crop:

  ```html
  <label>Turned, in degrees <input type="number" name="turn" data-vera-part="turn" min="0" max="270" step="90" value="0"></label>
  <button type="button" data-vera-part="turn-left" hidden>Turn left</button>
  <button type="button" data-vera-part="turn-right" hidden>Turn right</button>
  <p role="status" data-vera-part="turned"></p>
  ```

  The turn is clockwise, and the four numbers are then **of the image as it is turned**, as you see it. So a server works in this order: upright by
  the EXIF data, turned by `turn`, cropped by the four. The five numbers served again show the same crop.
  A turn keeps the same part of the image. Under a `ratio` it cannot, so the crop keeps its middle and its share of the largest there can be, and a
  turn back gives the size back. `min-width` and `ratio` are of what is seen.
  The buttons are shown once they work. After a press the `turned` part says "Turned to 90 degrees", which `turned-text` changes; without that part a
  screen reader is told nothing. A typed turn goes to the nearest quarter. Write the field as a number field: a form reset does not put a hidden one back.
  An image on its side is as wide as it is high upright, or as its container. To keep a tall one short, give the image box a `max-inline-size`.
- **On a touch screen** two fingers on the image zoom about the point between them and take the crop along as they move: apart is closer, so the crop gets
  smaller, as with the range. It ends in one `change`. The page's own pinch zoom is off over the image and works beside it. Not tried by hand
  on a phone yet.
- **Events are the fields' own:** `input` while it moves, `change` when it is let go. Listen on the element.
- **Preview:** an `<img>` of the same image in `data-vera-part="preview"`. Give that box a width; CSS does the rest. The numbers are on the element
  as `--vera-image-cropper-left`, `-top`, `-width`, `-height` and `-ratio`, and as `-turn` where there is that field; it writes them, the page reads them. Yours to set are
  `--vera-image-cropper-shade`, over what is cut away, and `--vera-image-cropper-edge`, around a handle.
- **A file in the page:** `toFile(element, { type, quality, max, name })` from `@vera-components/image-cropper/export`. Turned as you see it, in whole pixels, rounded inward, never larger
  than in the image. It rejects where the engine cannot write the type, where others give a PNG under that name. An image of another
  origin needs `crossorigin`.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops it. What places the frame stays.
- **With no look of ours.** `import '@vera-components/image-cropper/structure'` in place of `@vera-components/image-cropper` registers the same element with the numbers, the frame by hand and by keys, the zoom, the turns, the words and the preview, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/image-cropper/image-cropper.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the frame: it is there and can be taken, but nothing shows it. Give `[data-vera-part="frame"]` an edge that is seen on a light image and on a dark one, such as two lines beside each other, a shade around it by a wide `box-shadow`, and a mark for `:focus-visible`. Each `[data-handle]` is an empty box of 24 × 24 CSS px: draw its mark in a `::before`. Under forced colors a shadow is not drawn, so keep an edge.
- **Not in this version:** turning by any angle (the numbers would be of a box larger than the image, with empty corners), a round frame (use `border-radius` on the frame and the preview), moving the frame itself by keys.

## As one file you can edit

`@vera-components/image-cropper/kit` is `<vera-image-cropper>` as one readable file, `kit/vera-image-cropper.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/image-cropper/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/image-cropper/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-image-cropper>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/image-cropper/behavior` and `@vera-components/image-cropper/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/image-cropper` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
