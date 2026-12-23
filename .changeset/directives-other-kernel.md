---
'@verajs/directives': patch
---

A page with both the kernel (`@verajs/directives/core`, wired with motion) and the full engine is no longer told that the
kernel's directives are unknown, nor that a loader failed to find them. A name nobody runs is still reported, once the page
has loaded, so a pack wired by a later script is not reported either. Wiring a kernel directive into the engine says where it belongs.
