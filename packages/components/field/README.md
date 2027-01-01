# @vera-components/field

`<vera-field>` wires a form control you write to its label, hint, character count and errors. It renders nothing:
every part is your own markup, so a server can render the whole field and the script only connects it.

<!-- recipe -->
```js
import '@vera-components/field';

document.body.innerHTML = `
  <form>
    <vera-field>
      <label>Email</label>
      <input type="email" required>
      <small data-vera-part="hint">Your work address.</small>
      <small data-vera-part="error" data-when="valueMissing">Enter your email.</small>
      <small data-vera-part="error" data-when="typeMismatch">That is not an email address.</small>
    </vera-field>
  </form>`;
```

**Parts**, named by `data-vera-part`:

- `control`: the control to wire, when it is not the first labelable element in the field.
- `hint`: help text that describes the control.
- `count`: shows `length / maxlength` for a control with a `maxlength` (the browser's own count, UTF-16 code units).
- `error`: a message. `data-when` names the ValidityState key it is for (`valueMissing`, `typeMismatch`, …);
  `data-when="server"` marks one your server rendered, which stands until the user's first edit; an error part with
  no `data-when` is the catch-all, and one left empty shows the browser's `validationMessage`. Development warns for
  a `data-when` no key matches.

A part may come and go as you render, such as an error your code decides on: give that one `data-when="server"` too. It is wired where it is a child of
the field, or of an element around the control.

**When errors show.** Not on first render: after the user has tried (an edit and a blur, or a submit). A user's failed
submit focuses the first invalid control in tree order and shows one report, as native validation does; the field
cancels the native bubble unless it has `native-messages`. A form reset hides the errors and forgets that the user
tried. `checkValidity()` from script moves no focus.

**The count speaks** through a polite live region once per crossing: from 80% of the limit, and at the limit, re-armed
only after the length falls back well below the line. The words are yours: `limit-message`, and `count-message` with
`{left}`, or `count-message-<category>` for the plural form of `{left}` in the field's language (the closest `lang`,
through a shadow root's host too, by `Intl.PluralRules`: `count-message-one`, `-few`, `-many`, `-other`, …), and
`{left}` is written in that language's numerals. The English defaults are
"8 characters left", "1 character left" and "Limit reached".

**On a page that wires light-DOM slots** (`@verajs/renderer/slots`, for another component), `<vera-field>` keeps its children where you wrote them: they are its own, not content for a `<slot>`.

**The look.** The field stacks its parts (label, control, hint, error, count) with a small gap, each at its own width.
The label is in the text color at weight 500, the hint and the count in the muted text color, the shown error in the
danger color. While an error shows, the control is marked `aria-invalid="true"`, and a control with a look draws that
itself (`<vera-input>`'s box turns the danger color); the field never styles the control. It reads
the shared tokens `--vera-fg`, `--vera-fg-muted` and `--vera-danger`, every rule is keyed on the
field's own mark, never its tag, and `data-vera-look="none"` on the field drops all of it. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.

**With no look of ours.** `import '@vera-components/field/structure'` in place of `@vera-components/field` registers the same element with the wiring, the messages and the count, and none of the look. The parts stand as your markup has them. Give it your own CSS, directives and motion, or link ours: `@vera-components/field/field.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a message that is seen as one (`[data-vera-part="error"]`), and a control's edge while it is refused: `[aria-invalid="true"]`. A `display` of your own on a part shows a message that does not apply: add `:not([hidden])`.

## As one file you can edit

`@vera-components/field/kit` is `<vera-field>` as one readable file, `kit/vera-field.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/field/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/field/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-field>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/hooks/labeled`, `@verajs/styles`, `@vera-components/field/behavior` and `@vera-components/field/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/field` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
