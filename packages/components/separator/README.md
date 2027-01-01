# @vera-components/separator

`[data-vera-separator]`: a line between things on the markup you write: an `<hr>` across, a rule up a line, or a line with
words in it.

<!-- recipe -->
```js
import '@vera-components/separator';

document.body.innerHTML = `
  <p>Signed in as Ada</p>
  <hr data-vera-separator>
  <nav>Docs <span data-vera-separator="vertical" role="none"></span> Blog</nav>
  <div data-vera-separator role="separator">or</div>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **Across:** `<hr data-vera-separator>`, a 1px line in `--vera-border`, with 1em above and below. An `<hr>` is a separator to
  a screen reader already. Where it only decorates, use another element with `role="none"` instead.
- **Up a line:** `data-vera-separator="vertical"` on any element, at least a line tall, and as tall as a flex row it stretches
  in. Give it `role="separator" aria-orientation="vertical"` where it separates, or `role="none"` where it decorates.
- **With words:** a marked element that holds text has the line either side of it ("or", "Today"). Give it
  `role="separator"` when it divides content, or nothing when the words are only a heading.
- **Forced colors** draw it in the system's color. `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/separator/separator.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-separator>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-separator>` is the line itself.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/separator/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-separator>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/separator/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-separator role="separator"></vera-separator>
<p>Docs <vera-separator orientation="vertical" role="none"></vera-separator> Blog</p>
<vera-separator role="separator">or</vera-separator>
```

`orientation="vertical"` is a rule up the line. With nothing in it, not even a space, it is a plain line. The role is yours to write, as on a marked element: a tag has none.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run. Where its text runs the other way than the words around it, give it a `dir`: a tag does not set its text apart from the line as a `<div>` does.
