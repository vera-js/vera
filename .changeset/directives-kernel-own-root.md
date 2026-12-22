---
'@verajs/directives': patch
---

The kernel (`@verajs/directives/core`) starts a directive only in a tree it observes. An element moved into a document the
kernel does not observe (an iframe's), and then written, unmarked, reordered or added to in the same task, was started there
and never destroyed. So was a live one whose old parent was removed in the task that moved it.
