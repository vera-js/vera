---
'@verajs/jsx': patch
---

TSX reads every event name an element declares in its type-only `'~events'` member, not only names the DOM library knows: `<vera-select onCreate={(e) => e.detail.label} />` is typed. Component packages also merge their own event names into the DOM library's `GlobalEventHandlersEventMap` when imported, so `<vera-tabs onTabchange={…}>` and `document.addEventListener('tabchange', (e) => e.detail.value)` are typed too. Those names are then claimed for your whole app: if you already declare one of them there with another type you get a compile error (or, under `skipLibCheck`, one of the two types in silence), so rename your own. Types only; no shipped byte changes.
