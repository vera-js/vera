---
'@verajs/directives': patch
---

A handler, `data-vd-sync` and `ctx.set` write through a path: `{ cart.total: 0 }`, `{ rows.1.name: 'x' }`. The value at the first name is copied along the path and written back, so `watch` and `persist` see the change. It was refused as `key-not-writable`, which now names a path with a step missing.
