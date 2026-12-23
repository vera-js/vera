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
