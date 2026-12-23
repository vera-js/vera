---
'@vera-components/toolbar': patch
---

A More button: write `<button type="button" data-vera-part="more" hidden>More</button>` last in a `<vera-toolbar>` and the toolbar stays one row, the controls that do not fit hidden where they stand and out of the Tab order and the arrow keys. A press shows them all, and another press or Escape closes it. Without the button the row wraps, as before.
