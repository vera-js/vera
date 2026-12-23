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
