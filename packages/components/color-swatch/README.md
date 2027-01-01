# @vera-components/color-swatch

A look for your own button, radio or checkbox that stands for a color.

<!-- recipe -->
```js
import { adopt } from '@vera-components/color-swatch';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <style>.coral { --vera-color-swatch-color: coral } .sea { --vera-color-swatch-color: rgb(0 128 128 / .5) }</style>
  <button type="button" data-vera-color-swatch class="coral" aria-label="Coral" aria-pressed="true"></button>
  <fieldset>
    <legend>Paint</legend>
    <label data-vera-color-swatch class="coral"><input type="radio" name="paint" value="coral" checked> Coral</label>
    <label data-vera-color-swatch class="sea"><input type="radio" name="paint" value="sea"> Sea, half clear</label>
  </fieldset>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element and no script after the
sheet.

**The color** is `--vera-color-swatch-color` on the swatch or around it: from a rule, or from a script with
`element.style.setProperty(…)`, which a strict Content-Security-Policy allows where a `style` attribute is refused. It is painted over
a checkerboard, so a transparent color shows how transparent it is. `--vera-color-swatch-size` (2em) never goes below 24px.

**Name it in words**: "Coral", never "#ff7f50", which a screen reader is likely to spell out (not tested). A button takes `aria-label`; a radio or a
checkbox takes its label's text, shown or hidden visually. Nothing here runs per swatch, so nothing checks it for you.

**To show a color and nothing more**, write `<span data-vera-color-swatch role="img" aria-label="Coral"></span>`, or
`aria-hidden="true"` where the words are beside it.

**Disabled** (`disabled`, or `aria-disabled="true"` on a button you keep focusable) is a line across the color, which keeps the
color true, and a label whose input is disabled takes no pointer. Some libraries draw such a line for "no color".

**Selected** is `:checked`, or `aria-pressed="true"` on a button, which you write. It is a ring around the color with a gap between,
so it shows on any color. Leave 8px or more between swatches for it.

**Forced colors** keep the swatch's color, and draw its edge and rings in system colors.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the button or the label drops it. A `:has()` of your own on the body, as `body:has(dialog:modal) .x`, makes Chrome restyle all that it names each time one of these swatches is disabled: let it name few elements, or put a class on the body ([why](https://github.com/vera-js/vera/blob/main/docs/features/performance.md#a-has-of-your-own-on-the-body)).

**The look as a file.** `@vera-components/color-swatch/color-swatch.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-color-swatch>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-color-swatch>` goes around your `<button>`, `<label>` or `<span>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/color-swatch/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-color-swatch>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/color-swatch/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-color-swatch style="--vera-color-swatch-color: coral"><button type="button" aria-label="Coral" aria-pressed="true"></button></vera-color-swatch>
<vera-color-swatch style="--vera-color-swatch-color: teal"><label><input type="radio" name="paint" value="teal"> Teal</label></vera-color-swatch>
```

It has no attributes: the color is `--vera-color-swatch-color`, on the tag or around it.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
