---
'@verajs/ssr': patch
---

`parsePage` reads `data-vd-untrusted` on the page's `<html>` or `<body>` tag: `page.body` carries it (`page.head` too, for `<html>`), and a query finds it.
