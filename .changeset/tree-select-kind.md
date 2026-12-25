---
'@vera-components/tree': patch
---

`beforetreeselect` and `treeselect` say what was asked for: `detail.kind` is `'one'`, `'toggle'`, `'range'` or `'all'`, and `detail.from` the item a range began at. A page that wants a range to replace what was chosen can make its own from it.

While items are dragged, each has `data-vera-dragging`.
