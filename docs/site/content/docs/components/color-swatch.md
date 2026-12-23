---
title: Color swatch
entry-id: verbswatch
entry-type: component
status: published
summary: A small square of color that people can choose or press.
package: color-swatch
---
## Write it

Add `data-vera-color-swatch` to your own `<label>`, with a radio directly inside. Set the color with `--vera-color-swatch-color`.

```html
<fieldset>
  <legend>Paint</legend>
  <label data-vera-color-swatch style="--vera-color-swatch-color: coral"><input type="radio" name="paint" value="coral" checked> Coral</label>
  <label data-vera-color-swatch style="--vera-color-swatch-color: rgb(0 128 128 / .5)"><input type="radio" name="paint" value="sea"> Sea, half clear</label>
</fieldset>
```

- The radio is your form's field, so the keyboard, the form and `change` work as usual. Use checkboxes if people may choose several.
- A color that is partly clear shows squares behind it.
- Leave 8px or more between swatches. The chosen one has a ring around it.

If your site's security policy refuses `style` attributes, set the color in a CSS class.

## Name the color

Write the name in words, such as "Coral", not "#ff7f50". A label's text is the name. A button takes `aria-label`.

## Use a button

For a color that your script applies, use a `<button>`. Write `aria-pressed="true"` on it yourself when it is chosen.

```html
<button type="button" data-vera-color-swatch style="--vera-color-swatch-color: coral" aria-label="Coral" aria-pressed="true"></button>
```

## Only show a color

A `<span>` can't be pressed. If the color's name is written beside it, use `aria-hidden="true"` in place of the role and the label.

```html
<span data-vera-color-swatch style="--vera-color-swatch-color: coral" role="img" aria-label="Coral"></span>
```

## Change the size

Set `--vera-color-swatch-size`. It is 2em without it, and never less than 24px.

## Turn one off

A `disabled` swatch has a line across it, so its color stays true.

## Let people make their own color

Use a [color picker](/docs/components/color-picker).
