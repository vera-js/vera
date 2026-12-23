---
title: Pagination
entry-id: verapagina
entry-type: component
status: published
summary: Links to the other pages of a long list.
package: pagination
---
## Write it

Write a `<nav>` with a list of links, and add `data-vera-pagination`.

```html
<nav data-vera-pagination aria-label="Results">
  <ul>
    <li><a href="?page=1" aria-label="Page 1">1</a></li>
    <li><a href="?page=2" aria-label="Page 2" aria-current="page">2</a></li>
    <li><a href="?page=3" aria-label="Next page">›</a></li>
  </ul>
</nav>
```

- Mark the page people are on with `aria-current="page"`.
- Name the `<nav>`, and give each link a name that makes sense alone.
- Links work with no script. Buttons take the look too, for a list that your code changes in place.

## Work out which pages to show

`pages(current, total)` gives the numbers for a long list, with `null` where pages are left out.

```js
import { pages } from '@vera-components/pagination';

pages(5, 9); // [1, null, 4, 5, 6, null, 9]
```

Draw a `null` as `<li aria-hidden="true">…</li>`. A third number sets how many pages show on each side of the current one. It is 1 without it.

## Let people pick a page or a page size

Put a form of your own inside the `<nav>`, after the list.

```html
<form>
  <label>Per page <select name="size"><option>10</option><option selected>25</option><option>50</option></select></label>
  <label>Page <input name="page" inputmode="numeric" size="4"></label>
  <button>Go</button>
</form>
```

Two functions from the package help with what people pick:

- `pageHolding(current, from, to)` keeps their place when the page size changes. `pageHolding(5, 10, 25)` is 2.
- `pageFrom(typed, total)` turns typed text into a page that exists, or `null` if it is not a number.

Check both values on your server too.

## Style it before the script runs

On a page that your server sends, load the package's `pagination.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
