---
'@verajs/directives': patch
---

A directive stops when its element leaves an element passed to `activate(element)` for a place in the same tree that nothing
activated, and starts again when it is moved back. It kept running there before, and removing it later did not stop it. One
added to such an element and moved out in the same task is not set up. This is only in a tree that is not itself active, such as
a shadow root the page never activated: the document is active from the start, and moves in it still restart nothing.
