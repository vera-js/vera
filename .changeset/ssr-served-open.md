---
'@verajs/ssr': patch
---

`.open` and `!open` on a `<details>` and a `<dialog>` are served as the `open` attribute, written or as a spread's key. `<details .open=${true}>` was served closed and stayed closed, since hydration keeps `open` as it finds it, and `<details open .open=${false}>` was served open and stayed open.
