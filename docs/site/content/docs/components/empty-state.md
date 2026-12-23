---
title: Empty state
entry-id: verbempty1
entry-type: component
status: published
summary: What a page says when there is nothing to show yet.
package: empty-state
---
## Write it

Add `data-vera-empty-state` to your own `<section>` or `<div>`. There is no element to wrap around it.

```html
<section data-vera-empty-state>
  <span data-vera-part="icon" aria-hidden="true">📭</span>
  <h2>No messages yet</h2>
  <p>When someone writes to you, it shows up here.</p>
  <div data-vera-part="actions"><button type="button">Write one</button></div>
</section>
```

- The heading says what is empty. The line under it says what will come, or what to do.
- `actions` holds your buttons and links. They stand in a row, and wrap when there is no room.
- Every part is optional. Each one must be a direct child.

## Choose the heading

Use the level that fits your page: `h2`, `h3` or `h4`. They all look the same here, so choose by the page's outline and not by size.

## Choose the icon

A sign or an inline SVG in the `icon` part stands on a small tile. An `<img>` marked `icon` stands without one.

The icon only decorates. Hide a sign from screen readers with `aria-hidden="true"`, and give an image `alt=""`.

## Put it in a small place

The space around it follows the width of the box it is in, not the screen. It is roomy in a page, and tighter in a side panel.

Directly in a [card](/docs/components/card), it adds no space of its own.

## Know what it can't do

- It shows whenever it is on the page. Your code decides when there is nothing to show.
- It says nothing by itself. If a search has just found nothing, tell a screen reader in your own way.
- In a shadow root, call `adopt(root)` from the package, or the look is missing.
