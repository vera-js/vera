# @vera-components/pagination

A look for your own `<nav>` of page links, and which pages to show. Private until launch.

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

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. There is no element: the markup is yours,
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

**Look.** Every rule has zero specificity, so yours win. `data-vera-look="none"` on the `<nav>` drops it.
