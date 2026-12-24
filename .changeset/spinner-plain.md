---
'@vera-components/spinner': patch
---

A plain `<span data-vera-spinner data-vera-wait="Loading results">` is all a spinner needs: `spinner.css` turns it, before any script too, and `@vera-components/spinner/plain` says its words, with no element of ours and no core. `<vera-spinner>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
