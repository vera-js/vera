---
title: Resizer
entry-id: vercresize
entry-type: component
status: published
summary: A bar between two parts of a page that makes one of them wider or narrower.
package: resizer
---
## Write it

Put a bar marked `data-vera-resizer` after the part it resizes.

```html
<div style="display:flex;block-size:10rem">
  <aside id="files-pane" style="width:240px;min-width:160px;max-width:480px">Files</aside>
  <div data-vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="240"
       aria-controls="files-pane" aria-label="Files width"></div>
  <div style="flex:1;min-width:0">Editor</div>
</div>
```

- `aria-controls` is the `id` of the part to resize. Without it, that is the element before the bar.
- `role`, `tabindex` and `aria-label` are yours to write. Without them the bar can't be used from the keyboard, or has no name.
- `aria-orientation="vertical"` changes the width. `horizontal` changes the height.

## Set how far it goes

Use `min-width` and `max-width` on the part itself, or the heights. In a flex row the part also stops where the others are at their own minimum. Anywhere else, always give a maximum, or the bar can be dragged out of view.

## Know the keys

- The arrow keys move the bar 10 pixels, or 50 with Shift.
- Home and End go to the smallest and the largest size.
- Enter hides the part, and brings it back at the size it had.

A double click gives back the size from your CSS. To let a drag hide the part too, add `data-vera-collapsible` to the bar.

## Remember the size

`resizerresize` comes after each change, from the bar. `detail` has `size` in pixels, which is 0 while the part is hidden, and `collapsed` and `reason`. Save `size`, and write it on the part when you send the page again: `flex: 0 0 300px` in a flex row, `width: 300px` elsewhere.

## Turn it off

Write `aria-disabled="true"` on the bar.

## Know where it doesn't work

In a CSS grid, the column must be `auto`. A column in `fr` or of a fixed length doesn't follow the part inside it.

For several panes with their sizes in one place, use a [split view](/docs/components/split-view).

## Use it in a shadow root

Call `adopt(root)` from the package. For a page that your server sends, `resizer.css` has the same look.
