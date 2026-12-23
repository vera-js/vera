---
'@verajs/renderer': patch
'@verajs/directives': patch
'@verajs/ssr': patch
---

A page can allow its own bound `<meta http-equiv="refresh">`, which every tier refuses by default. `allowRefresh(true)` or `allowRefresh((url, element) => boolean)`, from `@verajs/renderer/allow-refresh` or `@verajs/directives/allow-refresh`, goes in `renderer({ allowRefresh })` or `interactions({ allowRefresh })`. The function is given the URL the browser would go to, and only `true` writes the value. A `javascript:` or `data:` target and every other `http-equiv` stay refused. A server serves it under `allowRefresh(true)`.
