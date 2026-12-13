---
'@verajs/directives': patch
---

A light-DOM component inside an observed root is no longer observed a second time, and an element's directives are scanned once. Activation in light DOM is faster (one mutation record per change instead of several), with the same results.
