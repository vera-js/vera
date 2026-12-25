---
title: Breadcrumb
entry-id: verabreadc
entry-type: component
status: published
summary: A row of links that shows where a page is in the site.
package: breadcrumb
---
## Write it

Write a `<nav>` with an ordered list of links, and add `data-vera-breadcrumb`.

```html
<nav data-vera-breadcrumb aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Home</a></li>
    <li><a href="/shop">Shop</a></li>
    <li><a href="/shop/mugs" aria-current="page">Mugs</a></li>
  </ol>
</nav>
```

- `aria-current="page"` goes on the last one, which is the page people are on.
- That last one can be plain text: use a `<span aria-current="page">` in place of the link.
- The marks between the links are drawn for you. A screen reader doesn't read them.
- The links work before the script runs.

## Use a slash between links

The mark is a small arrow that turns with the writing direction. Write `data-vera-divider="slash"` on the `<nav>` for a slash.

## Shorten a long one

A long breadcrumb wraps to a second line. To fold its middle away, put the hidden links in a [menu](/docs/components/menu), in an `<li>` of its own.

## Style it before the script runs

On a page that your server sends, load the package's `breadcrumb.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
