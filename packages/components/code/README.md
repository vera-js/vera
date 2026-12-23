# @vera-components/code

`[data-vera-code]`: code in the markup you write: inline `code` and `samp` as a quiet tint, `pre` blocks that scroll, in one
monospace stack.

<!-- recipe -->
```js
import '@vera-components/code';

document.body.innerHTML = `
  <article data-vera-code>
    <p>Call <code>wire([renderer])</code> once, then press <kbd>Enter</kbd>.</p>
    <pre><code>import { wire } from '@verajs/core';
wire([renderer]);</code></pre>
  </article>
  <p>Or mark one: <code data-vera-code>npm install</code>.</p>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **Where:** `data-vera-code` on a `<code>`, `<samp>` or `<pre>`, or on a box of prose (an article, a doc page), where every
  `code`, `samp` and `pre` inside takes the look.
- **Inline** code is 87.5% of the text around it (a whole pixel where the browser rounds), on a light tint of the text's own
  color, and wraps anywhere, so a long name never widens the page. Keys are `<kbd>` with their own keycap look
  (`@vera-components/kbd`): a bordered key, never a tint, so the two stay apart.
- **A block** keeps its spaces, scrolls sideways rather than wrapping, and a tab is two spaces wide. The `code` in it is plain.
  Give a block that scrolls `tabindex="0"` and a name if it holds more than a line or two, so a keyboard can scroll it.
- **The face** is the system's monospace (`ui-monospace`, then Menlo, Consolas, Courier New): set `font-family` on the
  element to use your own.
- **Forced colors** keep an edge around it. `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/code/code.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.
