---
'@verajs/directives': patch
---

What an action, a handler or a directive throws is always recorded, under a code of ours. A thrown `DOMException` was filed under its number (12 for a bad selector), and a thrown `null` or `undefined` was not recorded at all: it raised a second error in its place.
