---
'@vera-components/virtual-list': patch
---

A mark on your own scroller, `<div data-vera-virtual-list data-vera-count="10000">`, does what `<vera-virtual-list>` does: `@vera-components/virtual-list/plain`, with no core, and `virtual-list.css`, new. `scrollToIndex(list, index)`, `splice(list, at, removed, added)` and `rangeOf(list)` are functions of that import. `<vera-virtual-list>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
