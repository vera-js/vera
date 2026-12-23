---
title: Split view
entry-id: vercsplitv
entry-type: component
status: published
summary: Panes side by side or stacked, with bars between them that people can drag.
package: split-view
---
## Write it

Put your panes directly inside `<vera-split-view>`, and give it a height. The bars are added for you.

```html
<vera-split-view sizes="240px 1fr 320px" style="block-size: 100vh">
  <nav aria-label="Files" style="min-width: 160px" data-vera-collapsible>Files</nav>
  <main>Editor</main>
  <aside aria-label="Terminal">Terminal</aside>
</vera-split-view>
```

- `sizes` has one size for each pane. A pane in `px` keeps its size when the window changes, and those in `fr` share the rest.
- Percentages don't work. For 30% and 70%, write `3fr 7fr`.
- Each bar takes its name from the pane before it, so give that pane an `aria-label` or a heading.

## Set how small a pane can be

Use `min-width` and `max-width` on the pane, in lengths. When the panes are stacked, use the heights.

## Let a pane close

Add `data-vera-collapsible` to it. Dragging the bar far enough closes the pane, and so does Enter on the bar. To leave a strip in sight, give it a value: `data-vera-collapsible="48px"`.

`data-vera-collapsed` on the pane means that it is closed. Add or remove it from a button of your own.

## Know the keys

- The arrow keys move a bar 10 pixels, or 50 with Shift.
- Home and End go as far as the panes let it.
- Enter closes the pane beside the bar, or opens it again.

A double click brings back the sizes that the page started with.

## Remember the sizes

`splitviewresize` comes once after each change. Save `detail.sizes` and `detail.collapsed`, and write them in the page the next time you send it.

## Follow a drag

`splitviewresizing` comes while a bar is dragged, at most once a frame. Use it to redraw a chart or a canvas as its pane changes.

```js
view.addEventListener('splitviewresizing', ({ detail }) => preview(detail.sizes));
view.addEventListener('splitviewresize', ({ detail }) => save(detail.sizes, detail.collapsed));
```

- `detail` is the same in both events.
- Keys and a double click send only `splitviewresize`, so listen to both.
- Don't set `sizes` while the bar is dragged.

## Stack the panes

Write `orientation="vertical"`. `disabled` keeps every bar where it is.

## Use one column on a phone

```css
@media (max-width: 40rem) {
  vera-split-view { display: block }
  vera-split-view > [data-vera-part='divider'] { display: none }
}
```

For one bar between two parts of your own layout, a [resizer](/docs/components/resizer) is enough.
