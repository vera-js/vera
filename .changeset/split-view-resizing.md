---
'@vera-components/split-view': patch
---

`splitviewresizing` fires while a bar is dragged, at most once a frame and only when the sizes changed, with the detail `splitviewresize` has at the end: a canvas or a chart can follow the drag. A page that replaces the panes during a drag gets its new bars at once: before, the view stayed as in a drag.
