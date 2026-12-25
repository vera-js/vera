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
