---
title: Range
entry-id: verarange1
entry-type: component
status: published
summary: A slider for choosing a number between two ends.
package: range
---
## Write it

Put your own `<input type="range">` inside `<vera-range>`, and give it a label.

```html
<vera-range unit="percent">
  <label for="volume">Volume</label> <span data-vera-part="value"></span>
  <input id="volume" name="volume" type="range" value="40">
</vera-range>
```

- The input stays your form's field. `min`, `max` and `step` work as usual, and so do the arrow keys.
- The empty `value` part is filled with the number. Keep it out of the `<label>`.
- `unit` writes the number in that unit, in the page's language, and a screen reader says it the same way. Use a name such as `percent`, `degree` or `kilometer-per-hour`.

## Set it from your code

After you change `value`, send an `input` event. The browser doesn't say when a script changes it, so the fill and the number would stay as they were.

```js
const volume = document.querySelector('#volume');
volume.value = 65;
volume.dispatchEvent(new Event('input'));
```

## Add marks along the line

Write a `<datalist>`, and point the input's `list` at it. Each option is a mark.

```html
<vera-range>
  <input type="range" aria-label="Size" list="rg-sizes" step="25" value="50">
  <datalist id="rg-sizes"><option value="0"></option><option value="25"></option><option value="50"></option><option value="75"></option><option value="100"></option></datalist>
</vera-range>
```

The marks have no words. If you need some, such as "Low" and "High", write them under the slider yourself.

## Fill from the middle

`origin` is the number where the fill starts. Use it for a scale with a center, such as sound balance.

```html
<vera-range origin="0"><input type="range" aria-label="Balance" min="-50" max="50" value="-20"></vera-range>
```

## Stand it up

`orientation="vertical"` makes it upright, with more at the top.

```html
<vera-range orientation="vertical"><input type="range" aria-label="Bass" value="70"></vera-range>
```

## Know what it can't do

It has one handle, so it can't pick a range with a start and an end. HTML has no `required` or `readonly` for a slider.
