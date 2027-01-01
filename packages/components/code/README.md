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

## The tag, `<vera-code>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-code>` goes around your code, or around a page of prose with code in it.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/code/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-code>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/code/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<p>Call <vera-code><code>wire([renderer])</code></vera-code> once.</p>
<vera-code><pre><code>npm install</code></pre></vera-code>
```

It has no attributes, and no box of its own. Words that stand in it without a `<code>`, `<samp>` or `<pre>` get no look.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
