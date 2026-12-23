---
'@verajs/directives': minor
---

A `data-vd-fetch` that runs without a person's act (`on: 'load'`, `vera:in-view`, any trigger but a click, a submit, a key, a pointer press or a field's change) may only read: GET or HEAD. Any other method, or a `body`, is refused with `fetch-auto-send` and nothing is sent.

What may break: a page that sends on such a trigger allows it where it wires the pack, `remote({ allowAutoSend: (url) => url.pathname === '/seen' })`, or `true` for every address.
