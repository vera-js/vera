---
'@vera-components/spinner': patch
'@vera-components/button': patch
'@verajs/hooks': patch
---

A spinner in a pending `<vera-button>` that has a `pending-label` says nothing: the button does, and both were said. One with no label there is no longer warned about in development (`spinner-silent`).

`@verajs/hooks/announce`: `want` says nothing inside an element with `data-vera-speaks`, as inside one with `aria-busy="true"`, and `underBusy` answers true there. Write it on any element that says its wait itself. The button writes it on its control.
