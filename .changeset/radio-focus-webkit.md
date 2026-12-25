---
'@vera-components/radio-group': patch
---

In Safari's engine, moving the focus anywhere on a page with `<vera-radio-group>`'s look no longer restyles the page: on 6,000 elements a change of focus took about 0.5 ms more than without it.
