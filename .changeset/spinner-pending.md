---
'@vera-components/spinner': patch
'@verajs/hooks': patch
---

A spinner in a pending `<vera-button>` that has a `pending-label` says nothing: the button does, and both were said. One with no label there is no longer warned about in development (`spinner-silent`).
