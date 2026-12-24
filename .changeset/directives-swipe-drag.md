---
'@verajs/directives': patch
---

`data-vd-swipe`: a picture or a link dragged from inside the element is no swipe. In Safari the drag ends with no `pointerup`, so the next release over the element, of another press, ran a swipe. A page that cancels the `dragstart` keeps its swipes.
