# @vera-components/timeline

A look for your own ordered list of events.

<!-- recipe -->
```js
import { adopt } from '@vera-components/timeline';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <ol data-vera-timeline role="list" aria-label="Order 1042">
    <li data-vera-status="complete"><time datetime="2026-11-28">28 November</time><p>Ordered (done)</p></li>
    <li aria-current="true"><time datetime="2026-11-30">30 November</time><p>With the courier</p></li>
    <li><p>Delivered</p></li>
  </ol>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element and no script after the
sheet: the markup is yours and is what a screen reader gets.

**The state is yours**: `aria-current="true"` on the current event; `data-vera-status="complete"` or `"error"` on others. Each has a sign
as well as a color (a filled disc, a check, an exclamation mark). The signs are silent, so write complete and error in words too.

**`data-vera-align="alternate"`** puts every other event on the other side of the line where the list itself is at least 40em wide, and
one column below that. Reading order does not change. The list is then a size container, which takes no width from its
content: in a flex row or anything else that shrinks to fit, give it a width.

**Write `role="list"`**: Safari is said to stop announcing a list drawn without its own markers (not tested with a screen reader).

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. A marker (`li::before`) and a line (`li::after`) weigh one pseudo-element.
`data-vera-look="none"` on the list drops it. A list inside an event is yours and is not touched. A marker of your own
(an icon, a number) is one rule of yours on the `li::before`, which wins over ours; on a complete one give it a `background` too, since
the check is drawn there.

**The look as a file.** `@vera-components/timeline/timeline.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

**Not served:** a timeline laid across the page (PrimeReact's horizontal layout), and a sign of its own for an event still
to come (Ant's pending). An event still to come is an event whose words say so.

## The tag, `<vera-timeline>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-timeline>` goes around your `<ol>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/timeline/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-timeline>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/timeline/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-timeline align="alternate">
  <ol role="list" aria-label="Order 1042">
    <li data-vera-status="complete"><p>Ordered (done)</p></li>
    <li aria-current="true"><p>With the courier</p></li>
  </ol>
</vera-timeline>
```

`align="alternate"` puts every other event on the other side. What an event says of itself stays on the event.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
