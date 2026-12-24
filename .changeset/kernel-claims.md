---
'@verajs/core': patch
'@verajs/directives': patch
---

In development, a page that wires directives through `@verajs/directives/core` alone, as motion does, is no longer told that its attributes do nothing. One that nothing wired answers is still named.
