---
title: Skeleton
entry-id: veraskelet
entry-type: component
status: published
summary: Gray shapes that hold the place of what is still loading.
package: skeleton
---
## Write it

Add `data-vera-skeleton` to plain elements, and give them the size of what will come.

```html
<article aria-busy="true">
  <div aria-hidden="true">
    <span data-vera-skeleton="circle"></span>
    <span data-vera-skeleton="text" style="--vera-skeleton-width:12em"></span>
    <div data-vera-skeleton style="block-size:6em"></div>
  </div>
</article>
```

- `aria-hidden="true"` keeps the shapes away from screen readers.
- `aria-busy="true"` says that this part of the page is loading.

When the content is there, take the shapes out and remove `aria-busy`.

## Choose a shape

- With no value it is a block. It fills the width, so give it a height.
- `text` is one line of text. `--vera-skeleton-width` is its width, 10em without it.
- `circle` is a round one, for a picture of a person. `--vera-skeleton-size` is its size, 2.5em without it.

## Cover content that is already there

Put `data-vera-skeleton` on an element with content in it. It hides the content and keeps its exact size, so nothing moves when you remove the attribute.

## Know when it moves

The shapes fade in and out slowly. For people who ask their system for less motion, they stand still.

## Style it before the script runs

On a page that your server sends, load the package's `skeleton.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
