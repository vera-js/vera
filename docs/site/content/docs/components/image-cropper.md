---
title: Image cropper
entry-id: verbcroppr
entry-type: component
status: published
summary: Lets people choose which part of a picture to keep.
package: image-cropper
---
## Write it

Put your picture and four number fields inside `<vera-image-cropper>`. It adds a frame that people drag over the picture.

```html
<form>
  <vera-image-cropper ratio="1" min-width="200">
    <div data-vera-part="picture"><img src="face.jpg" alt="Your photo"></div>
    <fieldset><legend>The part to keep, in percent</legend>
      <label>From the left <input type="number" name="left" data-vera-part="left" min="0" max="100" step="any" value="0"></label>
      <label>From the top <input type="number" name="top" data-vera-part="top" min="0" max="100" step="any" value="0"></label>
      <label>Width <input type="number" name="width" data-vera-part="width" min="0" max="100" step="any" value="100"></label>
      <label>Height <input type="number" name="height" data-vera-part="height" min="0" max="100" step="any" value="100"></label>
    </fieldset>
  </vera-image-cropper>
</form>
```

- The four numbers are the result, in percent of the picture. Your form sends them, and your server cuts the picture.
- Keep the fields in sight. They are the way to do it from the keyboard and with a screen reader.
- `step="any"` is needed, because a drag writes decimals.

Some photos are stored on their side. Turn the photo upright on your server before you cut it.

## Set the shape and the size

`ratio` is the width divided by the height, such as `1` or `1.5`. `min-width` is the smallest width, in pixels of the picture.

## Add a zoom and a preview

```html
<label>Zoom <input type="range" data-vera-part="zoom" min="1" max="8" step="any"></label>
<div data-vera-part="preview" style="width:120px"><img src="face.jpg" alt=""></div>
```

Both go inside the element. The preview is the same picture again, and needs a width.

## Know what changed

Listen on the element for the fields' own events: `input` while the frame moves, and `change` when it is let go.

## Get a file in the page

```js
import { toFile } from '@vera-components/image-cropper/export';

const file = await toFile(cropper, { type: 'image/jpeg', max: 800 });
```

A picture from another site needs `crossorigin` for this.

## Know what it can't do

It doesn't turn a picture, and two fingers on a touch screen don't zoom.
