---
'@verajs/ssr': patch
---

An attribute whose `=` follows more than one whitespace character (`<p title  ="${value}">`, or the `=` on the next line) is served with its value, as the renderer binds it. It was served empty.
