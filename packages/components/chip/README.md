# @vera-components/chip

A look for your own chip: a label someone can remove, or a filter they can select.

<!-- recipe -->
```js
import { adopt } from '@vera-components/chip';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <span data-vera-chip>Design <button type="button" aria-label="Remove Design"></button></span>
  <fieldset>
    <legend>Size</legend>
    <label data-vera-chip><input type="checkbox" name="size" value="s"> Small</label>
    <label data-vera-chip><input type="checkbox" name="size" value="m" checked> Medium</label>
  </fieldset>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element and no script after the
sheet.

**A removable chip** holds your own `<button type="button">`, with a name that says what goes ("Remove Design", not "Remove"). Leave
it empty for a drawn ×, which is not read: truly empty, not a space or a line break, since engines' `:empty` counts those as
content, so a template that leaves whitespace inside the button gets no ×. The button and the input are direct children of the chip.

**A row of chips** in `<vera-chip-group>` (`@vera-components/chip-group`) is one tab stop moved by the arrows, Delete and
Backspace click a chip's button, and focus moves to the next chip when the one that had it goes.

**Removing is yours, and so is the focus** with no group. The focused button leaves with its chip, and focus would fall to the
page's start. Only the code that removes the chip knows when it has gone (at once, or after a server agreed), so move focus there:
to the next chip's button, else the one before, else whatever adds chips.

```js
list.addEventListener('click', (event) => {
  const chip = event.target.closest('button')?.closest('[data-vera-chip]');
  if (!chip) return;
  const chips = [...list.querySelectorAll('[data-vera-chip]:has(> button:enabled)')];
  const at = chips.indexOf(chip);
  const next = chips[at + 1] ?? chips[at - 1];
  chip.remove();
  (next?.querySelector('button') ?? input).focus();
});
```

**A filter chip** is a checkbox (any number) or a radio (one) in a `<label>`, in a `<fieldset>` with a `<legend>`. It is in the form,
works from the keyboard and tells its state, all natively. Selected is a check and a thicker edge, not color alone. An engine with
no `:has()` does not fade a disabled one.

**At the start**, a glyph or an avatar: `<img data-vera-part="start" alt="">` or `<span data-vera-part="start" aria-hidden="true">`.

**In a list**, write `<ul role="list">` if you take its markers away: Safari is said to stop announcing such a list (not tested).

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. A drawn sign weighs one pseudo-element. `data-vera-look="none"` on the chip
drops it. A `:has()` of your own on the body, as `body:has(dialog:modal) .x`, makes Chrome restyle all that it names each time one of these chips is disabled: let it name few elements, or put a class on the body ([why](https://github.com/vera-js/vera/blob/main/docs/features/performance.md#a-has-of-your-own-on-the-body)).

**The look as a file.** `@vera-components/chip/chip.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-chip>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-chip>` is the chip itself; in a filter chip your `<label>` stands in it.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/chip/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-chip>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/chip/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-chip>Design <button type="button" aria-label="Remove Design"></button></vera-chip>
<vera-chip><label><input type="checkbox" name="size" value="s"> Small</label></vera-chip>
```

It has no attributes. `<vera-chip-group>` and `[data-vera-chip-group]` take these chips as they take marked ones.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run. Where its text runs the other way than the words around it, give it a `dir`: a tag does not set its text apart from the line as a `<div>` does.
