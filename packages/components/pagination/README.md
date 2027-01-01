# @vera-components/pagination

A look for your own `<nav>` of page links, and which pages to show.

<!-- recipe -->
```js
import { adopt } from '@vera-components/pagination';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <nav data-vera-pagination aria-label="Results">
    <ul>
      <li><a href="?page=1" aria-label="Page 1">1</a></li>
      <li><a href="?page=2" aria-label="Page 2" aria-current="page">2</a></li>
      <li><a href="?page=3" aria-label="Next page">›</a></li>
    </ul>
  </nav>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element: the markup is yours,
works with no script, and is what a screen reader gets.

**Write** the `<nav>` with a name, a list of links (or buttons), and `aria-current="page"` on the current one. Links keep working with
no script, can be opened in a tab and are indexed, so prefer them.

**`pages(current, total, siblings = 1)`** gives the page numbers of a row, with `null` where pages are left out:

```js
import { pages } from '@vera-components/pagination';

pages(5, 9); // [1, null, 4, 5, 6, null, 9]
```

The first and last are always there, with `siblings` pages on each side of the current one. The row keeps one length once the
pages no longer fit, so "next" stays under the pointer. Draw a `null` as `<li aria-hidden="true">…</li>`. A total that is not a
finite number (`NaN`, or `Infinity` for a count not known yet) gives no pages.

**Page size and a page to go to** are a form of yours inside the `<nav>`, after the list. It is sent like any form, so it works with no script:

```html
<form>
  <label>Per page <select name="size"><option>10</option><option selected>25</option><option>50</option></select></label>
  <label>Page <input name="page" inputmode="numeric" size="4"></label>
  <button>Go</button>
</form>
```

Two helpers keep what is shown right. **`pageHolding(current, from, to)`** is the page that holds the first item of page `current` once a page
holds `to` items instead of `from`, so a new size keeps the reader where they were: `pageHolding(5, 10, 25)` is 2. **`pageFrom(typed, total)`**
is a typed page as one there is, a whole number from 1 to `total`, in the page's numerals or Latin (`"٣"` is 3), or `null` for text that is no
number, so nothing moves. With `total` not known yet (`Infinity`) it is only kept above 0. Check both on the server too.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the `<nav>` drops it.

**The look as a file.** `@vera-components/pagination/pagination.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-pagination>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-pagination>` goes around your `<nav>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/pagination/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-pagination>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/pagination/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-pagination>
  <nav aria-label="Results">
    <ul>
      <li><a href="?page=1" aria-label="Page 1">1</a></li>
      <li><a href="?page=2" aria-label="Page 2" aria-current="page">2</a></li>
    </ul>
  </nav>
</vera-pagination>
```

`pages` and the other functions stay in `@vera-components/pagination`.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
