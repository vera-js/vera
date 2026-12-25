---
title: Timeline
entry-id: verctimeli
entry-type: component
status: published
summary: A list of events down a line, such as the steps of a delivery.
package: timeline
---
## Write it

Add `data-vera-timeline` to your own `<ol>`, with one `<li>` for each event.

```html
<ol data-vera-timeline role="list" aria-label="Order 1042">
  <li data-vera-status="complete"><time datetime="2026-11-28">28 November</time><p>Ordered (done)</p></li>
  <li aria-current="true"><time datetime="2026-11-30">30 November</time><p>With the courier</p></li>
  <li><p>Delivered</p></li>
</ol>
```

- An event can hold anything: a date, text, a link or a list of its own.
- `aria-label` says what the events are about.
- Keep `role="list"`. Safari may not announce a list that is drawn without its own numbers.

There is nothing to press and there are no events to listen for. To change it, change your markup.

## Show how far things are

- `aria-current="true"` fills the mark of the event that is happening now.
- `data-vera-status="complete"` draws a check, and colors the line below it.
- `data-vera-status="error"` draws an exclamation mark in the danger color.

A screen reader doesn't read these marks. Say "done" or what went wrong in the event's own text.

An event still to come has no mark of its own. Its words should say so.

## Use both sides of the line

Write `data-vera-align="alternate"` on the `<ol>`. Every other event then goes to the other side, once the list is at least 40em wide. Below that it stays in one column. The reading order is the same.

In a flex row, give such a list a width. It can't take one from its content.

## Know what it can't do

The line runs down the page. It can't run across. For a short row of numbered steps, use [steps](/docs/components/steps).

## Style it before the script runs

On a page that your server sends, load the package's `timeline.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
