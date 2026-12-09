---
'@verajs/directives': patch
---

The remote pack judges an answer by the address that answered, not the one asked: a same-origin address that redirects
to another site is that site's answer (its markup is refused; its JSON only if its origin is allowed), and a stream's
messages are judged by the origin they came from (a refused origin ends the stream, `status` `error`). With
`remote({ headers })`, every redirect is refused (`fetch-redirect-refused`), so the page's header values never reach
the redirect's target; `remote({ redirects: true })` follows them again. A test that mocks `fetch` with
`new Response(html)` must give it a `url` and a `basic` type, or serve the file.
