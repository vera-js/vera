---
'@verajs/directives': minor
---

`data-vd-fetch` goes by the answer's `content-type`: `text/html` is swapped in, `application/json`, `text/json` and any type ending in `+json` patch state (in any letter case), and any other type, or none, is refused with `fetch-not-html`, before the body is read and with nothing written. Where there is nothing to show, answer 204: it writes nothing and `status` reads `idle`. A refused answer is no longer held by `cache`, and the `status` key stays `error` after `fetch-foreign-markup`.

What may break: a server that answers markup sends it as `text/html`, and one that answers with nothing to show, such as a bare "OK", sends a 204. A 204 leaves the target as it is: to empty it, answer an empty `text/html`. A `new Response(html)` made by hand, as in a service worker or a test, needs the header `content-type: text/html`.
