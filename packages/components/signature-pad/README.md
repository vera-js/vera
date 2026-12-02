# @vera-components/signature-pad

`<vera-signature-pad>`: your own field for a typed name, with a pad to draw a signature beside it. Private until launch.

**The value is untrusted, like every form value.** It is path data, never markup. Check it on the server before you keep it
(`/^[MLQAZ\d .-]*$/`), and put it only in a path's `d` attribute.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/signature-pad';

wire([renderer]);
document.body.innerHTML = `
  <form>
    <vera-signature-pad name="signature">
      <label>Type your full name to sign <input name="signed-by" required autocomplete="name"></label>
      <button type="button" data-vera-part="undo" hidden>Undo</button>
      <button type="button" data-vera-part="clear" hidden>Clear</button>
    </vera-signature-pad>
  </form>`;
```

With no script it is the field alone, and the buttons stay hidden.

- **The typed name is the way to sign that works for everyone.** Keep `required` on the field. Whether a typed name or a drawing binds
  anybody is a legal question, and this package does not answer it.
- **`required-drawing`** makes the element invalid until something is drawn (`vera-signature-pad:invalid`), and a blocked submit
  focuses the field. Nothing is written on the field: its own messages stay yours. Nobody can draw from a keyboard (WCAG 2.1.1), so offer
  another way to sign beside it; development warns.
- **The value** is the data of one filled SVG path a stroke, in a box of 1000 by 400. Show it anywhere, at any size:
  `<svg viewBox="0 0 1000 400"><path d="…"></path></svg>`. It is the shape only, its width included. The times and the raw pressures, which would be
  biometric data, are not kept.
- **In a form** it is sent under the element's `name`. A pad never drawn on sends nothing; one cleared again sends an empty value. A
  reset goes back to the `value` attribute, or to nothing. `disabled`, on it or on a fieldset around it, stops it and
  drops a stroke being drawn. So does swapping the field or a button.
- **`input` and `change`** bubble from the element after a stroke, an undo or a clear. The field's own bubble too: look at
  `event.target`.
- **The buttons** are yours. With nothing drawn they are `aria-disabled` and keep focus. Ctrl or Cmd+Z on either is an undo; in the
  field it is the field's own.
- **The line** is wider under pressure where the pen gives any, else where the hand is slow. `thinning="0"` keeps one width, and
  `pen-width` sets it in the pad's units.
- **Said to a screen reader:** the pad is an image named "Signature, empty" or "Signature, drawn"; an undo and a clear are said once.
  `pad-label`, `empty-label`, `drawn-label`, `cleared-label`, `undone-label` and `required-label` are your own words.
- **On a touch screen** a finger on the pad draws and does not scroll; beside it the page scrolls.
- **A scale or a zoom around it** is taken into account. A rotation is not: the line is then off from the pen.
- **Your rules win:** every look rule has zero specificity. `data-vera-look="none"` drops the border, corners and surface; it still draws.
- **Not in this version:** a PNG, the raw points, a redo, an image of a signature as a file. Not tried by hand yet: an iPad with
  Scribble, a pen, a phone.
