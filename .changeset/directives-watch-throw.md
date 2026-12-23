---
'@verajs/directives': patch
---

A `data-vd-watch` whose assignments throw is reported (`directive-threw`) and keeps watching. It used to stop for good: one bad
change left it silent on every later one, where an `on-*` handler that threw still runs at its next event.
