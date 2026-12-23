---
'@verajs/directives': patch
---

`data-vd-fetch` always sends `x-vera-fetch: 1`. A `remote({ headers })` that spelled it, or `Content-Type`, with capitals had its value joined to the pack's own.
