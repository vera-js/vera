---
'@vera-components/select': patch
---

`<vera-select>`'s `create` and `filter` events are typed, like its `change`: a TSX `onCreate` or `onFilter` reads `e.detail` with no cast (with this release's `@verajs/jsx`). They are typed on the element only (`'~events'`), so neither name is claimed for the rest of your app, and `addEventListener('create', …)` still gives a plain `Event`. Types only; no shipped byte changes.
