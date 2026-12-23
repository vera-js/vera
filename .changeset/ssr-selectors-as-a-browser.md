---
'@verajs/ssr': patch
---

A selector a browser refuses is refused on the server too, with the same error: write `[data-k="1"]`, not `[data-k=1]`, and `.\31 a`, not `.1a`. Names are read as CSS writes them, so `.md\:flex` and `.été` find their elements, and a comma inside quotes is part of the value.
