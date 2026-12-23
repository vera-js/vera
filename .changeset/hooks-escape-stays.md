---
'@verajs/hooks': patch
---

light-dismiss: the Escape that closes an open region no longer goes on to the page in an engine with `CloseWatcher`. A form that closes on Escape closed together with a `<vera-select>`'s list open in it. The key stops at the element, on its way up: what is inside still hears it.
