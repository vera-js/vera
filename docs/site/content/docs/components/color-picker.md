---
title: Color picker
entry-id: verbcolorp
entry-type: component
status: published
summary: A text field for a color, with an area and sliders to pick one.
package: color-picker
---
## Write it

Put your own text field inside `<vera-color-picker>`, with its label.

```html
<form>
  <vera-color-picker alpha>
    <label>Brand color <input name="brand" value="#3366ff"></label>
  </vera-color-picker>
</form>
```

- The field is what your form sends. It works with no script too.
- People can type any color the browser knows, such as `teal`. When they are done, it is written in your format.
- `alpha` adds a slider for the opacity. Without it, an opacity that someone types is dropped.

For a plain choice of color, the browser's own `<input type="color">` is enough. Use this one for typed colors, opacity or a set format.

## Choose the format

`format` is `hex`, `rgb` or `oklch`. Without it, you get `hex`.

```html
<vera-color-picker format="oklch" alpha>…</vera-color-picker>
```

The colors are those of sRGB in every format. An `oklch` color outside it becomes the nearest one inside.

## Know what was picked

Listen to the field. `input` comes while the color moves, and `change` when it is done.

```js
picker.addEventListener('change', (event) => {
  console.log(event.target.value);
});
```

If the picker has swatches, their `change` arrives here too. Check `event.target`, or listen on the field itself.

If your code sets the field's `value`, send an `input` event on the field afterwards, so the sliders follow.

## Offer ready colors

Put radio buttons in a box marked `swatches`, each with a color as its `value`. Choosing one writes its color into the field.

```html
<vera-color-picker>
  <label>Color <input name="brand" value="#3366ff"></label>
  <fieldset data-vera-part="swatches">
    <legend>Brand colors</legend>
    <label><input type="radio" name="brand-swatch" value="#e11d48"> Rose</label>
    <label><input type="radio" name="brand-swatch" value="#0d9488"> Sea</label>
  </fieldset>
</vera-color-picker>
```

- The radio of the current color is checked, however that color was picked. With any other color, none is.
- Name each color in words. A screen reader says the label.
- To draw the colors, make each label a [color swatch](/docs/components/color-swatch).
- The form sends the radio under its own name too. With no script, a swatch can't write into the field, so let your server use the radio when it is sent.

## Pick by lightness and chroma

In the usual area, two colors of the same brightness can look very different. An OKLCH area has steps that look about equal. Import its entry in place of the plain one, and write `space="oklch"`.

```js
import '@vera-components/color-picker/oklch';
```

```html
<vera-color-picker space="oklch" format="oklch">
  <label>Color <input name="brand" value="#3366ff"></label>
</vera-color-picker>
```

- Across is chroma, which is how strong the color is. Up is lightness.
- The hatched part has no color that sRGB can show. A press there takes the strongest color of that lightness.
- `format` is separate. Either area writes any of the three formats.
- Import this entry first, or alone. After the plain one it does nothing.

## Show the color elsewhere

The color is on the element as `--vera-color-picker-color`, for your own CSS inside it.

## Know the keys

Each slider takes the arrow keys. In the area, Left and Right change the saturation, and Up and Down the brightness. In an OKLCH area they change the chroma and the lightness. Shift takes steps of ten.

## Know what it can't do

- It isn't a popup. Put it in a [popover](/docs/components/popover) if you want one.
- The button that picks from the screen shows only in browsers that can do it.
