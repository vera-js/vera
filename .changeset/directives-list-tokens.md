---
'@verajs/directives': patch
---

`data-vd-list` takes `tokens: 'tag'`: a facet whose attribute holds several values parted by spaces, so `data-tag="fruit red"` is found by `fruit` and by `red`. A name in `facets` compares the whole attribute, as before.
