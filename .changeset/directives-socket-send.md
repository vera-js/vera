---
'@verajs/directives': minor
---

`send` on a `data-vd-stream` WebSocket needs `remote({ socketSend: true })`. Without it the stream opens and its messages patch state as before, and `send` is refused (`stream-socket-send`).

What may break: a page whose `data-vd-stream` uses `send` adds one option, `wireDirectives([remote({ socketSend: true })])`.
