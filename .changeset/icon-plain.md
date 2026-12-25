---
'@vera-components/icon': patch
---

Your own `<svg data-vera-icon aria-hidden="true">` with `icon.css` is all an icon needs, with no script and no element around it. `@vera-components/icon/plain` checks its markup in development and does nothing in production. `<vera-icon>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
