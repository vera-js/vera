---
'@vera-components/switch': patch
---

A plain `<input type="checkbox" role="switch" data-vera-switch>` with `switch.css` is all a switch needs, with no script. `@vera-components/switch/plain` checks its markup in development and does nothing in production. `<vera-switch>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the marks to write in its place.
