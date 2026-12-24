---
'@vera-components/range': patch
---

Marks on your own `<input type="range">` do what `<vera-range>` does around it: `<input type="range" data-vera-range data-vera-unit="percent" data-vera-value-in="shown">` with `@vera-components/range/plain` and `range.css`, and no core. Two in a box of yours with `data-vera-range-pair` are one slider with two thumbs. `<vera-range>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
