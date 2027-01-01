# @vera-components/breadcrumb

A look for your own `<nav>` of links: where a page is in the site.

<!-- recipe -->
```js
import { adopt } from '@vera-components/breadcrumb';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <nav data-vera-breadcrumb aria-label="Breadcrumb">
    <ol>
      <li><a href="/">Home</a></li>
      <li><a href="/shop">Shop</a></li>
      <li><a href="/shop/mugs" aria-current="page">Mugs</a></li>
    </ol>
  </nav>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element: the markup is yours,
works with no script, and is what a screen reader gets.

**Write** the `<nav>` with a name, an ordered list, and `aria-current="page"` on the last link, which may also be plain text in a
`<span aria-current="page">`. The separators are drawn, never read. The default is a chevron that turns with the writing
direction; `data-vera-divider="slash"` on the `<nav>` is a slash.

**A long one wraps.** To fold the middle, put a `<vera-menu>` of the hidden links in an `<li>` of its own.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. A separator (`li::before`) weighs one pseudo-element.
`data-vera-look="none"` on the `<nav>` drops it.

**The look as a file.** `@vera-components/breadcrumb/breadcrumb.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-breadcrumb>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-breadcrumb>` goes around your `<nav>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/breadcrumb/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-breadcrumb>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/breadcrumb/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-breadcrumb divider="slash">
  <nav aria-label="Breadcrumb">
    <ol><li><a href="/">Home</a></li><li><a href="/shop" aria-current="page">Shop</a></li></ol>
  </nav>
</vera-breadcrumb>
```

`divider="slash"` puts slashes between the links.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
