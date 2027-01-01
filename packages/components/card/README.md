# @vera-components/card

`[data-vera-card]`: a surface for one thing on the markup you write: a header, a body, a footer, media to the edges, and a
link that is the whole card.

<!-- recipe -->
```js
import '@vera-components/card';

document.body.innerHTML = `
  <article data-vera-card="raised">
    <img data-vera-part="media" src="harbor.jpg" alt="" width="600" height="300">
    <header data-vera-part="header">
      <h3 data-vera-part="title"><a data-vera-part="link" href="/harbor">The harbor</a></h3>
      <p data-vera-part="description">Twelve photographs at dawn.</p>
    </header>
    <p>Taken over one week in October.</p>
    <footer data-vera-part="footer"><button type="button">Save</button></footer>
  </article>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **The card** is the shared surface, a 1px `--vera-border` edge and corners 1.5 times `--vera-radius`, with
  `--vera-card-padding` inside (1.5em without it). `data-vera-card="raised"` adds `--vera-shadow`.
- **Parts**, all yours and all optional: `header` (title and description, stacked), `title`, `description` (muted), `footer`
  (a row of actions at the end), and `media`, which runs to the card's edges. As the first or last child it takes the card's
  corners too.
- **The whole card as one link:** mark the link in its title `data-vera-part="link"`; its hit area covers the card, so the card
  is one tab stop with the title as its name. Buttons and other links inside stay their own, above it. Keep them few. The focus ring is drawn round the card. The
  price: text in a card that is one link cannot be selected by dragging over it.
- A stat or an empty state inside a card adds no padding of its own: the card's is theirs. `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/card/card.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-card>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-card>` is the card itself.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/card/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-card>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/card/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<article>
  <vera-card variant="raised">
    <h3 data-vera-part="title"><a data-vera-part="link" href="/harbor">The harbor</a></h3>
    <p>Taken over one week in October.</p>
    <footer data-vera-part="footer"><button type="button">Save</button></footer>
  </vera-card>
</article>
```

`variant="raised"` adds the shadow. The parts keep their names. The tag has no role: where the card is an article or a section, put it in one.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run. Where its text runs the other way than the words around it, give it a `dir`: a tag does not set its text apart from the line as a `<div>` does.
