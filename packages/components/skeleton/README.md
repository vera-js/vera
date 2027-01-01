# @vera-components/skeleton

`[data-vera-skeleton]`: a placeholder the shape of what is loading, on the markup you write: a block, a line of text or a
circle, pulsing only where motion is allowed.

<!-- recipe -->
```js
import '@vera-components/skeleton';

document.body.innerHTML = `
  <article aria-busy="true">
    <div aria-hidden="true">
      <span data-vera-skeleton="circle"></span>
      <span data-vera-skeleton="text" style="--vera-skeleton-width:12em"></span>
      <div data-vera-skeleton style="block-size:6em"></div>
    </div>
  </article>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **A block** (`data-vera-skeleton`): as wide as its box, at least 1em tall; give it the height of what it stands for.
- **A line of text** (`="text"`): inline, the height of the letters, `--vera-skeleton-width` wide (10em without it).
- **A circle** (`="circle"`): `--vera-skeleton-size` across (2.5em without it), for an avatar.
- **Around the real content**, it takes that content's exact size and hides it: mark the card that is loading, and its
  text keeps the space.
- **It pulses only where the reader allows motion**, gently, on opacity. With reduced motion asked for, it stands still.
- **For assistive technology** a skeleton is nothing: put `aria-hidden="true"` on it (or on what holds the skeletons), and
  `aria-busy="true"` on the region that is loading, removed when it has loaded.
- The fill is `--vera-border`; forced colors draw it in the system's gray. `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/skeleton/skeleton.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-skeleton>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-skeleton>` is the placeholder itself.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/skeleton/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-skeleton>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/skeleton/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<div aria-hidden="true">
  <vera-skeleton shape="circle"></vera-skeleton>
  <vera-skeleton shape="text" style="--vera-skeleton-width: 12em"></vera-skeleton>
</div>
```

`shape` is `text` or `circle`.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
