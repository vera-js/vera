---
title: Signature pad
entry-id: vercsignat
entry-type: component
status: published
summary: A box to draw a signature in, beside a field for a typed name.
package: signature-pad
---
## Write it

Put a text field for the name inside `<vera-signature-pad>`. The box to draw in is added for you.

```html
<form>
  <vera-signature-pad name="signature">
    <label>Type your full name to sign <input name="signed-by" required autocomplete="name"></label>
    <button type="button" data-vera-part="undo" hidden>Undo</button>
    <button type="button" data-vera-part="redo" hidden>Redo</button>
    <button type="button" data-vera-part="clear" hidden>Clear</button>
  </vera-signature-pad>
</form>
```

- Keep `required` on the name. Nobody can draw from a keyboard, so typing is the way that works for everyone.
- Write the buttons `hidden`. They show once the script runs.
- Each button is optional. Redo puts back the strokes that were undone, until the drawing changes in another way. A clear can't be undone.
- `input` and `change` come from the element after each stroke, an undo, a redo and a clear. The name field sends its own, so check `event.target`.

## Use the drawing

The form sends the drawing under the element's `name`. If nothing was ever drawn, it sends nothing.

The value is the data of an SVG path, in a box of 1000 by 400. Put it in a `d` attribute to show it at any size.

```html
<svg viewBox="0 0 1000 400"><path d="M200 200L500 120L800 200L500 140Z"></path></svg>
```

Like all form data, it can be faked. Before you keep it, check on your server that it matches `/^[MLQAZ\d .-]*$/`.

## Ask for a drawing

`required-drawing` stops the form until something is drawn. Offer another way to sign beside it.

## Change the line

`pen-width` is 8 without it. The line gets wider with pressure, or where the hand is slow. `thinning="0"` keeps it at one width.

## Save it as a picture

`toFile` makes a file in the page. It fails when nothing is drawn.

```js
import { toFile } from '@vera-components/signature-pad/export';

const file = await toFile(document.querySelector('vera-signature-pad'), { type: 'image/png', width: 1000 });
```

The ink is black, and a PNG has no background. For a JPEG, give a `background`, or it turns black.
