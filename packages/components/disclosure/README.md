# @vera-components/disclosure

A look for your own `<details>`: one disclosure, or an accordion of them.

<!-- recipe -->
```js
import { adopt } from '@vera-components/disclosure';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <div data-vera-accordion>
    <details name="faq" open><summary>When does it ship?</summary><p>The next working day.</p></details>
    <details name="faq"><summary>Can I send it back?</summary><p>For 30 days.</p></details>
  </div>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

```html
<details data-vera-disclosure><summary>Advanced</summary><p>…</p></details>
<details data-vera-disclosure="box"><summary>With an edge around it</summary><p>…</p></details>
```

**There is no element and no script after the sheet.** The browser opens and closes it, tells a screen reader whether it is open,
submits nothing, and opens a closed one when find-in-page or a link's target is inside (where the engine does that). Listen to the
`toggle` event on the `<details>`; set `open` to open it. That is the whole state: there is no value of the accordion's
own (Radix's `value` and `onValueChange`); which are open is which `<details>` have `open`.

**Not served: a disabled item** (Radix's `disabled`). A `<details>` has no such state, and one closed again by script
after the user opened it would say "expanded" and then go back. Write an item that cannot open as plain text, not as a
`<details>`.

**An accordion** is `data-vera-accordion` on what holds the `<details>`, which are its direct children. **One open at a time** is the
platform's `name`: give them the same one. Without a name any number can be open. An engine with no `name` support leaves several
open, and every panel can still be reached. Tab goes from one summary to the next; there are no arrow keys.

**Headings.** A heading may go inside the summary, `<summary><h3>Shipping</h3></summary>`, and takes the row's size. Whether a
screen reader still lists it as a heading there differs by reader and browser, and was not tested here.

**Motion.** The height moves where the engine can animate to `auto` (Chromium, opening and closing; Playwright's WebKit 27.2 on Windows, opening only: it closes at once) and opens at once elsewhere, and under reduced
motion.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. A rule on the chevron (`summary::after`) weighs one pseudo-element.
`data-vera-look="none"` on a `<details>` or on the accordion drops it.

**The look as a file.** `@vera-components/disclosure/disclosure.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-disclosure>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-disclosure>` goes around your `<details>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/disclosure/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-disclosure>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/disclosure/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-disclosure variant="box">
  <details><summary>Advanced</summary><p>…</p></details>
</vera-disclosure>
<vera-disclosure accordion>
  <details name="faq"><summary>When does it ship?</summary><p>…</p></details>
  <details name="faq"><summary>Can I send it back?</summary><p>…</p></details>
</vera-disclosure>
```

`variant="box"` draws the edge around one. `accordion` is for several: one edge around them all.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
