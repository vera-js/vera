---
'@verajs/directives': patch
---

`data-vd-style` refuses a value that can make the browser fetch: `url(`, `src(`, `image-set(`, `image(`, `cross-fade(`, `element(` and any backslash (an escape can spell `url(`). The property is removed rather than left at its old value, and the refusal names it (`style-url-refused`). A page whose own values load images lifts the refusal where the pack is wired, `wireDirectives([interactions({ allowUrls: true })])`; markup cannot. `interactions` is still wired bare as before.
