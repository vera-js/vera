---
'@verajs/ssr': patch
'@verajs/directives': patch
---

With the `untrusted` pack wired, a component rendered on or under `data-vd-untrusted` is served with its directives as written, in shadow and in light DOM, and so is every component in it. Where the markup's tags do not nest, everything after them in it is served that way too.
