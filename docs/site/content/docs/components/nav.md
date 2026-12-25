---
title: Nav
entry-id: vercnav001
entry-type: component
status: published
summary: A look for your site's list of links, with groups that open and close.
package: nav
---
## Write it

Write a `<nav>` with a list of links, and add `data-vera-nav`. A group is a `<details>` with its own list inside.

```html
<nav data-vera-nav aria-label="Docs">
  <ul>
    <li><a href="#start" aria-current="page">Start</a></li>
    <li>
      <details>
        <summary>Guides</summary>
        <ul><li><a href="#one">One</a></li></ul>
      </details>
    </li>
  </ul>
</nav>
```

- `aria-label` is needed when the page has more than one `<nav>`. Leave out the word "navigation", since a screen reader says it already.
- The links and the groups work before the script runs.
- Tab goes from link to link, and Enter opens a group. There is nothing to add for the keyboard.

## Show where people are

Write `aria-current="page"` on the link to this page. On a link to the section that the page is in, write `aria-current="true"`.

You set these yourself, because nothing here reads the address. When the current link is in a closed group, the group's title is marked for you.

To have the group open when the page loads, write `open` on its `<details>`.

## Give a group a page of its own

One control can't both open a group and go to a page. Put a link and a `<details>` in the same `<li>`.

## Put it across the top

Write `data-vera-orientation="horizontal"` on the `<nav>`. The links then stand in a row, which wraps when it is too narrow.

Don't use `<details>` in a row, because an open group pushes the bar apart. Use a button with a [popover](/docs/components/popover).

## Style it before the script runs

On a page that your server sends, load the package's `nav.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
