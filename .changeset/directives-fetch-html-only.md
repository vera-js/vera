---
'@verajs/directives': minor
---

`data-vd-fetch` goes by the answer's `content-type`: `text/html` is swapped in, `application/json` and any type ending in `+json` patch state (in any letter case), and any other type, or none, is refused with `fetch-not-html`, before the body is read and with nothing written. A `new Response(html)` made by hand, as in a service worker or a test, is `text/plain`, so it now needs the header `content-type: text/html`. A refused answer is no longer held by `cache`, and the `status` key stays `error` after `fetch-foreign-markup`.
