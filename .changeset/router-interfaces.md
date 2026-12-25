---
'@verajs/router': patch
---

The type `Route` is an interface now, and no longer passes for a `Record<string, unknown>`: hand over a copy, `{ ...it }`, where one is asked for. Its members are the same.
