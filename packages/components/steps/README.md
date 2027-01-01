# @vera-components/steps

A look for your own ordered list: where someone is in a sequence.

<!-- recipe -->
```js
import { adopt } from '@vera-components/steps';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <ol data-vera-steps role="list" aria-label="Checkout">
    <li data-vera-status="complete"><a href="/cart">Cart</a> <span data-vera-part="said">done</span></li>
    <li aria-current="step">Address</li>
    <li>Payment</li>
  </ol>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element: the markup is yours,
works with no script, and is what a screen reader gets.

**The state is yours**: `aria-current="step"` on the current item, or on the link in it; `data-vera-status="complete"` or `"error"` on an
item. Each has a sign as well as a color (a check, an exclamation mark, a filled number). A screen reader is told the current
one by `aria-current` and **not** told complete or error: write the word. In a `data-vera-part="said"` it is read and not shown, with the look off too.

**A note under a step's name** is yours too: `<span data-vera-part="note">Optional</span>` in the item, or what went wrong on an
error step (`Card declined`), smaller and muted, in the danger color on an error. It is text, so a screen reader reads it with the
name.

**Write `role="list"`**: Safari is said to stop announcing a list drawn without its own markers, and then neither the position nor
the number would be read, since the drawn numbers are silent. This was not tested with a screen reader.

**Steps you can go back to** are links or buttons inside the items. Nothing here moves between steps.

`data-vera-orientation="vertical"` puts one under the other.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. A marker (`li::before`) weighs one pseudo-element; the check of a complete one is its `background`, so a sign of your own there sets that too.
`data-vera-look="none"` on the list drops it.

**The look as a file.** `@vera-components/steps/steps.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-steps>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-steps>` goes around your `<ol>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/steps/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-steps>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/steps/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-steps orientation="vertical">
  <ol role="list" aria-label="Checkout">
    <li data-vera-status="complete">Cart <span data-vera-part="said">done</span></li>
    <li aria-current="step">Address</li>
  </ol>
</vera-steps>
```

`orientation="vertical"` puts one step under the other. What an item says of itself stays on the item.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
