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

If your code sets the field's `value`, send an `input` event on the field afterwards, so the sliders follow.

## Show the color elsewhere

The color is on the element as `--vera-color-picker-color`, for your own CSS inside it.

## Know the keys

Each slider takes the arrow keys. In the area, Left and Right change the saturation, and Up and Down the brightness. Shift takes steps of ten.

## Know what it can't do

- It isn't a popup. Put it in a [popover](/docs/components/popover) if you want one.
- It has no list of ready colors. Use [color swatches](/docs/components/color-swatch) for that.
- The button that picks from the screen shows only in browsers that can do it.
