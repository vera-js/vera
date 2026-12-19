---
'@verajs/directives': patch
---

A directive moves with its element. Moved into another tree (the document and a shadow root, two shadow roots, another
document), it is torn down and set up again there, once, so it reads the scope it now lives in; before, it kept running
against the tree it had left. A reorder or re-append within the same tree restarts nothing. The kernel
(`@verajs/directives/core`) does the same, except for an element whose old parent left the document in the same task:
the old tree can't be read then, so the kernel leaves it running, where the engine restarts it.
