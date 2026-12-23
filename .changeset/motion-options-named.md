---
'@verajs/motion': patch
---

Development names an option that `motion()`, `motionLite()`, `motionHost()`, `sequence()`, `tween()`, `renderMotion()` or `renderHostMotion()` does not have, and lists the ones it has; each was ignored in silence. `kinetics()` named one already, as `scroll()`'s and in production too: it now says its own name, in development only, as every other call does.
