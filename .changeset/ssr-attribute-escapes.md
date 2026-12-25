---
'@verajs/ssr': patch
---

On the server, a quoted value in an attribute selector may hold a hex escape with a line break after it (`[title="\a` and a line break and `b"]`), and an escaped CR LF, as in every browser. The selector was refused.
