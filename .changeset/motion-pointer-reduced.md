---
'@verajs/motion': patch
---

`./pointer` and `./tilt` follow a visitor who changes reduced motion while the page is open: the elements go to their rest and nothing listens, and they move again once motion is allowed. Before, both read the setting once, when an element started.
