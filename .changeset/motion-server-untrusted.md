---
'@verajs/motion': patch
---

`renderHostMotion` and `renderMotion` leave everything on or under `data-vd-untrusted` as it is, across shadow roots: no mark, no rule, and no place in `rendered`, `skipped` or `problems`.
