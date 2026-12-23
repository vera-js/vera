---
title: Range
entry-id: verarange1
entry-type: component
status: published
summary: A slider for choosing a number, or a range with a start and an end.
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

## Choose a start and an end

Write two inputs. The first is the low end, and the second is the high end.

```html
<fieldset>
  <legend>Price</legend>
  <vera-range>
    <span data-vera-part="value"></span>
    <input type="range" name="from" aria-label="Lowest price" min="0" max="500" value="80">
    <input type="range" name="to" aria-label="Highest price" min="0" max="500" value="300">
  </vera-range>
</fieldset>
```

- They share one line, with the fill between the two handles. Each is still its own field, with its own name and label.
- A press on the line moves the nearer handle. Neither passes the other: it stops at the other's value.
- Give both the same `min` and `max`.
- The `value` part shows both numbers, such as "80–300".

To set both from your code, change both values first, and then send one `input` event.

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

It does nothing with two handles.

## Stand it up

`orientation="vertical"` makes it upright, with more at the top.

```html
<vera-range orientation="vertical"><input type="range" aria-label="Bass" value="70"></vera-range>
```

## Know what it can't do

It has two handles at most. HTML has no `required` or `readonly` for a slider.
