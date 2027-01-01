# @vera-components/color-picker

A color, typed or picked, by a mark on the box around your own text field: an area and sliders write one CSS color into it. The tag,
`<vera-color-picker>`, does the same in the box's place.

<!-- recipe -->
```js
import '@vera-components/color-picker/plain';

document.body.innerHTML = `
  <form>
    <div data-vera-color-picker data-vera-alpha>
      <label>Brand color <input name="brand" value="#3366ff"></label>
    </div>
  </form>`;
```

## On your own box

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/color-picker/dist/vera-color-picker.css" />`, or import `@vera-components/color-picker/color-picker.css` with a
bundler. The import adds the rest, with no core, a frame after the box is added, or as the focus or a press comes to it. With no script the field is as you wrote it.

| `<vera-color-picker>` | On your own box |
| --- | --- |
| around the field | `data-vera-color-picker` on a `<div>`, or any element of yours that is around it |
| `format`, `space` | `data-vera-format`, `data-vera-space` |
| `alpha` | `data-vera-alpha`. `"false"` is without it, as a framework writes it |
| `hue-text` and every other word | the same with `data-vera-` before it: `data-vera-hue-text` |
| `@vera-components/color-picker/oklch` | `@vera-components/color-picker/plain-oklch`, in place of `./plain` |
| `data-vera-look="none"`, `data-vera-part="swatches"` | the same |
| works in any shadow root | link `color-picker.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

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
- **An OKLCH area**, where equal steps look about equal and a hue keeps its lightness: import another entry in place of `./plain`, and ask for it. For the tag it is `./oklch`, in place of the package's own.

  ```html
  <script type="module">import '@vera-components/color-picker/plain-oklch';</script>
  <div data-vera-color-picker data-vera-space="oklch" data-vera-format="oklch"><label>Color <input name="brand" value="#3366ff"></label></div>
  ```

  Across is chroma, up is lightness, and the hue slider is OKLCH's. Chroma is in percent of 0.33, a little over the most a color of sRGB has.
  **A hatch covers what sRGB does not have** at that hue. A point there gives the color with the most chroma at its lightness, and the thumb stands on that color, so
  what you see is what is written. Going along the hue or up and down keeps the chroma you chose: it is less where there is less, and is back where there is room.
  `format` is apart from it: any of the three can be written. The plain entry carries none of this, and an element without `space` is the same with either.
  Import this entry first, or alone: the tag is taken once. Two elements of the area keep their part names, `saturation` and `brightness`.
- **Swatches** are radio buttons of yours, each with a color as its value:

  ```html
  <fieldset data-vera-part="swatches">
    <legend>Brand colors</legend>
    <label><input type="radio" name="brand-swatch" value="#e11d48"> Rose</label>
    <label><input type="radio" name="brand-swatch" value="#0d9488"> Sea</label>
  </fieldset>
  ```

  Write it inside the element. One that is chosen, by a press or by the group's arrow keys, is written into the field in its format, with one `input` and one
  `change`. The one of the color there is stays checked, however that color came, and with any other color none is.
  Name each in words: a screen reader says the label. For a look, `data-vera-color-swatch` of `@vera-components/color-swatch` on each label draws the
  color, with a ring around the chosen one.
  With no script they are a choice sent under their own name. A server takes the radio where one is sent, and the text field where none is: with the
  script the two are the same color. The radio buttons' own events reach your listeners too, so look at `event.target`.
  Without `alpha` a swatch's opacity is dropped.
- **Events are the field's own:** `input` while it moves, `change` when it is done. The sliders' stay inside.
- **A disabled or read-only field** stops all of it. A form reset is followed. After `field.value = …` in a script, fire `input` on the field.
- **The screen's colors:** a button, only where the engine has `EyeDropper`.
- **Words:** `saturation-text`, `brightness-text` (in OKLCH the chroma's and the lightness's), `hue-text`, `alpha-text` and `pick-text`, read when it is served.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops it. The color is on the element as `--vera-color-picker-color`.
- **With no look of ours.** `import '@vera-components/color-picker/structure'` in place of `@vera-components/color-picker` registers the same element with the area, the ranges, the text field and the value of the form, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/color-picker/color-picker.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a height for `[data-vera-part="area"]` and for `[data-vera-part="swatch"]`, which are empty boxes. An edge for `[data-vera-part="thumb"]`, seen on light and on dark: ours is a white line in a black one. A focus ring on the area, `:has(:focus-visible)`, since the two ranges in it cannot be seen. `[data-vera-part="hue"]` and `[data-vera-part="alpha"]` are the browser's own ranges, drawn over their strips of color: `appearance: none` and a height of at least 24 CSS px show the strips. The OKLCH area comes with the look alone, from `@vera-components/color-picker/oklch`.
- **Not in this version:** a popup (put it in a popover of yours), colors outside sRGB, an OKLCH area under a tag of your own. Not tried by hand yet: a screen reader.

## The tag, `<vera-color-picker>`

```js
import '@vera-components/color-picker';

document.body.innerHTML = `
  <form>
    <vera-color-picker alpha>
      <label>Brand color <input name="brand" value="#3366ff"></label>
    </vera-color-picker>
  </form>`;
```

## As one file you can edit

`@vera-components/color-picker/kit` is `<vera-color-picker>` as one readable file, `kit/vera-color-picker.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/color-picker/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/color-picker/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-color-picker>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/color-picker/behavior` and `@vera-components/color-picker/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/color-picker` or the kit file.
`./behavior` (`BOTH`, `options`, `setup`, `setupIn`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
