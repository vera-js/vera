# @vera-components/color-picker

`<vera-color-picker>`: a color, typed or picked. The text field is yours; an area and sliders write one CSS color into it. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/color-picker';

wire([renderer]);
document.body.innerHTML = `
  <form>
    <vera-color-picker alpha>
      <label>Brand color <input name="brand" value="#3366ff"></label>
    </vera-color-picker>
  </form>`;
```

- **For a plain choice use `<input type="color">`.** This is for typed values, opacity or a set format.
- **The value** is your field's text, sent with the form, and works with no script.
- **`format`** is `hex` (default), `rgb` or `oklch`. The text is the same in every engine. Opacity is written only where it is not full. The colors are
  those of sRGB in every format: an `oklch` outside it becomes the nearest the engine gives, read from a
  canvas, so a browser that adds noise to canvas reads can be a digit off there.
- **`alpha`**, read when it is served, adds the opacity slider. Without it a typed opacity is dropped.
- **Typing:** any color the engine knows, as `teal` or `hsl(200 50% 40%)`. When you are done it becomes the one format; a text that is no color
  becomes the last color, or nothing where there was none. An empty field stays empty.
- **Gray keeps its hue** and black its saturation, so a drag through them comes back.
- **Keys:** every slider is a native range, the area two of them. In the area Left and Right are saturation, Up and Down
  brightness, from either one, and Shift goes by ten. Escape in a drag puts the color back.
- **Events are the field's own:** `input` while it moves, `change` when it is done. The sliders' stay inside.
- **A disabled or read-only field** stops all of it. A form reset is followed. After `field.value = …` in a script, fire `input` on the field.
- **The screen's colors:** a button, only where the engine has `EyeDropper`.
- **Words:** `saturation-text`, `brightness-text`, `hue-text`, `alpha-text` and `pick-text`, read when it is served.
- **Your rules win:** the look has zero specificity, and `data-vera-look="none"` drops it. The color is on the element as `--vera-color-picker-color`.
- **Not in this version:** a popup (put it in a popover of yours), an OKLCH area, a list of swatches. Not tried by hand yet: a screen reader.
