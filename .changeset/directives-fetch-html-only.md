---
'@verajs/directives': minor
---

`data-vd-fetch` goes by the answer's `content-type`: `text/html` is swapped in, `application/json`, `text/json` and any type ending in `+json` patch state (in any letter case), and any other type, or none, is refused with `fetch-not-html`, before the body is read and with nothing written. Where there is nothing to show, answer 204: it writes nothing and `status` reads `idle` (it used to empty the target). A bare 200 with no type, or a `text/plain` "OK", is refused now. A `new Response(html)` made by hand, as in a service worker or a test, is `text/plain`, so it now needs the header `content-type: text/html`. A refused answer is no longer held by `cache`, and the `status` key stays `error` after `fetch-foreign-markup`.
