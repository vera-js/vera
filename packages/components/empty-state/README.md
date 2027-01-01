# @vera-components/empty-state

`[data-vera-empty-state]`: what a view says when it has nothing yet, on the markup you write: an icon, your heading, a line of
text and what to do.

<!-- recipe -->
```js
import '@vera-components/empty-state';

document.body.innerHTML = `
  <section data-vera-empty-state>
    <span data-vera-part="icon" aria-hidden="true">📭</span>
    <h2>No messages yet</h2>
    <p>When someone writes to you, it shows up here.</p>
    <div data-vera-part="actions"><button type="button">Write one</button></div>
  </section>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **A centered column**: an `icon` part, your heading, a short line of muted text (40 characters wide at most, balanced), and
  an `actions` row.
- **The heading is yours**, an `h2`, `h3` or `h4` at the level the page's outline needs; the look sizes it the same whatever
  the level.
- **The icon** is a tile tinted from the text (put a symbol or an inline SVG in it, `aria-hidden="true"`), or an `img` marked
  `data-vera-part="icon"`, shown bare. It decorates: the heading says what is empty.
- **It fits its box**: roomier in a box 30em wide or more, tighter in a narrow panel or a card, whatever the screen.
  Directly in a card it adds no padding of its own.
- `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/empty-state/empty-state.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-empty-state>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-empty-state>` is the box itself.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/empty-state/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-empty-state>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/empty-state/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-empty-state>
  <h2>No messages yet</h2>
  <p>When someone writes to you, it shows up here.</p>
  <div data-vera-part="actions"><button type="button">Write one</button></div>
</vera-empty-state>
```

It has no attributes. In a `<vera-card>` it adds no padding, as in a marked card.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run. Where its text runs the other way than the words around it, give it a `dir`: a tag does not set its text apart from the line as a `<div>` does.
