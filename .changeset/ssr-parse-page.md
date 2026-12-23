---
'@verajs/ssr': patch
---

`parsePage(html)` parses a whole rendered page into `{ head, body, querySelector, querySelectorAll, createElement }` and gives it back with `toString()`, so a pass that needs the page as a document (motion's server render) no longer needs jsdom. What it does not touch comes back byte for byte. A page it will not guess at throws `ssr-page-declined`, naming why.
