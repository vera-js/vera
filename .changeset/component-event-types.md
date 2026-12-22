---
'@vera-components/select': patch
'@verajs/jsx': patch
---

A component's own events are typed once its package is imported: `document.addEventListener('tabchange', (e) => e.detail.value)` compiles, on an element, the document or the window, and so does a TSX `onTabchange`. Each package merges its event names into the DOM library's `GlobalEventHandlersEventMap`, so those names are now claimed for the whole app: an app that already declares one of them there with another type gets a compile error (or, under `skipLibCheck`, one of the two types in silence) and should rename its own. A name an app may well use itself is not claimed: `<vera-select>`'s `create` and `filter`, like its `change`, are typed on the element for TSX only (`'~events'`). TSX now reads names in `'~events'` that the DOM library does not know. Types only; no shipped byte changes.
