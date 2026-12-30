---
'@verajs/ssr': patch
---

A query on the server no longer misses an element where the nearest ancestor or earlier sibling a step matches is not the one the rest of the selector needs: `.x > .b .c` with a nearer `.b` under another parent, `.a + .m ~ .c`. And an SVG element is found by its mixed-case name (`linearGradient`, `foreignObject`).
