---
'@verajs/directives': patch
---

`@verajs/directives/poll`: a `data-vd-fetch` with `every: '30s 2m 5m'` asks again on that rhythm, once the page wires
`remote({ poll })`. It is an entry of its own, so a page that never polls does not load it. A tick that brings the same answer
leaves the page alone, news starts the rhythm again, and it stops while the page is hidden, while `when` is not true and
after `idle` (15 minutes by default) without input. GET only.
