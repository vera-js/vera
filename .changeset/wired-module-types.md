---
'@verajs/router': patch
'@verajs/renderer': patch
---

`wire([renderer, router({ animate: true })])` and `wire([renderer, lists])` compile under strict TypeScript. The types of both were refused by `wire`, though both lines ran as documented. Types only: nothing changes at run time.
