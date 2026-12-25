---
'@vera-components/relative-time': patch
---

The first `<vera-relative-time>` of a page was kept in memory after it left the page, for as long as another relative time was still followed: in the production build the page's one listener was made where it held that element. It holds the document alone now.
