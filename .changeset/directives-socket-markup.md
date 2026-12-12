---
'@verajs/directives': minor
---

**Breaking:** a `data-vd-stream` over a WebSocket patches state only by default. A page whose socket pushes markup
today stops swapping it: each markup message is refused (`stream-socket-markup`) and the target keeps its content. To
keep swapping it, wire the pack with `remote({ socketMarkup: true })`, once, for a page whose ws endpoint is its own end
to end. Pushed markup runs with the page's authority, and nothing on a WebSocket names the origin that answered its
handshake, which is why it is opt-in. JSON patches over a socket, and everything over an EventSource (each of its
messages names its origin), are unchanged.
