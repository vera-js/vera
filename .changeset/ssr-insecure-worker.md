---
'@verajs/ssr': patch
---

The package loads where `crypto.randomUUID` is missing: a worker of a sandboxed frame, or of a page not served over https. It threw at import there.
