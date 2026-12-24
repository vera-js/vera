---
'@vera-components/tree': patch
'@vera-components/scheduler': patch
---

In WebKit an item of a tree, or an event of a scheduler that is no link, can be dragged right after another drag. The first press after a drag comes there as a `pointermove`, not a `pointerdown`, so every second drag did not begin.
