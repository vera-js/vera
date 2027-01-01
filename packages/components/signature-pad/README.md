# @vera-components/signature-pad

`<vera-signature-pad>`: your own field for a typed name, with a pad to draw a signature beside it.

**The value is untrusted, like every form value.** It is path data, never markup. Check it on the server before you keep it
(`/^[MLQAZ\d .-]*$/`), and put it only in a path's `d` attribute.

<!-- recipe -->
```js
import '@vera-components/signature-pad';

document.body.innerHTML = `
  <form>
    <vera-signature-pad name="signature">
      <label>Type your full name to sign <input name="signed-by" required autocomplete="name"></label>
      <button type="button" data-vera-part="undo" hidden>Undo</button>
      <button type="button" data-vera-part="redo" hidden>Redo</button>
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
- **In a form** it is sent under the element's `name`, given as an attribute or a property. A pad never drawn on sends nothing; one cleared again sends an empty value. A
  reset goes back to the `value` attribute, or to nothing. `disabled`, on it or on a fieldset around it, stops it and
  drops a stroke being drawn. So does swapping the field or a button.
- **`input` and `change`** bubble from the element after a stroke, an undo, a redo or a clear. The field's own bubble too: look at
  `event.target`.
- **The buttons** are yours, each optional. With nothing to do they are `aria-disabled` and keep focus. Ctrl or Cmd+Z on any of them is an undo,
  with Shift a redo, and so is Ctrl or Cmd+Y; in the field these are the field's own.
- **Redo** puts back the strokes undone, one at a time, until something else changes the drawing: a new stroke, a clear, a value you write, or a form's reset. A
  clear cannot be undone.
- **The line** is wider under pressure where the pen gives any, else where the hand is slow. `thinning="0"` keeps one width, and
  `pen-width` sets it in the pad's units.
- **Said to a screen reader:** the pad is an image named "Signature, empty" or "Signature, drawn"; an undo, a redo and a clear are said once.
  `pad-label`, `empty-label`, `drawn-label`, `cleared-label`, `undone-label`, `redone-label` and `required-label` are your own words.
- **On a touch screen** a finger on the pad draws and does not scroll; beside it the page scrolls.
- **A scale or a zoom around it** is taken into account. A rotation is not: the line is then off from the pen.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the border, corners and surface; it still draws.
- **With no look of ours.** `import '@vera-components/signature-pad/structure'` in place of `@vera-components/signature-pad` registers the same element with the drawing, undo and redo, and the value of the form, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/signature-pad/signature-pad.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** an edge or a background for the pad, `[data-vera-part="pad"]`, with room around it: with neither, nobody sees where to sign. Under forced colors a background is not drawn, so make it an edge.
- **An image file in the page:** `toFile(element or value, { type, quality, width, color, background, name })` from
  `@vera-components/signature-pad/export`: the whole pad, `width` pixels wide (1000 by default) and two fifths of it high. The ink is black by
  default, whatever the page's theme, since the file leaves the page; a PNG has no background unless you give one, and a JPEG with none comes out black. It rejects
  where nothing is drawn, and where the engine cannot write the type. Its name is `signature.png`, or `.jpg` and so on by the type, unless you
  give one. On the server the value is all you need: it is SVG path data.
- **Not in this version:** the raw points. Not tried by hand yet: an iPad with
  Scribble, a pen, a phone.

## As one file you can edit

`@vera-components/signature-pad/kit` is `<vera-signature-pad>` as one readable file, `kit/vera-signature-pad.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/signature-pad/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/signature-pad/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-signature-pad>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/signature-pad/behavior` and `@vera-components/signature-pad/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/signature-pad` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
