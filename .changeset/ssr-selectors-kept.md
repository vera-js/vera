---
'@verajs/ssr': patch
---

The server's DOM keeps at most 500 selectors it has read, and no longer every one it was ever asked: a server that queries `[data-id="…"]` with a new id per request does not grow.
