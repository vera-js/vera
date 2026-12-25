---
'@vera-components/alert': patch
---

A plain `<div data-vera-alert data-vera-variant="warning">` with `alert.css` and `@vera-components/alert/plain` does what `<vera-alert>` does, with no element of ours and no core: the severity said, one word when it comes, a cancelable dismissal and the focus moved on. `<vera-alert>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
